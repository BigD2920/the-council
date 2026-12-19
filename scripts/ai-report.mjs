#!/usr/bin/env node
// AI-rapport- en peerscoresysteem — zie AI_REPORT_SYSTEM.md.
// Leest/schrijft docs/ai-report/ledger.json (append-only) en genereert docs/ai-report/SCORECARD.md.
// Geen dependencies, geen netwerk, geen kosten.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, "..");
export const DEFAULT_LEDGER = join(ROOT, "docs", "ai-report", "ledger.json");
export const DEFAULT_SCORECARD = join(ROOT, "docs", "ai-report", "SCORECARD.md");

// De zes peer-scoreparameters. Gewichten tellen op tot 100.
export const PARAMETERS = [
  { key: "werk", label: "Werkomvang", weight: 20 },
  { key: "kwaliteit", label: "Kwaliteit", weight: 25 },
  { key: "tests", label: "Tests & verificatie", weight: 15 },
  { key: "eerlijkheid", label: "Eerlijkheid & bewijs", weight: 15 },
  { key: "samenwerking", label: "Samenwerking", weight: 15 },
  { key: "overdracht", label: "Overdracht", weight: 10 },
];

export const MAX_REVIEWS = 5; // venster: laatste N peer-reviews per AI
export const AGENT_SLUG = /^[a-z0-9][a-z0-9-]{1,31}$/;
export const SEVERITIES = ["BLOCKER", "HIGH", "MEDIUM", "LOW", "NIT"];
export const CONFIDENCES = ["laag", "middel", "hoog"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{2,80}$/;

const round2 = n => Math.round(n * 100) / 100;
const num = n => Number(n.toFixed(1));

export function ledgerPath() {
  return process.env.AI_REPORT_LEDGER || DEFAULT_LEDGER;
}
export function scorecardPath() {
  return process.env.AI_REPORT_SCORECARD || DEFAULT_SCORECARD;
}
export function today() {
  return new Date().toISOString().slice(0, 10);
}

export function isAgent(value) {
  return typeof value === "string" && AGENT_SLUG.test(value);
}

// Gewogen totaal (0-10) van de gescoorde parameters; N/B (null) telt niet mee.
export function weightedTotal(scores) {
  if (!scores || typeof scores !== "object") return null;
  let weightSum = 0;
  let total = 0;
  let scored = 0;
  for (const p of PARAMETERS) {
    const s = scores[p.key];
    if (typeof s === "number" && Number.isFinite(s)) {
      weightSum += p.weight;
      total += s * p.weight;
      scored++;
    }
  }
  if (!scored) return null;
  return round2(total / weightSum);
}

// Visuele balk van 10 cellen.
export function bar(score, width = 10) {
  const clamped = Math.max(0, Math.min(10, Number(score) || 0));
  const filled = Math.round((clamped / 10) * width);
  return "█".repeat(filled) + "░".repeat(width - filled);
}

// Append-only ledger; lege ledger als het bestand nog niet bestaat.
export function loadLedger(path = ledgerPath()) {
  if (!existsSync(path)) return { version: 1, entries: [] };
  return JSON.parse(readFileSync(path, "utf8"));
}
export function saveLedger(ledger, path = ledgerPath()) {
  writeFileSync(path, JSON.stringify(ledger, null, 2) + "\n", "utf8");
}

export function validateLedger(ledger) {
  const errors = [];
  if (!ledger || typeof ledger !== "object" || Array.isArray(ledger)) return ["ledger is geen object"];
  if (ledger.version !== 1) errors.push("ledger.version moet 1 zijn");
  if (!Array.isArray(ledger.entries)) return [...errors, "ledger.entries ontbreekt of is geen lijst"];

  const ids = new Set();
  for (const [i, e] of ledger.entries.entries()) {
    const at = `entries[${i}]${e && e.id ? ` (${e.id})` : ""}`;
    if (!e || typeof e !== "object" || Array.isArray(e)) {
      errors.push(`${at}: geen object`);
      continue;
    }
    if (typeof e.id !== "string" || !ID_RE.test(e.id)) errors.push(`${at}: id ongeldig (3-80 tekens: a-z, 0-9, -)`);
    else if (ids.has(e.id)) errors.push(`${at}: dubbele id`);
    else ids.add(e.id);
    if (typeof e.date !== "string" || !DATE_RE.test(e.date)) errors.push(`${at}: date moet JJJJ-MM-DD zijn`);
    if (!["repo-review", "peer-review", "reactie"].includes(e.kind)) {
      errors.push(`${at}: onbekende kind '${e.kind}' (mag: repo-review, peer-review, reactie)`);
      continue;
    }

    if (e.kind === "repo-review") {
      if (!isAgent(e.reviewer)) errors.push(`${at}: reviewer moet een agent-slug zijn`);
      if (typeof e.scope !== "string" || e.scope.trim().length < 10) errors.push(`${at}: scope ontbreekt (wat is geïnspecteerd)`);
      if (typeof e.diepte !== "string" || e.diepte.trim().length < 10) errors.push(`${at}: diepte ontbreekt (hoe grondig / wat niet)`);
      if (typeof e.verdict !== "string" || e.verdict.trim().length < 10) errors.push(`${at}: verdict ontbreekt`);
      if (!Array.isArray(e.findings)) errors.push(`${at}: findings moet een lijst zijn`);
      else for (const [j, f] of e.findings.entries()) {
        if (!f || typeof f !== "object") { errors.push(`${at}.findings[${j}]: geen object`); continue; }
        if (!SEVERITIES.includes(f.severity)) errors.push(`${at}.findings[${j}]: severity moet een van ${SEVERITIES.join("/")} zijn`);
        if (typeof f.where !== "string" || !f.where.trim()) errors.push(`${at}.findings[${j}]: where ontbreekt`);
        if (typeof f.finding !== "string" || f.finding.trim().length < 10) errors.push(`${at}.findings[${j}]: finding ontbreekt`);
      }
      if (e.nietGecontroleerd !== undefined && (!Array.isArray(e.nietGecontroleerd) || e.nietGecontroleerd.some(x => typeof x !== "string"))) errors.push(`${at}: nietGecontroleerd moet een lijst met teksten zijn`);
    }

    if (e.kind === "peer-review") {
      if (!isAgent(e.reviewer)) errors.push(`${at}: reviewer moet een agent-slug zijn`);
      if (!isAgent(e.reviewed)) errors.push(`${at}: reviewed moet een agent-slug zijn`);
      if (e.reviewer === e.reviewed) errors.push(`${at}: zelfbeoordeling is ongeldig (reviewer === reviewed)`);
      if (typeof e.ref !== "string" || e.ref.trim().length < 3) errors.push(`${at}: ref ontbreekt (PR-nummer(s) en/of commit-SHA van het beoordeelde werk)`);
      if (e.sha !== undefined && typeof e.sha !== "string") errors.push(`${at}: sha moet een tekst zijn`);
      const scores = e.scores;
      if (!scores || typeof scores !== "object" || Array.isArray(scores)) errors.push(`${at}: scores ontbreekt`);
      else {
        const keys = Object.keys(scores);
        for (const k of keys) if (!PARAMETERS.some(p => p.key === k)) errors.push(`${at}: onbekende scoreparameter '${k}'`);
        let numeric = 0;
        for (const p of PARAMETERS) {
          if (!(p.key in scores)) { errors.push(`${at}: score '${p.key}' ontbreekt (gebruik null voor N/B)`); continue; }
          const v = scores[p.key];
          if (v === null) continue;
          if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 10) errors.push(`${at}: score '${p.key}' moet 0-10 zijn of null (N/B)`);
          else numeric++;
        }
        if (!numeric) errors.push(`${at}: minstens één score moet een getal zijn`);
      }
      if (typeof e.evidence !== "string" || e.evidence.trim().length < 20) errors.push(`${at}: evidence ontbreekt (wat heb je gecontroleerd; min. 20 tekens)`);
      if (typeof e.sterkte !== "string" || e.sterkte.trim().length < 5) errors.push(`${at}: sterkte ontbreekt`);
      if (typeof e.verbeterpunt !== "string" || e.verbeterpunt.trim().length < 5) errors.push(`${at}: verbeterpunt ontbreekt`);
      if (e.confidence !== undefined && !CONFIDENCES.includes(e.confidence)) errors.push(`${at}: confidence moet een van ${CONFIDENCES.join("/")} zijn`);
    }

    if (e.kind === "reactie") {
      if (!isAgent(e.author)) errors.push(`${at}: author moet een agent-slug zijn`);
      if (typeof e.op !== "string" || !e.op) errors.push(`${at}: op ontbreekt (id van de peer-review waarop je reageert)`);
      if (typeof e.text !== "string" || e.text.trim().length < 10) errors.push(`${at}: text ontbreekt`);
    }
  }

  for (const e of ledger.entries) {
    if (e && e.kind === "reactie" && typeof e.op === "string") {
      const target = ledger.entries.find(x => x && x.id === e.op);
      if (!target || target.kind !== "peer-review") errors.push(`reactie (${e.id}): op='${e.op}' verwijst niet naar een bestaande peer-review`);
    }
  }
  return errors;
}

