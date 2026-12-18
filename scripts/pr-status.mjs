#!/usr/bin/env node
// Alleen-lezen statusoverzicht van open PR's voor de eigenaar en AI-teamleden.
// Gebruikt de bestaande git-credential (host github.com) en print nooit een token.
// Gebruik: node scripts/pr-status.mjs [eigenaar/repo]
import { spawnSync } from "node:child_process";

const REPO = process.argv[2] || process.env.GITHUB_REPOSITORY || "BigD2920/the-council";

export function summarizeChecks(checkRuns) {
  const runs = Array.isArray(checkRuns) ? checkRuns : [];
  const failed = runs.filter(r => r.conclusion === "failure" || r.conclusion === "timed_out" || r.conclusion === "cancelled").map(r => r.name);
  const pending = runs.filter(r => r.status !== "completed").map(r => r.name);
  const green = runs.length > 0 && failed.length === 0 && pending.length === 0;
  return { total: runs.length, failed, pending, green };
}

export function countFormalReviews(reviews) {
  return (Array.isArray(reviews) ? reviews : []).filter(r => ["APPROVED", "CHANGES_REQUESTED", "DISMISSED"].includes(r.state)).length;
}

export function buildRow(pr, checkRuns, reviews) {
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
    title: String(pr.title || "").slice(0, 60),
  };
}

export function formatTable(rows) {
  const lines = ["| PR | Draft | CI op head | Formele reviews | Merge-status | Titel |", "|---|---|---|---|---|---|"];
  for (const r of rows) lines.push(`| #${r.number} | ${r.draft ? "ja" : "nee"} | ${r.ci} | ${r.reviews} | ${r.mergeable} | ${r.title} |`);
  return lines.join("\n");
}

function readToken() {
  const res = spawnSync("git", ["credential", "fill"], { input: "protocol=https\nhost=github.com\n\n", encoding: "utf8" });
  const line = String(res.stdout || "").split(/\r?\n/).find(l => l.startsWith("password="));
  if (!line) throw new Error("Geen GitHub-token gevonden via git credential.");
  return line.slice("password=".length);
}

async function main() {
  const token = readToken();
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };
  const get = async path => {
    const res = await fetch(`https://api.github.com/repos/${REPO}${path}`, { headers });
    if (!res.ok) throw new Error(`GitHub API ${res.status} voor ${path}`);
    return res.json();
  };
  const prs = await get("/pulls?state=open&per_page=100");
  const rows = [];
  for (const pr of prs) {
    if (pr.draft) continue;
    const detail = await get(`/pulls/${pr.number}`);
    const checks = await get(`/commits/${pr.head.sha}/check-runs?per_page=100`);
    const reviews = await get(`/pulls/${pr.number}/reviews`);
    rows.push(buildRow({ ...pr, mergeable_state: detail.mergeable_state || pr.mergeable_state }, checks.check_runs, reviews));
  }
  console.log(formatTable(rows));
  console.log(`\n${rows.length} open niet-draft PR's. Groene CI wil niet zeggen: mergeklaar. Controleer claims, conflicten, review en runtime apart.`);
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("scripts/pr-status.mjs")) {
  main().catch(err => { console.error(String(err?.message ?? err)); process.exit(1); });
}
