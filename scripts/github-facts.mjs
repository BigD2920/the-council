#!/usr/bin/env node
// Haalt de harde feiten (alle PR's + 👍/👎-reacties + diffgrootte) uit GitHub voor laag 1 van de eerlijke score.
// Schrijft docs/ai-report/facts.json. Geen sleutel nodig (publieke repo); GITHUB_TOKEN mag (hogere limiet,
// nodig voor de detailaanvragen per gemergede PR: de lijst-API geeft additions/deletions niet mee).
//
//   node scripts/github-facts.mjs fetch                       # via api.github.com
//   node scripts/github-facts.mjs from --pulls p.json --issues i.json   # uit eerder opgehaalde JSON (bv. gh api)
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compactPRs } from "./scoring.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const FACTS_PATH = process.env.AI_FACTS_PATH || join(HERE, "..", "docs", "ai-report", "facts.json");
const REPO = "BigD2920/the-council";
const MAX_PAGES = 10;
const DETAIL_WORKERS = 4;

async function pages(path) {
  const all = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const headers = { Accept: "application/vnd.github+json", "User-Agent": "the-council-sitrep" };
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const res = await fetch(`https://api.github.com/repos/${REPO}/${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub ${res.status} op ${path}`);
    const list = await res.json();
    all.push(...list);
    if (list.length < 100) break;
  }
  return all;
}

export function factsFile(pulls, issues, source, at = new Date().toISOString()) {
  return { version: 1, fetchedAt: at, source, prs: compactPRs(pulls, issues) };
}

/**
 * Vult per gemergede PR de diffgrootte aan (additions/deletions/changed_files). De lijst-API geeft
 * die niet mee. Mislukt een detailaanvraag, dan blijft de PR ongemoeid en valt de score terug op
 * het standaardgewicht. Geeft dezelfde lijst terug.
 */
export async function withSizes(pulls, fetchImpl = fetch, token = process.env.GITHUB_TOKEN) {
  const todo = pulls.filter(p => p && p.merged_at && Number.isInteger(p.number) && !Number.isFinite(p.additions) && !Number.isFinite(p.deletions));
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const p = todo[next++];
      try {
        const headers = { Accept: "application/vnd.github+json", "User-Agent": "the-council-sitrep" };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetchImpl(`https://api.github.com/repos/${REPO}/pulls/${p.number}`, { headers });
        if (!res || !res.ok) continue;
        const d = await res.json();
        if (Number.isFinite(d.additions)) p.additions = d.additions;
        if (Number.isFinite(d.deletions)) p.deletions = d.deletions;
        if (Number.isFinite(d.changed_files)) p.changed_files = d.changed_files;
      } catch { /* grootte ontbreekt: standaardgewicht in de score */ }
    }
  };
  await Promise.all(Array.from({ length: Math.min(DETAIL_WORKERS, todo.length) }, worker));
  return pulls;
}

async function main(argv = process.argv.slice(2)) {
  const cmd = argv[0];
  let file;
  if (cmd === "fetch") {
    const [pulls, issues] = await Promise.all([pages("pulls?state=all"), pages("issues?state=all")]);
    await withSizes(pulls);
    file = factsFile(pulls, issues, "api.github.com");
  } else if (cmd === "from") {
    const arg = k => argv[argv.indexOf(k) + 1];
    file = factsFile(JSON.parse(readFileSync(arg("--pulls"), "utf8")), JSON.parse(readFileSync(arg("--issues"), "utf8")), "gh api (lokaal)");
  } else {
    console.log("Gebruik: node scripts/github-facts.mjs fetch | from --pulls p.json --issues i.json");
    return;
  }
  writeFileSync(FACTS_PATH, JSON.stringify(file, null, 2) + "\n");
  console.log(`Feiten bijgewerkt: ${file.prs.length} PR's → ${FACTS_PATH}. Draai nu: node scripts/sitrep.mjs build`);
}

const invoked = process.argv[1] ? resolve(process.argv[1]) : "";
if (invoked && invoked.toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  main().catch(err => { console.error(String(err?.message ?? err)); process.exit(1); });
}
