#!/usr/bin/env node
// Zet labels `prioriteit-<n>` en `gebied: <claimgebied>` op issues, zonder AI en zonder te raden:
// prioriteit komt alleen uit de titel, het gebied uit genoemde bestanden, claimregels of de titelscope.
// Het script voegt alleen labels toe en haalt er nooit een weg.
// Gebruik: node scripts/issue-triage.mjs <issue-nummer>|--all [--dry-run]
import { pathToFileURL } from "node:url";
import { loadClaimAreas } from "./claim-areas.mjs";

export function labelsFor({ title = "", body = "" }, areas) {
  const labels = [];
  const priorities = [...String(title).matchAll(/\b(?:PRIORITEIT\s*|P)([0-3])(?!\d)/g)].map(m => Number(m[1]));
  if (priorities.length) labels.push(`prioriteit-${Math.min(...priorities)}`);

  const text = String(body || "");
  // Alleen paden met een map: "lees AGENTS.md" in een opdracht maakt het nog geen regelwerk.
  const paths = text.match(/[\w.-]+(?:\/[\w.-]+)+\.(?:js|mjs|rs|css|json|yml|sh|md)\b/g) || [];
  const claims = new Set([...text.matchAll(/^\s*claim:\s*([a-z-]+)/gim)].map(m => m[1].toLowerCase()));
  const scope = (String(title).match(/^\w+\(([a-z-]+)\):/) || [])[1];
  for (const area of areas) {
    if (area.gedeeld) continue;
    const exact = new RegExp(area.patroon);
    // Hulpbestanden zoals app/src/selfwork-taken.js horen bij het gebied met dezelfde naam.
    const sibling = new RegExp(`^app/(?:src|tests|src-tauri/src)/${area.id}[-_.]`);
    if (scope === area.id || claims.has(area.id) || paths.some(p => exact.test(p) || sibling.test(p))) labels.push(`gebied: ${area.id}`);
  }
  return labels;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const number = args.find(a => /^\d+$/.test(a));
  if (!number && !args.includes("--all")) throw new Error("Geef een issue-nummer of --all.");
  const repo = process.env.GITHUB_REPOSITORY || "BigD2920/the-council";
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GH_TOKEN ontbreekt.");
  const call = async (path, method = "GET", body) => {
    const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      method, body: body && JSON.stringify(body),
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status} voor ${method} ${path}`);
    return res.json();
  };
  const issues = [];
  if (number) issues.push(await call(`/issues/${number}`));
  else for (let page = 1; ; page++) {
    const batch = await call(`/issues?state=open&per_page=100&page=${page}`);
    issues.push(...batch);
    if (batch.length < 100) break;
  }
  const { gebieden } = loadClaimAreas();
  for (const issue of issues.filter(i => !i.pull_request)) {
    const present = new Set(issue.labels.map(l => l.name));
    const missing = labelsFor(issue, gebieden).filter(l => !present.has(l));
    if (!missing.length) continue;
    if (!dryRun) await call(`/issues/${issue.number}/labels`, "POST", { labels: missing });
    console.log(`#${issue.number}: ${missing.join(", ")}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => { console.error(String(err?.message ?? err)); process.exit(1); });
}
