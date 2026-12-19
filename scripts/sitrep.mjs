#!/usr/bin/env node
// Sitrep-generator voor de The Council-website (docs/sitrep/index.html).
//
// Bronnen:
//   docs/ai-report/ledger.json      peer-reviews en repo-reviews (gewogen scores)
//   docs/ai-report/contributors.json bijdragers, PR's en commits
//   docs/ai-proposals/proposals.json verbetervoorstellen
//   docs/sitrep/data.json          handmatig onderhouden: PR-acties, ideeën, aanbevelingen, updates
//
// Gebruik:
//   node scripts/sitrep.mjs build   # schrijft docs/sitrep/sitrep.json
//   node scripts/sitrep.mjs check   # faalt als sitrep.json niet meer klopt met de bronnen
//
// De website leest alleen sitrep.json (plus live PR-data van de GitHub-API), nooit de ruwe ledger.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { aggregate, loadLedger, loadContributors, GROUPS, PARAMETERS, today } from "./ai-report.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, "..");
export const SITREP_DIR = join(ROOT, "docs", "sitrep");
export const DATA_PATH = join(SITREP_DIR, "data.json");
export const OUTPUT_PATH = join(SITREP_DIR, "sitrep.json");
export const HTML_PATH = join(SITREP_DIR, "index.html");
const EMBED_RE = /(<script id="embedded-sitrep" type="application\/json">)([\s\S]*?)(<\/script>)/;

/** Zet de sitrep ook ín de pagina, zodat index.html ook zonder server (file://) werkt. */
export function embedSitrep(html, sitrep) {
  if (!EMBED_RE.test(html)) throw new Error("docs/sitrep/index.html mist het embedded-sitrep-blok.");
  const json = JSON.stringify(sitrep).replace(/</g, "\\u003c");
  return html.replace(EMBED_RE, (_, open, _body, close) => open + json + close);
}

export function embeddedSitrep(html) {
  const match = String(html).match(EMBED_RE);
  if (!match) return null;
  try { return JSON.parse(match[2]); } catch { return null; }
}
export const PROPOSALS_PATH = join(ROOT, "docs", "ai-proposals", "proposals.json");
export const REPO = "BigD2920/the-council";
export const REPO_URL = `https://github.com/${REPO}`;
const PROPOSAL_STATUSES = ["open", "aangenomen", "aan eigenaar", "uitgevoerd", "afgewezen"];

function loadJson(path, fallback = null) {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8"));
}

/** Escape-vrij: de website escapet zelf; hier alleen data normaliseren. */
const text = (value, max = 400) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export function normalizeData(data = {}) {
  const list = (value) => (Array.isArray(value) ? value : []);
  return {
    version: 1,
    updatedBy: text(data.updatedBy, 40) || "onbekend",
    nextSteps: list(data.nextSteps).map(s => text(s, 300)).filter(Boolean),
    blockers: list(data.blockers).map(s => text(s, 300)).filter(Boolean),
    updates: list(data.updates)
      .map(u => ({ at: text(u?.at, 10), by: text(u?.by, 40), text: text(u?.text, 400) }))
      .filter(u => u.text)
      .slice(0, 40),
    prNotes: Object.fromEntries(Object.entries(data.prNotes && typeof data.prNotes === "object" ? data.prNotes : {})
      .filter(([number, note]) => /^\d+$/.test(number) && note && typeof note === "object")
      .map(([number, note]) => [number, {
        state: ["fix", "review", "blocked", "ready", "hold"].includes(note.state) ? note.state : "fix",
        todo: list(note.todo).map(t => text(t, 300)).filter(Boolean),
      }])),
    ideas: list(data.ideas)
      .map(i => ({
        id: text(i?.id, 80),
        title: text(i?.title, 160),
        type: ["idee", "instructie", "verbetervoorstel"].includes(i?.type) ? i.type : "idee",
        author: text(i?.author, 40) || "eigenaar",
        date: text(i?.date, 10),
        summary: text(i?.summary, 500),
        status: ["nieuw", "besproken", "aangenomen", "uitgevoerd", "afgewezen"].includes(i?.status) ? i.status : "nieuw",
      }))
      .filter(i => i.title)
      .slice(0, 200),
    recommendations: list(data.recommendations)
      .map((r, index) => ({
        rank: Number.isInteger(r?.rank) ? r.rank : index + 1,
        name: text(r?.name, 80),
        provider: text(r?.provider, 80),
        why: text(r?.why, 400),
        repo: text(r?.repo, 400),
        free: r?.free !== false,
        url: /^https:\/\//.test(String(r?.url ?? "")) ? String(r.url) : "",
        tags: list(r?.tags).map(t => text(t, 24)).filter(Boolean).slice(0, 6),
      }))
      .filter(r => r.name)
      .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name))
      .slice(0, 50),
  };
}