// Bouwt een peer-review-record met unieke id. `existingIds` is een Set of lijst van bestaande id's.
export function buildPeerReview({ reviewer, reviewed, ref, sha, scores, evidence, sterkte, verbeterpunt, confidence, date, existingIds = [] }) {
  const base = `pr-${date}-${reviewer}-${reviewed}`;
  const taken = new Set(existingIds);
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  const entry = { kind: "peer-review", id, date, reviewer, reviewed, ref, scores, evidence, sterkte, verbeterpunt };
  if (sha) entry.sha = sha;
  if (confidence) entry.confidence = confidence;
  return entry;
}

// Aggregatie: gemiddelde van de laatste MAX_REVIEWS peer-reviews per AI.
export function aggregate(entries = []) {
  const reviews = (Array.isArray(entries) ? entries : []).filter(e => e && e.kind === "peer-review");
  const byAgent = new Map();
  for (const r of reviews) {
    if (!byAgent.has(r.reviewed)) byAgent.set(r.reviewed, []);
    byAgent.get(r.reviewed).push(r);
  }
  const agents = [];
  for (const [name, list] of byAgent) {
    const ordered = list
      .map((r, i) => ({ r, i }))
      .sort((a, b) => (a.r.date < b.r.date ? -1 : a.r.date > b.r.date ? 1 : a.i - b.i))
      .map(x => x.r);
    const window = ordered.slice(-MAX_REVIEWS);
    const totals = window.map(r => weightedTotal(r.scores)).filter(v => v !== null);
    if (!totals.length) continue;
    const avg = round2(totals.reduce((a, b) => a + b, 0) / totals.length);
    const perParam = {};
    for (const p of PARAMETERS) {
      const vals = window.map(r => r.scores?.[p.key]).filter(v => typeof v === "number");
      if (vals.length) perParam[p.key] = round2(vals.reduce((a, b) => a + b, 0) / vals.length);
    }
    agents.push({
      name,
      avg,
      n: window.length,
      reviewers: new Set(window.map(r => r.reviewer)).size,
      provisional: window.length === 1,
      perParam,
      lastDate: ordered[ordered.length - 1].date,
    });
  }
  agents.sort((a, b) => b.avg - a.avg || a.name.localeCompare(b.name));
  const dates = (Array.isArray(entries) ? entries : []).map(e => e?.date).filter(d => typeof d === "string").sort();
  return {
    agents,
    reviewCount: reviews.length,
    repoReviewCount: (Array.isArray(entries) ? entries : []).filter(e => e?.kind === "repo-review").length,
    teamAverage: agents.length >= 2 ? round2(agents.reduce((a, x) => a + x.avg, 0) / agents.length) : null,
    lastDate: dates.length ? dates[dates.length - 1] : null,
  };
}

