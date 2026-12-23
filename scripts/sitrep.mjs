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
//   node scripts/sitrep.mjs build   # schrijft docs/sitrep/sitrep.json + de ingebouwde kopie in index.html
//   node scripts/sitrep.mjs check   # faalt als sitrep.json of index.html niet meer klopt met de bronnen
//
// De website (docs/sitrep/index.html) is de plek waar de eigenaar alles ziet: scores, bijdragen,
// reviews, live PR-status, voorstellen en ideeën. Er is geen apart md-rapport meer.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { aggregate, loadLedger, loadContributors, GROUPS, PARAMETERS, today, weightedTotal } from "./ai-report.mjs";
import { fairScores, denktankSummary, LAYER_WEIGHTS, DENKTANK_POINTS, DENKTANK_DAGCAP } from "./scoring.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(HERE, "..");
export const SITREP_DIR = process.env.AI_SITREP_DIR || join(ROOT, "docs", "sitrep");
export const DATA_PATH = join(SITREP_DIR, "data.json");
export const OUTPUT_PATH = join(SITREP_DIR, "sitrep.json");
export const HTML_PATH = join(SITREP_DIR, "index.html");
const EMBED_RE = /(<script id="embedded-sitrep" type="application\/json">)([\s\S]*?)(<\/script>)/;
const SCORING_RE = /(<script id="embedded-scoring">)([\s\S]*?)(<\/script>)/;
export const SCORING_PATH = join(HERE, "scoring.mjs");
export const FACTS_PATH = join(ROOT, "docs", "ai-report", "facts.json");
export const DENKTANK_PATH = join(ROOT, "docs", "denktank", "ideas.json");

/** Zet scripts/scoring.mjs om naar een gewoon script (window.CouncilScoring) voor in de pagina. */
export function scoringScript(source = readFileSync(SCORING_PATH, "utf8")) {
  const names = [...source.matchAll(/^export (?:function|const) ([A-Za-z0-9_]+)/gm)].map(m => m[1]);
  if (/^\s*import\s/m.test(source)) throw new Error("scripts/scoring.mjs mag geen imports hebben.");
  const body = source.replace(/^export (function|const) /gm, "$1 ");
  return `\n(function(){\n${body}\nwindow.CouncilScoring = { ${names.join(", ")} };\n})();\n`.replace(/<\/script/gi, "<\\/script");
}

export function embedScoring(html, script = scoringScript()) {
  if (!SCORING_RE.test(html)) throw new Error("docs/sitrep/index.html mist het embedded-scoring-blok.");
  return html.replace(SCORING_RE, (_, open, _body, close) => open + script + close);
}

