#!/usr/bin/env node
// Alleen-lezen statusoverzicht van open PR's voor de eigenaar en AI-teamleden.
// Gebruikt de bestaande git-credential (host github.com) en print nooit een token.
// Gebruik: node scripts/pr-status.mjs [eigenaar/repo]
import { spawnSync } from "node:child_process";

// Met --update-issue schrijft het script hetzelfde overzicht in één vaste issue (gebruikt door pr-overzicht.yml).
const UPDATE_ISSUE = process.argv.includes("--update-issue");
const REPO = process.argv.slice(2).find(a => !a.startsWith("--")) || process.env.GITHUB_REPOSITORY || "BigD2920/the-council";

/** Per checknaam telt alleen de nieuwste run: de bewaker draait opnieuw na elke bewerking van de beschrijving. */
export function latestRuns(checkRuns) {
  const latest = new Map();
  for (const run of Array.isArray(checkRuns) ? checkRuns : []) {
    const prev = latest.get(run.name);
    if (!prev || String(run.started_at || "") >= String(prev.started_at || "")) latest.set(run.name, run);
  }
  return [...latest.values()];
}

export function summarizeChecks(checkRuns) {
  const runs = latestRuns(checkRuns);
  const failed = runs.filter(r => r.conclusion === "failure" || r.conclusion === "timed_out" || r.conclusion === "cancelled").map(r => r.name);
  const pending = runs.filter(r => r.status !== "completed").map(r => r.name);
  const green = runs.length > 0 && failed.length === 0 && pending.length === 0;
  return { total: runs.length, failed, pending, green };
}

export function claimsOf(body) {
  return [...new Set([...String(body || "").matchAll(/^\s*claim:\s*([a-z-]+)/gim)].map(m => m[1].toLowerCase()))].sort();
}

/**
 * Oordeel volgens AGENTS.md ("Regels voor opname"): eerste reden die mergen tegenhoudt, anders "mergeklaar".
 * `reviews` telt alleen op de huidige head; een goedkeuring van oudere code telt dus niet.
 */