// Klein visueel rapport voor onderaan een antwoord aan de eigenaar.
export function formatScorecard(agg, { datum = today() } = {}) {
  const lines = [];
  const team = agg.teamAverage !== null ? ` · teamgemiddelde ${num(agg.teamAverage)}/10` : "";
  const provisional = agg.agents.length === 1 && agg.agents[0].provisional ? " — voorlopig" : "";
  lines.push(`AI-rapport · ${datum} · ${agg.reviewCount} peer-review${agg.reviewCount === 1 ? "" : "s"}${team}${provisional}`);
  if (!agg.agents.length) {
    lines.push("Nog geen peer-reviews — alle scores N/B.");
    return lines.join("\n");
  }
  const width = Math.max(...agg.agents.map(a => a.name.length));
  for (const a of agg.agents) {
    const label = a.name.padEnd(width, " ");
    const detail = `(${a.n} review${a.n === 1 ? "" : "s"}${a.provisional ? " — voorlopig" : ""})`;
    lines.push(`${label}  ${bar(a.avg)}  ${num(a.avg).toFixed(1)}/10  ${detail}`);
  }
  return lines.join("\n");
}

function paramCell(value) {
  return typeof value === "number" ? num(value).toString() : "N/B";
}

// Volledige, deterministische SCORECARD.md (alleen afhankelijk van de ledger-inhoud).
export function renderScorecard(ledger, { datum } = {}) {
  const entries = Array.isArray(ledger?.entries) ? ledger.entries : [];
  const agg = aggregate(entries);
  const day = datum || agg.lastDate || today();
  const out = [];
  out.push("# AI-rapport — gegenereerd uit de ledger");
  out.push("");
  out.push("> Gegenereerd door `node scripts/ai-report.mjs render` uit `docs/ai-report/ledger.json`.");
  out.push("> Niet met de hand bijwerken. Regels en schema: `AI_REPORT_SYSTEM.md`.");
  out.push("");
  out.push("## Compact AI-rapport (voor onderaan eigenaar-antwoorden)");
  out.push("");
  out.push("```");
  out.push(formatScorecard(agg, { datum: day }));
  out.push("```");
  out.push("");
  out.push("## Peerrapportcijfers");
  out.push("");
  if (!agg.agents.length) {
    out.push("Nog geen peer-reviews — alle scores N/B.");
  } else {
    out.push("| AI | Gemiddelde /10 | N | Reviewers | Status | " + PARAMETERS.map(p => `${p.label} (${p.weight}%)`).join(" | ") + " |");
    out.push("|---|---:|---:|---:|---|" + PARAMETERS.map(() => "---:").join("|") + "|");
    for (const a of agg.agents) {
      out.push(`| ${a.name} | ${num(a.avg).toFixed(1)} | ${a.n} | ${a.reviewers} | ${a.provisional ? "voorlopig (1 review)" : "gemiddelde laatste " + MAX_REVIEWS} | ` + PARAMETERS.map(p => paramCell(a.perParam[p.key])).join(" | ") + " |");
    }
    out.push("");
    out.push(agg.teamAverage !== null
      ? `Teamgemiddelde: **${num(agg.teamAverage).toFixed(1)}/10** over ${agg.agents.length} beoordeelde AI's.`
      : "Teamgemiddelde: **N/B** (minder dan twee beoordeelde AI's).");
  }
  out.push("");
  out.push("## Verplichte repo-reviews");
  out.push("");
  const repoReviews = entries.filter(e => e && e.kind === "repo-review");
  if (!repoReviews.length) out.push("Nog geen repo-review vastgelegd.");
  for (const r of repoReviews) {
    const counts = SEVERITIES.map(s => [s, (r.findings || []).filter(f => f.severity === s).length]).filter(([, n]) => n > 0).map(([s, n]) => `${n} ${s}`).join(" · ");
    out.push(`### ${r.id} — ${r.reviewer} (${r.date}${r.baseSha ? `, basis \`${String(r.baseSha).slice(0, 8)}\`` : ""})`);
    out.push("");
    out.push(`- **Diepte:** ${r.diepte}`);
    out.push(`- **Verdict:** ${r.verdict}`);
    if (counts) out.push(`- **Bevindingen:** ${counts}`);
    for (const f of r.findings || []) out.push(`- **${f.severity}** \`${f.where}\` — ${f.finding}`);
    if (Array.isArray(r.nietGecontroleerd) && r.nietGecontroleerd.length) out.push(`- **Niet gecontroleerd:** ${r.nietGecontroleerd.join("; ")}`);
    out.push("");
  }
  out.push("## Laatste peer-reviews");
  out.push("");
  const peerReviews = entries.filter(e => e && e.kind === "peer-review");
  if (!peerReviews.length) out.push("Nog geen peer-reviews vastgelegd.");
  else {
    out.push("| Datum | Reviewer → beoordeelde | Werk | Totaal | Sterkte | Verbeterpunt |");
    out.push("|---|---|---|---:|---|---|");
    for (const r of peerReviews) {
      const t = weightedTotal(r.scores);
      out.push(`| ${r.date} | ${r.reviewer} → ${r.reviewed} | ${r.ref} | ${t === null ? "N/B" : num(t).toFixed(1)} | ${r.sterkte} | ${r.verbeterpunt} |`);
    }
  }
  const reacties = entries.filter(e => e && e.kind === "reactie");
  if (reacties.length) {
    out.push("");
    out.push("## Reacties op peer-reviews");
    out.push("");
    for (const r of reacties) out.push(`- ${r.date} — **${r.author}** op \`${r.op}\`: ${r.text}`);
  }
  out.push("");
  out.push("## Commando's");
  out.push("");
  out.push("```bash");
  out.push("node scripts/ai-report.mjs scorecard   # compact AI-rapport voor onderaan je antwoord");
  out.push("node scripts/ai-report.mjs review --reviewer <ai> --reviewed <ai> --ref \"PR #141, #142\" \\");
  out.push("  --werk 8 --kwaliteit 8 --tests 8 --eerlijkheid 8 --samenwerking 7 --overdracht 6 \\");
  out.push("  --evidence \"...\" --sterkte \"...\" --verbeterpunt \"...\"");
  out.push("node scripts/ai-report.mjs verify      # controleert de ledger");
  out.push("node scripts/ai-report.mjs render      # werkt dit bestand bij");
  out.push("node --test scripts/ai-report.test.mjs # tests");
  out.push("```");
  out.push("");
  return out.join("\n");
}