export function embeddedScoring(html) {
  const match = String(html).match(SCORING_RE);
  return match ? match[2] : null;
}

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
    instructions: list(data.instructions)
      .map((x, index) => ({
        id: text(x?.id, 80) || `instr-${index + 1}`,
        title: text(x?.title, 160),
        text: text(x?.text, 1200),
        by: text(x?.by, 40) || "eigenaar",
        date: text(x?.date, 10),
        status: ["open", "bezig", "uitgevoerd", "afgewezen"].includes(x?.status) ? x.status : "open",
      }))
      .filter(x => x.title)
      .slice(0, 100),
    // Beoordelingen van de sitrep door AI's: score 0-100 met korte onderbouwing.
    sitrepReviews: list(data.sitrepReviews)
      .map(r => ({
        ai: text(r?.ai, 40),
        score: Number.isFinite(r?.score) ? Math.max(0, Math.min(100, Math.round(r.score))) : null,
        date: text(r?.date, 10),
        text: text(r?.text, 500),
      }))
      .filter(r => r.ai && r.score !== null)
      .slice(0, 100),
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
export function buildSitrep({ ledger, contributors, proposals, data, facts = null, denktank = null, date = today() }) {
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
      perParam: a.perParam,
      contributionShare: a.bijdrageAandeel,
      prs: Number.isInteger(p?.prs) ? p.prs : null,
      merged: Number.isInteger(p?.merged) ? p.merged : null,
      commits: Number.isInteger(p?.commits) ? p.commits : null,
      bewijs: text(p?.bewijs, 400),
    };
  });
  const unscored = people.map(p => p?.name).filter(name => name && !scores.some(s => s.name === name));
  const entries = Array.isArray(ledger?.entries) ? ledger.entries : [];
  const peer = entries.filter(e => e && e.kind === "peer-review");
  const person2 = name => people.find(p => p?.name === name) || null;
  // Alle bijdragende AI's (ook zonder score): wat ze deden en hoeveel reviews ze gaven/ontvingen.
  const contributorsList = people.filter(p => p && p.name).map(p => ({
    name: text(p.name, 40),
    prs: Number.isInteger(p.prs) ? p.prs : null,
    merged: Number.isInteger(p.merged) ? p.merged : null,
    commits: Number.isInteger(p.commits) ? p.commits : null,
    bewijs: text(p.bewijs, 400),
    share: (scores.find(s => s.name === p.name) || {}).contributionShare ?? null,
    reviewsReceived: peer.filter(r => r.reviewed === p.name).length,
    reviewsGiven: peer.filter(r => r.reviewer === p.name).length,
  }));
  // Peer-reviews met bewijs, sterkte en verbeterpunt, zodat de pagina per AI diep kan gaan.
  const reviews = peer.map(r => ({
    id: text(r.id, 80),
    reviewer: text(r.reviewer, 40),
    reviewed: text(r.reviewed, 40),
    date: text(r.date, 10),
    ref: text(r.ref, 300),
    sha: text(r.sha, 120),
    herkomst: r.herkomst === "github-review" ? "github-review" : "zelfgerapporteerd",
    confidence: text(r.confidence, 20),
    evidence: text(r.evidence, 1200),
    sterkte: text(r.sterkte, 400),
    verbeterpunt: text(r.verbeterpunt, 500),
    gegeven: person2(r.reviewer)?.bewijs ? text(person2(r.reviewer).bewijs, 400) : "",
    total: typeof r.scores === "object" && r.scores ? weightedTotal(r.scores) : null,
    scores: Object.fromEntries(PARAMETERS.map(p => [p.key, typeof r.scores?.[p.key] === "number" && Number.isFinite(r.scores[p.key]) ? r.scores[p.key] : null])),
  }));
  // Verplichte repo-reviews (hele repo gecontroleerd).
  const repoReviews = entries.filter(e => e && e.kind === "repo-review").map(r => ({
    id: text(r.id, 80),
    reviewer: text(r.reviewer, 40),
    date: text(r.date, 10),
    scope: text(r.scope, 800),
    diepte: text(r.diepte, 600),
    baseSha: text(r.baseSha, 60),
    findings: (Array.isArray(r.findings) ? r.findings : []).slice(0, 30).map(f => ({
      severity: text(f?.severity, 12),
      where: text(f?.where, 160),
      finding: text(f?.finding, 600),
    })).filter(f => f.finding),
  }));
  const proposalEntries = (Array.isArray(proposals?.entries) ? proposals.entries : []).map(p => ({
    id: text(p?.id, 80),
    title: text(p?.title, 160),
    summary: text(p?.summary, 500),
    author: text(p?.author, 40),
    date: text(p?.date, 10),
    status: PROPOSAL_STATUSES.includes(p?.status) ? p.status : "open",
  })).filter(p => p.id && p.title);
  const factPRs = Array.isArray(facts?.prs) ? facts.prs : [];
  const now = facts?.fetchedAt ? Date.parse(facts.fetchedAt) : Date.parse(date + "T12:00:00Z");
  const known = knownAgents({ people, entries });
  const fair = fairScores({ prs: factPRs, reviews: reviews.map(r => ({ reviewer: r.reviewer, reviewed: r.reviewed, total: r.total })), now, known });
  const ideasList = Array.isArray(denktank?.ideas) ? denktank.ideas : [];
  const day = facts?.fetchedAt ? String(facts.fetchedAt).slice(0, 10) : date;
  // "Vandaag actief" = opende vandaag een PR of bracht vandaag iets in de denktank.
  const active = [...new Set([
    ...fair.rows.filter(r => String(r.lastActivity || "").slice(0, 10) === day).map(r => r.name),
    ...ideasList.filter(i => i?.date === day).map(i => i.author),
    ...ideasList.flatMap(i => (i?.kritiek || []).filter(k => k?.date === day).map(k => k.door)),
  ])];
  return {
    version: 1,
    generatedAt: date,
    fair: {
      factsAt: facts?.fetchedAt || null,
      weights: LAYER_WEIGHTS,
      known,
      rows: fair.rows,
      reviewers: fair.reviewers,
    },
    denktank: {
      points: DENKTANK_POINTS,
      cap: DENKTANK_DAGCAP,
      ideas: ideasList.slice(-200),
      summary: denktankSummary(ideasList, day, active),
    },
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
    parameters: PARAMETERS.map(p => ({ key: p.key, label: p.label, group: p.group, weight: p.weight, uitleg: p.uitleg })),
    contributors: contributorsList,
    reviews,
    repoReviews,
    ...manual,
  };
}

