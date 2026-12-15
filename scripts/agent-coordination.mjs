import {
  CLAIM_LABEL,
  CLAIM_STATUSES,
  claimBody,
  findClaimConflict,
  normalizeClaim,
  parseClaimBody,
} from "./coordination-policy.mjs";

const token = process.env.GITHUB_TOKEN;
const repo = process.env.GITHUB_REPOSITORY;
const actor = process.env.GITHUB_ACTOR;
const apiBase = process.env.GITHUB_API_URL || "https://api.github.com";

class GitHubApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function assertEnvironment() {
  if (!token || !repo || !actor) throw new Error("GitHub Actions-context ontbreekt.");
  if (process.env.GITHUB_REF !== "refs/heads/main") {
    throw new Error("Coördinatieacties mogen alleen vanaf de standaardbranch worden uitgevoerd.");
  }
}

async function request(path, method = "GET", payload) {
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const body = await response.text();
  let value = null;
  if (body) {
    try { value = JSON.parse(body); }
    catch { throw new Error(`GitHub gaf een ongeldig API-antwoord (${response.status}).`); }
  }
  if (!response.ok) {
    const message = value?.message || `HTTP ${response.status}`;
    throw new GitHubApiError(response.status, `GitHub API weigerde de actie: ${message}`);
  }
  return value;
}

const repoPath = suffix => `/repos/${repo}/${suffix}`;

async function ensureClaimLabel() {
  try {
    await request(repoPath(`labels/${CLAIM_LABEL}`));
  } catch (error) {
    if (!(error instanceof GitHubApiError) || error.status !== 404) throw error;
    await request(repoPath("labels"), "POST", {
      name: CLAIM_LABEL,
      color: "7057ff",
      description: "Actieve gedeelde AI-werkclaim; alleen expliciet vrijgeven.",
    });
  }
}

async function listAll(path) {
  const results = [];
  for (let page = 1; page <= 10; page++) {
    const values = await request(repoPath(`${path}&page=${page}`));
    if (!Array.isArray(values)) throw new Error("GitHub stuurde een ongeldig overzicht terug.");
    results.push(...values);
    if (values.length < 100) return results;
  }
  throw new Error("Er zijn meer dan 1.000 coördinatierecords; kan de volledige lijst niet veilig controleren.");
}

async function listActiveClaims() {
  const issues = await listAll(`issues?state=open&labels=${CLAIM_LABEL}&per_page=100`);
  return issues.filter(issue => !issue.pull_request).map(issue => ({
    issue,
    claim: parseClaimBody(issue.body),
  })).filter(item => item.claim);
}

async function listOpenPullRequests() {
  return listAll("pulls?state=open&per_page=100");
}

async function acquireClaim() {
  await ensureClaimLabel();
  const input = {
    id: process.env.INPUT_CLAIM_ID,
    agent: process.env.INPUT_AGENT,
    task: process.env.INPUT_TASK_SUMMARY,
    areas: String(process.env.INPUT_AREAS || "").split(",").map(value => value.trim()).filter(Boolean),
    files: String(process.env.INPUT_FILES || "").split(/\r?\n/).map(value => value.trim()).filter(Boolean),
    issueNumber: process.env.INPUT_ISSUE_NUMBER || null,
    owner: actor,
    status: "claimed",
    branch: process.env.INPUT_BRANCH,
    nextAction: "Maak een geïsoleerde branch en open een PR met work-claim: #<claim-issue>.",
  };
  const claim = normalizeClaim(input);
  const [claims, pullRequests] = await Promise.all([listActiveClaims(), listOpenPullRequests()]);
  const conflict = findClaimConflict(claim, claims, pullRequests);
  if (conflict) throw new Error(conflict);

  const issue = await request(repoPath("issues"), "POST", {
    title: `Council claim ${claim.id}`,
    body: claimBody(claim),
    labels: [CLAIM_LABEL],
  });
  console.log(`Claim vastgelegd als issue #${issue.number}.`);
}

async function updateClaim(release = false) {
  const number = Number(process.env.INPUT_CLAIM_ISSUE);
  if (!Number.isSafeInteger(number) || number < 1) throw new Error("Ongeldig claim-issue.");
  const issue = await request(repoPath(`issues/${number}`));
  if (issue.state !== "open" || !(issue.labels || []).some(label => label.name === CLAIM_LABEL)) {
    throw new Error("Deze claim is niet meer actief.");
  }
  const existing = parseClaimBody(issue.body);
  if (!existing) throw new Error("Claimmetadata ontbreekt of is beschadigd.");
  if (existing.id !== process.env.INPUT_CLAIM_ID) throw new Error("Claim-id komt niet overeen met het opgegeven issue.");
  if (existing.owner !== actor && actor.toLowerCase() !== (process.env.GITHUB_REPOSITORY_OWNER || "").toLowerCase()) {
    throw new Error("Alleen de eigenaar van deze claim of de repo-eigenaar kan haar bijwerken.");
  }

  const status = release ? process.env.INPUT_RELEASE_STATUS : process.env.INPUT_STATUS;
  if (status && !CLAIM_STATUSES.has(status)) throw new Error("Ongeldige claimstatus.");
  const claim = normalizeClaim({
    ...existing,
    status: status || existing.status,
    phase: process.env.INPUT_PHASE || existing.phase,
    blocker: process.env.INPUT_BLOCKER ?? existing.blocker,
    nextAction: process.env.INPUT_NEXT_ACTION ?? existing.nextAction,
    branch: process.env.INPUT_BRANCH || existing.branch,
    pullRequest: process.env.INPUT_PULL_REQUEST || existing.pullRequest,
    heartbeatAt: new Date().toISOString(),
  });
  const payload = { body: claimBody(claim) };
  if (release) {
    if (!["done", "cancelled"].includes(claim.status)) {
      throw new Error("Vrijgeven vereist status done of cancelled.");
    }
    payload.state = "closed";
    payload.state_reason = claim.status === "done" ? "completed" : "not_planned";
  }
  await request(repoPath(`issues/${number}`), "PATCH", payload);
  console.log(release ? `Claim #${number} expliciet vrijgegeven.` : `Claim #${number} bijgewerkt.`);
}

async function main() {
  assertEnvironment();
  switch (process.env.INPUT_OPERATION) {
    case "claim": return acquireClaim();
    case "update": return updateClaim(false);
    case "release": return updateClaim(true);
    default: throw new Error("Onbekende coördinatieactie.");
  }
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : "Coördinatieactie mislukt.");
  process.exitCode = 1;
});