export function assessPr(pr, checkRuns, reviews, files) {
  if (pr.draft) return "draft";
  if (pr.mergeable_state === "dirty") return "conflict met main";
  const checks = summarizeChecks(checkRuns);
  if (checks.failed.length) return "checks rood";
  if (checks.pending.length) return "checks lopen nog";
  const passed = new Set(latestRuns(checkRuns).filter(r => r.conclusion === "success").map(r => r.name));
  if (!passed.has("guard")) return "bewaker ontbreekt";
  if ((files || []).some(f => f.startsWith("app/")) && !passed.has("build")) return "Windows-build ontbreekt";
  const latest = new Map();
  for (const r of reviews || []) if (["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(r.state)) latest.set(r.user?.login, r);
  const verdicts = [...latest.values()];
  if (verdicts.some(r => r.state === "CHANGES_REQUESTED")) return "wijzigingen gevraagd";
  if (!verdicts.some(r => r.state === "APPROVED" && r.commit_id === pr.head?.sha)) return "checks groen, review ontbreekt";
  return "mergeklaar";
}

export function countFormalReviews(reviews) {
  return (Array.isArray(reviews) ? reviews : []).filter(r => ["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(r.state)).length;
}

/** PR-titels zijn vrije tekst: geen tabelbreuk, HTML of @-meldingen in het overzicht. */
const cell = text => String(text || "").replace(/[|<>`\[\]\r\n]/g, " ").replace(/@/g, "@\u200b");

export function buildRow(pr, checkRuns, reviews, files = []) {
  const checks = summarizeChecks(checkRuns);
  let ci = "geen checks";
  if (checks.total) ci = checks.failed.length ? `rood: ${checks.failed.join(", ")}` : checks.pending.length ? `loopt: ${checks.pending.join(", ")}` : "groen";
  return {
    number: pr.number,
    draft: Boolean(pr.draft),
    ci,
    ciGreen: checks.green,
    androidRed: checks.failed.some(name => /android/i.test(name)),
    reviews: countFormalReviews(reviews),
    mergeable: pr.mergeable_state || "onbekend",
    claims: claimsOf(pr.body),
    oordeel: assessPr(pr, checkRuns, reviews, files),
    title: cell(pr.title).slice(0, 60),
  };
}

export function formatTable(rows) {
  const lines = ["| PR | Draft | CI op head | Formele reviews | Merge-status | Claims | Oordeel | Titel |", "|---|---|---|---|---|---|---|---|"];
  for (const r of rows) lines.push(`| #${r.number} | ${r.draft ? "ja" : "nee"} | ${r.ci} | ${r.reviews} | ${r.mergeable} | ${r.claims.join(", ") || "-"} | ${r.oordeel} | ${r.title} |`);
  return lines.join("\n");
}

export const OVERVIEW_TITLE = "Overzicht: open PR's (automatisch)";

export function overviewBody(rows) {
  const ready = rows.filter(r => r.oordeel === "mergeklaar").map(r => `#${r.number}`);
  const almost = rows.filter(r => r.oordeel === "checks groen, review ontbreekt").map(r => `#${r.number}`);
  return [
    `**ACTIE VOOR JOU:** ${ready.length ? `merge ${ready.join(", ")} als je akkoord bent.` : "niets, geen enkele PR is volledig mergeklaar."}`,
    ...(almost.length ? ["", `Checks groen, maar nog geen goedkeuring op de laatste versie: ${almost.join(", ")}.`] : []),
    "",
    rows.length ? formatTable(rows) : "Er zijn geen open PR's.",
    "",
    "Automatisch gemaakt door `.github/workflows/pr-overzicht.yml` met de regels uit `AGENTS.md`. Wijzig dit niet met de hand.",
    "Groene checks bewijzen niet dat de app op een echte Windows-pc werkt.",
  ].join("\n");
}

function readToken() {
  const fromEnv = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (fromEnv) return fromEnv;
  const res = spawnSync("git", ["credential", "fill"], { input: "protocol=https\nhost=github.com\n\n", encoding: "utf8" });
  const line = String(res.stdout || "").split(/\r?\n/).find(l => l.startsWith("password="));
  if (!line) throw new Error("Geen GitHub-token gevonden via git credential.");
  return line.slice("password=".length);
}

async function main() {
  const token = readToken();
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };
  const call = async (path, method = "GET", body) => {
    const res = await fetch(`https://api.github.com/repos/${REPO}${path}`, { method, headers, body: body && JSON.stringify(body) });
    if (!res.ok) throw new Error(`GitHub API ${res.status} voor ${method} ${path}`);
    return res.json();
  };
  const get = path => call(path);
  const prs = await get("/pulls?state=open&per_page=100");
  const rows = [];
  for (const pr of prs) {
    if (pr.draft && !UPDATE_ISSUE) continue;
    const detail = await get(`/pulls/${pr.number}`);
    const checks = await get(`/commits/${pr.head.sha}/check-runs?per_page=100`);
    const reviews = await get(`/pulls/${pr.number}/reviews?per_page=100`);
    const files = (await get(`/pulls/${pr.number}/files?per_page=100`)).map(f => f.filename);
    rows.push(buildRow({ ...pr, mergeable_state: detail.mergeable_state || pr.mergeable_state }, checks.check_runs, reviews, files));
  }
  if (UPDATE_ISSUE) {
    const body = overviewBody(rows);
    const mine = await get("/issues?state=open&creator=github-actions%5Bbot%5D&per_page=100");
    const issue = mine.find(i => !i.pull_request && i.title === OVERVIEW_TITLE);
    if (!issue) console.log(`Overzicht gemaakt: #${(await call("/issues", "POST", { title: OVERVIEW_TITLE, body })).number}`);
    else if (issue.body === body) console.log(`Overzicht #${issue.number} is al actueel.`);
    else { await call(`/issues/${issue.number}`, "PATCH", { body }); console.log(`Overzicht #${issue.number} bijgewerkt.`); }
    return;
  }
  console.log(formatTable(rows));
  console.log(`\n${rows.length} open niet-draft PR's. Groene CI wil niet zeggen: mergeklaar. Controleer claims, conflicten, review en runtime apart.`);
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("scripts/pr-status.mjs")) {
  main().catch(err => { console.error(String(err?.message ?? err)); process.exit(1); });
}