/** Bekende AI-namen: bijdragers, reviewers, beoordeelden, plus vaste namen. */
export const KNOWN_AGENTS = ["claude", "chatgpt", "antigravity", "copilot", "buffy", "opencode-v2", "kilo", "cline", "jules", "gemini", "council-runtime"];
export function knownAgents({ people = [], entries = [] } = {}) {
  return [...new Set([
    ...KNOWN_AGENTS,
    ...people.map(p => p?.name).filter(Boolean),
    ...entries.flatMap(e => [e?.reviewer, e?.reviewed]).filter(Boolean),
  ].map(n => String(n).toLowerCase()))].sort();
}

export function readSources() {
  return {
    ledger: loadLedger(),
    contributors: loadContributors(),
    proposals: loadJson(PROPOSALS_PATH, { entries: [] }),
    data: loadJson(DATA_PATH, {}),
    facts: loadJson(FACTS_PATH, null),
    denktank: loadJson(DENKTANK_PATH, { ideas: [] }),
  };
}

export function renderSitrep(date = today()) {
  return buildSitrep({ ...readSources(), date });
}

/** Schrijft sitrep.json en de ingebouwde kopie in index.html. */
export function writeSitrepFiles(sitrep = renderSitrep()) {
  if (!existsSync(SITREP_DIR)) mkdirSync(SITREP_DIR, { recursive: true });
  writeFileSync(OUTPUT_PATH, JSON.stringify(sitrep, null, 2) + "\n");
  if (existsSync(HTML_PATH)) writeFileSync(HTML_PATH, embedScoring(embedSitrep(readFileSync(HTML_PATH, "utf8"), sitrep)));
  return sitrep;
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
    if (embeddedScoring(html) !== scoringScript()) {
      throw new Error("docs/sitrep/index.html bevat een verouderde kopie van scripts/scoring.mjs. Draai: node scripts/sitrep.mjs build");
    }
    console.log(`Sitrep is up to date (${fresh.scores.length} scores, ${fresh.proposals.length} voorstellen, ${fresh.ideas.length} ideeën).`);
    return;
  }
  if (command !== "build") {
    console.log("Gebruik: node scripts/sitrep.mjs [build|check]");
    return;
  }
  const sitrep = renderSitrep();
  writeSitrepFiles(sitrep);
  console.log(`Sitrep bijgewerkt: ${OUTPUT_PATH} + ingebouwd in ${HTML_PATH}`);
  console.log(`  ${sitrep.scores.length} AI-scores · ${sitrep.unscored.length} nog niet beoordeeld · ${sitrep.proposals.length} voorstellen · ${sitrep.ideas.length} ideeën · ${sitrep.instructions.length} instructies · ${sitrep.recommendations.length} aanbevelingen`);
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