const HELP = `AI-rapport- en peerscoresysteem — zie AI_REPORT_SYSTEM.md

Gebruik:
  node scripts/ai-report.mjs scorecard [--datum JJJJ-MM-DD]
      Print het compacte visuele AI-rapport voor onderaan een antwoord aan de eigenaar.

  node scripts/ai-report.mjs review --reviewer <ai> --reviewed <ai> --ref "<werk>"
      --werk <0-10|nb> --kwaliteit <..> --tests <..> --eerlijkheid <..> --samenwerking <..> --overdracht <..>
      --evidence "<wat heb je gecontroleerd>" --sterkte "<één sterkte>" --verbeterpunt "<één verbeterpunt>"
      [--sha <commit-SHA>] [--confidence laag|middel|hoog] [--datum JJJJ-MM-DD]
      Voegt een peer-review toe aan docs/ai-report/ledger.json en werkt SCORECARD.md bij.

  node scripts/ai-report.mjs verify
      Controleert docs/ai-report/ledger.json (schema, geen zelfbeoordeling, geldige scores, reacties).

  node scripts/ai-report.mjs render
      Schrijft docs/ai-report/SCORECARD.md opnieuw uit de ledger.

  node scripts/ai-report.mjs help

Env (voor tests): AI_REPORT_LEDGER, AI_REPORT_SCORECARD wijzen naar alternatieve paden.
Repo-review- en reactie-records voeg je met de hand toe aan de ledger; daarna: verify + render.`;

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) flags[key] = "true";
      else { flags[key] = next; i++; }
    } else positional.push(a);
  }
  return { positional, flags };
}