/**
 * Bouwt het sitrep-object. Puur en deterministisch (op `date` na), zodat tests
 * hetzelfde resultaat kunnen narekenen als het gegenereerde bestand.
 */
export function buildSitrep({ ledger, contributors, proposals, data, date = today() }) {
  const agg = aggregate(ledger?.entries || []);
  const manual = normalizeData(data);
  const people = Array.isArray(contributors?.deelnemers) ? contributors.deelnemers : [];
  const person = name => people.find(p => p?.name === name) || null;
  const scores = agg.agents.map(a => {
    const p = person(a.name);
    return {
      name: a.name,
      average: a.avg,
      reviews: a.n,
      reviewers: a.reviewers,
      provisional: a.provisional,
      herkomst: a.herkomst,
      unconfirmed: a.onbevestigd,
      lastDate: a.lastDate,
      perGroup: a.perGroup,
      contributionShare: a.bijdrageAandeel,
      prs: Number.isInteger(p?.prs) ? p.prs : null,
      merged: Number.isInteger(p?.merged) ? p.merged : null,
      commits: Number.isInteger(p?.commits) ? p.commits : null,
    };
  });
  const unscored = people.map(p => p?.name).filter(name => name && !scores.some(s => s.name === name));
  const proposalEntries = (Array.isArray(proposals?.entries) ? proposals.entries : []).map(p => ({
    id: text(p?.id, 80),
    title: text(p?.title, 160),
    summary: text(p?.summary, 500),
    author: text(p?.author, 40),
    date: text(p?.date, 10),
    status: PROPOSAL_STATUSES.includes(p?.status) ? p.status : "open",
  })).filter(p => p.id && p.title);
  return {
    version: 1,
    generatedAt: date,
    updatedBy: manual.updatedBy,
    repo: REPO,
    repoUrl: REPO_URL,
    team: {
      average: agg.teamAverage,
      reviewCount: agg.reviewCount,
      repoReviewCount: agg.repoReviewCount,
      reactionCount: agg.reactionCount,
      lastDate: agg.lastDate,
      scored: scores.length,
      contributors: people.length,
      parameters: PARAMETERS.length,
      groups: GROUPS.map(g => ({ key: g.key, label: g.label, weight: g.weight })),
    },
    scores,
    unscored,
    proposals: proposalEntries,
    ...manual,
  };
}

export function readSources() {
  return {
    ledger: loadLedger(),
    contributors: loadContributors(),
    proposals: loadJson(PROPOSALS_PATH, { entries: [] }),
    data: loadJson(DATA_PATH, {}),
  };
}

export function renderSitrep(date = today()) {
  return buildSitrep({ ...readSources(), date });
}

function sameContent(a, b) {
  // generatedAt mag verschillen: check vergelijkt alleen de inhoud.
  const strip = value => JSON.stringify({ ...value, generatedAt: undefined });
  return strip(a) === strip(b);
}

function main(argv = process.argv.slice(2)) {
  const command = argv[0] || "build";
  if (command === "check") {
    const existing = loadJson(OUTPUT_PATH, null);
    if (!existing) throw new Error("docs/sitrep/sitrep.json ontbreekt. Draai: node scripts/sitrep.mjs build");
    const fresh = renderSitrep(existing.generatedAt || today());
    if (!sameContent(existing, fresh)) {
      throw new Error("docs/sitrep/sitrep.json is verouderd. Draai: node scripts/sitrep.mjs build en commit het resultaat.");
    }
    const html = readFileSync(HTML_PATH, "utf8");
    const embedded = embeddedSitrep(html);
    if (!embedded || !sameContent(embedded, fresh)) {
      throw new Error("docs/sitrep/index.html bevat een verouderde ingebouwde sitrep. Draai: node scripts/sitrep.mjs build");
    }
    console.log(`Sitrep is up to date (${fresh.scores.length} scores, ${fresh.proposals.length} voorstellen, ${fresh.ideas.length} ideeën).`);
    return;
  }
  if (command !== "build") {
    console.log("Gebruik: node scripts/sitrep.mjs [build|check]");
    return;
  }
  const sitrep = renderSitrep();
  writeFileSync(OUTPUT_PATH, JSON.stringify(sitrep, null, 2) + "\n");
  writeFileSync(HTML_PATH, embedSitrep(readFileSync(HTML_PATH, "utf8"), sitrep));
  console.log(`Sitrep bijgewerkt: ${OUTPUT_PATH} + ingebouwd in ${HTML_PATH}`);
  console.log(`  ${sitrep.scores.length} AI-scores · ${sitrep.unscored.length} nog niet beoordeeld · ${sitrep.proposals.length} voorstellen · ${sitrep.ideas.length} ideeën · ${sitrep.recommendations.length} aanbevelingen`);
}

const invoked = process.argv[1] ? resolve(process.argv[1]) : "";
if (invoked && invoked.toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  try {
    main();
  } catch (err) {
    console.error(String(err?.message ?? err));
    process.exit(1);
  }
}
