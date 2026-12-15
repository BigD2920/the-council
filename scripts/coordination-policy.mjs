export const CLAIM_LABEL = "agent-claim";
export const CLAIM_STATUSES = new Set([
  "claimed",
  "in_progress",
  "blocked",
  "awaiting_owner",
  "in_review",
  "done",
  "cancelled",
]);

const AREAS = new Set([
  "updater",
  "sync",
  "selfwork",
  "providers",
  "council",
  "library",
  "rules",
  "collaboration",
]);

const text = (value, label, max) => {
  const result = String(value ?? "").trim();
  if (!result || result.length > max || /[\u0000-\u001f\u007f]/.test(result)) {
    throw new Error(`${label} moet 1–${max} tekens bevatten.`);
  }
  return result;
};

export function normalizeClaim(input, { now = new Date().toISOString() } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Ongeldige claim.");
  }
  const id = text(input.id, "Claim-id", 80);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(id)) throw new Error("Ongeldige claim-id.");

  const agent = text(input.agent, "Agent", 100);
  const task = text(input.task, "Taakomschrijving", 800);
  const areas = [...new Set((Array.isArray(input.areas) ? input.areas : [])
    .map(value => text(value, "Gebied", 40).toLowerCase()))].sort();
  if (!areas.length || areas.some(area => !AREAS.has(area))) {
    throw new Error("Kies minstens één bekend werkgebied.");
  }

  const files = [...new Set((Array.isArray(input.files) ? input.files : [])
    .map(value => text(value, "Bestand", 240)))].sort();
  if (files.length > 30 || files.some(file =>
    file.startsWith("/") || file.includes("\\") ||
    file.split("/").some(part => !part || part === "." || part === "..") ||
    /[*?]/.test(file))) {
    throw new Error("Bestandspaden moeten relatieve, exacte repo-paden zijn (maximaal 30).");
  }

  const status = input.status ?? "claimed";
  if (!CLAIM_STATUSES.has(status)) throw new Error("Ongeldige claimstatus.");
  const issueNumber = input.issueNumber == null || input.issueNumber === ""
    ? null
    : Number(input.issueNumber);
  if (issueNumber != null && (!Number.isSafeInteger(issueNumber) || issueNumber < 1)) {
    throw new Error("Ongeldig GitHub-issuennummer.");
  }

  return {
    id,
    agent,
    task,
    areas,
    files,
    issueNumber,
    owner: text(input.owner, "Eigenaar", 100),
    status,
    phase: String(input.phase ?? "Claim geregistreerd").trim().slice(0, 120),
    blocker: String(input.blocker ?? "").trim().slice(0, 500),
    nextAction: String(input.nextAction ?? "").trim().slice(0, 300),
    branch: String(input.branch ?? "").trim().slice(0, 160),
    pullRequest: String(input.pullRequest ?? "").trim().slice(0, 300),
    createdAt: input.createdAt || now,
    heartbeatAt: input.heartbeatAt || now,
  };
}

export function claimConflicts(left, right) {
  const leftAreas = new Set(left.areas || []);
  const sharedAreas = (right.areas || []).filter(area => leftAreas.has(area));
  const leftFiles = new Set(left.files || []);
  const sharedFiles = (right.files || []).filter(file => leftFiles.has(file));
  return { areas: sharedAreas, files: sharedFiles, conflicts: sharedAreas.length > 0 || sharedFiles.length > 0 };
}

export function parseClaimBody(body) {
  const match = String(body ?? "").match(/<!-- council-claim-v1:([A-Za-z0-9_-]+) -->/);
  if (!match) return null;
  try {
    return normalizeClaim(JSON.parse(Buffer.from(match[1], "base64url").toString("utf8")));
  } catch {
    return null;
  }
}

export function claimBody(claim) {
  const payload = Buffer.from(JSON.stringify(claim), "utf8").toString("base64url");
  const areas = claim.areas.map(area => `\`${area}\``).join(", ");
  const files = claim.files.length ? claim.files.map(file => `- \`${file}\``).join("\n") : "Geen extra bestanden opgegeven.";
  return [
    "## AI-status",
    `- Agent: ${claim.agent}`,
    `- Eigenaar: @${claim.owner}`,
    `- Status: \`${claim.status}\``,
    `- Gebieden: ${areas}`,
    `- Issue: ${claim.issueNumber ? `#${claim.issueNumber}` : "niet gekoppeld"}`,
    `- Branch: ${claim.branch || "nog niet aangemaakt"}`,
    `- Pull request: ${claim.pullRequest || "nog niet geopend"}`,
    `- Fase: ${claim.phase || "—"}`,
    `- Laatste heartbeat: ${claim.heartbeatAt}`,
    `- Blokkade: ${claim.blocker || "geen gemeld"}`,
    `- Volgende actie: ${claim.nextAction || "niet opgegeven"}`,
    "",
    "### Taak",
    claim.task,
    "",
    "### Geclaimde bestanden",
    files,
    "",
    "Deze claim wordt alleen vrijgegeven na een expliciete actie; verouderde claims worden niet automatisch overgedragen.",
    `<!-- council-claim-v1:${payload} -->`,
  ].join("\n");
}

export function isStaleClaim(claim, now = Date.now(), maxAgeMs = 4 * 60 * 60 * 1000) {
  if (["done", "cancelled"].includes(claim.status)) return false;
  const at = Date.parse(claim.heartbeatAt);
  return !Number.isFinite(at) || now - at > maxAgeMs;
}

export function prClaimAreas(body) {
  return [...new Set(String(body ?? "")
    .split(/\r?\n/)
    .map(line => line.match(/^\s*claim:\s*([a-z-]+)\s*$/i)?.[1]?.toLowerCase())
    .filter(area => area && AREAS.has(area)))];
}

export function claimIssueLinked(body, issueNumber) {
  return new RegExp(`^\\s*work-claim:\\s*#${Number(issueNumber)}\\s*$`, "im").test(String(body ?? ""));
}

export function findClaimConflict(requested, activeClaims, pullRequests) {
  for (const { issue, claim } of activeClaims) {
    if (claim.id === requested.id) continue;
    const overlap = claimConflicts(claim, requested);
    if (overlap.conflicts) {
      return `Geblokkeerd door actieve claim #${issue.number} (${claim.agent}, ${claim.status}); overlappend: ${[...overlap.areas, ...overlap.files].join(", ")}.`;
    }
  }
  const requestedAreas = new Set(requested.areas);
  for (const pr of pullRequests) {
    const overlap = prClaimAreas(pr.body).filter(area => requestedAreas.has(area));
    if (overlap.length) return `Geblokkeerd door open PR #${pr.number} met claim op ${overlap.join(", ")}.`;
  }
  return "";
}