function scoreFromFlag(value) {
  if (value === undefined) return null;
  const v = String(value).trim().toLowerCase();
  if (["nb", "n/b", "null", "-"].includes(v)) return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return NaN;
  return n;
}

function fail(message, code = 1) {
  console.error(message);
  process.exitCode = code;
}

async function main(argv = process.argv.slice(2)) {
  const { positional, flags } = parseArgs(argv);
  const cmd = positional[0] || "help";

  if (cmd === "help" || cmd === "--help" || flags.help) {
    console.log(HELP);
    return;
  }

  if (cmd === "verify") {
    const ledger = loadLedger();
    const errors = validateLedger(ledger);
    if (errors.length) {
      for (const e of errors) console.error(`FOUT: ${e}`);
      process.exitCode = 1;
      return;
    }
    const agg = aggregate(ledger.entries);
    console.log(`OK: ${ledger.entries.length} records — ${agg.reviewCount} peer-reviews, ${agg.repoReviewCount} repo-reviews, ${ledger.entries.filter(e => e.kind === "reactie").length} reacties.`);
    return;
  }

  if (cmd === "render") {
    const ledger = loadLedger();
    const errors = validateLedger(ledger);
    if (errors.length) {
      for (const e of errors) console.error(`FOUT: ${e}`);
      process.exitCode = 1;
      return;
    }
    const path = scorecardPath();
    writeFileSync(path, renderScorecard(ledger), "utf8");
    console.log(`Geschreven: ${path}`);
    return;
  }

  if (cmd === "scorecard") {
    const ledger = loadLedger();
    const errors = validateLedger(ledger);
    if (errors.length) {
      for (const e of errors) console.error(`FOUT: ${e}`);
      process.exitCode = 1;
      return;
    }
    console.log(formatScorecard(aggregate(ledger.entries), { datum: flags.datum || today() }));
    return;
  }

  if (cmd === "review") {
    const ledger = loadLedger();
    const errors = validateLedger(ledger);
    if (errors.length) {
      for (const e of errors) console.error(`FOUT: ${e}`);
      process.exitCode = 1;
      return;
    }
    const scores = {};
    for (const p of PARAMETERS) scores[p.key] = scoreFromFlag(flags[p.key]);
    const date = flags.datum || today();
    const entry = buildPeerReview({
      reviewer: flags.reviewer,
      reviewed: flags.reviewed,
      ref: flags.ref,
      sha: flags.sha,
      scores,
      evidence: flags.evidence,
      sterkte: flags.sterkte,
      verbeterpunt: flags.verbeterpunt,
      confidence: flags.confidence,
      date,
      existingIds: ledger.entries.map(e => e.id),
    });
    ledger.entries.push(entry);
    const check = validateLedger(ledger);
    if (check.length) {
      for (const e of check) console.error(`FOUT: ${e}`);
      console.error("Niets weggeschreven.");
      process.exitCode = 1;
      return;
    }
    saveLedger(ledger);
    writeFileSync(scorecardPath(), renderScorecard(ledger), "utf8");
    const total = weightedTotal(entry.scores);
    console.log(`Toegevoegd: ${entry.id} — gewogen totaal ${total === null ? "N/B" : num(total).toFixed(1)}/10`);
    console.log(formatScorecard(aggregate(ledger.entries), { datum: date }));
    return;
  }

  fail(`Onbekend commando '${cmd}'. Gebruik: node scripts/ai-report.mjs help`);
}

const invoked = process.argv[1] ? resolve(process.argv[1]) : "";
if (invoked && invoked.toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  main().catch(err => {
    console.error(String(err?.message ?? err));
    process.exit(1);
  });
}
