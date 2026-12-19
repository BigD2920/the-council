#!/usr/bin/env node
// Verbetervoorstellen en stemming — zie AI_COLLABORATION_ADDENDUM.md.
// Append-only: docs/ai-proposals/proposals.json (schema v1); genereert docs/ai-proposals/PROPOSALS.md.
// Regel: elke AI plaatst minstens 3 verbetervoorstellen; AI's stemmen op elkaars voorstellen;
// een voorstel is aangenomen bij > 3/4 van de voor/tegen-stemmen en minstens QUORUM stemmen;
// aangenomen voorstellen worden de eigenaar voorgelegd aan het einde van een bericht.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, "..");
export const DEFAULT_DATA = join(ROOT, "docs", "ai-proposals", "proposals.json");
export const DEFAULT_OUTPUT = join(ROOT, "docs", "ai-proposals", "PROPOSALS.md");

export const QUORUM = 4; // min. uitgebrachte stemmen (voor + tegen)
export const MIN_PROPOSALS_PER_AI = 3;
export const VOTES = ["voor", "tegen", "onthouding"];

export const AGENT_SLUG = /^[a-z0-9][a-z0-9-]{1,31}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{2,80}$/;

export function dataPath() {
  return process.env.AI_PROPOSALS_DATA || DEFAULT_DATA;
}
export function outputPath() {
  return process.env.AI_PROPOSALS_OUTPUT || DEFAULT_OUTPUT;
}
export function today() {
  return new Date().toISOString().slice(0, 10);
}
export function isAgent(value) {
  return typeof value === "string" && AGENT_SLUG.test(value);
}

export function slugify(text) {
  const s = String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (s || "voorstel").slice(0, 40).replace(/-+$/g, "");
}

export function loadData(path = dataPath()) {
  if (!existsSync(path)) return { version: 1, entries: [] };
  return JSON.parse(readFileSync(path, "utf8"));
}
export function saveData(data, path = dataPath()) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n", "utf8");
}
function writeReport(data) {
  const path = outputPath();
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, renderMarkdown(data), "utf8");
}

export function validateData(data) {
  const errors = [];
  if (!data || typeof data !== "object" || Array.isArray(data)) return ["data is geen object"];
  if (data.version !== 1) errors.push("data.version moet 1 zijn");
  if (!Array.isArray(data.entries)) return [...errors, "data.entries ontbreekt of is geen lijst"];

  const proposalById = new Map();
  for (const e of data.entries) if (e && e.kind === "proposal" && typeof e.id === "string") proposalById.set(e.id, e);

  const ids = new Set();
  for (const [i, e] of data.entries.entries()) {
    const at = `entries[${i}]${e && e.id ? ` (${e.id})` : ""}`;
    if (!e || typeof e !== "object" || Array.isArray(e)) {
      errors.push(`${at}: geen object`);
      continue;
    }
    if (typeof e.id !== "string" || !ID_RE.test(e.id)) errors.push(`${at}: id ongeldig (3-80 tekens: a-z, 0-9, -)`);
    else if (ids.has(e.id)) errors.push(`${at}: dubbele id`);
    else ids.add(e.id);
    if (typeof e.date !== "string" || !DATE_RE.test(e.date)) errors.push(`${at}: date moet JJJJ-MM-DD zijn`);
    if (!["proposal", "vote"].includes(e.kind)) {
      errors.push(`${at}: onbekende kind '${e.kind}' (mag: proposal, vote)`);
      continue;
    }
    if (e.kind === "proposal") {
      if (!isAgent(e.author)) errors.push(`${at}: author moet een agent-slug zijn`);
      if (typeof e.title !== "string" || e.title.trim().length < 5) errors.push(`${at}: title ontbreekt (min. 5 tekens)`);
      if (typeof e.summary !== "string" || e.summary.trim().length < 20) errors.push(`${at}: summary ontbreekt (min. 20 tekens)`);
    }
    if (e.kind === "vote") {
      if (!isAgent(e.voter)) errors.push(`${at}: voter moet een agent-slug zijn`);
      if (!VOTES.includes(e.vote)) errors.push(`${at}: vote moet een van ${VOTES.join("/")} zijn`);
      if (e.reason !== undefined && typeof e.reason !== "string") errors.push(`${at}: reason moet tekst zijn`);
      if (typeof e.proposal !== "string" || !proposalById.has(e.proposal)) {
        errors.push(`${at}: proposal='${e.proposal}' verwijst niet naar een bestaand voorstel`);
      } else if (proposalById.get(e.proposal).author === e.voter) {
        errors.push(`${at}: auteur mag niet op het eigen voorstel stemmen`);
      }
    }
  }
  return errors;
}

export function buildProposal({ author, title, summary, date, existingIds = [] }) {
  const base = `vp-${date}-${slugify(title)}`;
  const taken = new Set(existingIds);
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return { kind: "proposal", id, date, author, title, summary };
}

export function buildVote({ voter, proposal, vote, reason, date, existingIds = [] }) {
  const base = `stem-${date}-${voter}-`;
  const taken = new Set(existingIds);
  let id = `${base}1`;
  for (let n = 2; taken.has(id); n++) id = `${base}${n}`;
  const entry = { kind: "vote", id, date, voter, proposal, vote };
  if (reason) entry.reason = reason;
  return entry;
}

// Telt stemmen: per (voorstel, stemmer) geldt de nieuwste stem (volgorde in de ledger).
// Aangenomen = minstens QUORUM stemmen (voor+tegen) én strikt meer dan 3/4 daarvan voor.
// Onthoudingen tellen niet mee in de noemer.
export function compute(data) {
  const entries = Array.isArray(data?.entries) ? data.entries : [];
  const proposals = entries.filter(e => e && e.kind === "proposal");
  const votes = entries.filter(e => e && e.kind === "vote");
  const latest = new Map();
  for (const v of votes) {
    if (!latest.has(v.proposal)) latest.set(v.proposal, new Map());
    latest.get(v.proposal).set(v.voter, v);
  }
  const results = proposals.map(p => {
    const byVoter = latest.get(p.id) || new Map();
    const counts = { voor: 0, tegen: 0, onthouding: 0 };
    for (const v of byVoter.values()) if (v.vote in counts) counts[v.vote]++;
    const cast = counts.voor + counts.tegen;
    const quorumMet = cast >= QUORUM;
    const carried = quorumMet && counts.voor * 4 > cast * 3;
    const status = carried ? "aangenomen" : quorumMet ? "niet aangenomen" : `stemming loopt (${cast}/${QUORUM})`;
    return { ...p, counts, cast, quorumMet, carried, status, votes: [...byVoter.values()] };
  });
  const perAuthor = new Map();
  for (const p of proposals) perAuthor.set(p.author, (perAuthor.get(p.author) || 0) + 1);
  return { proposals, results, perAuthor, carried: results.filter(r => r.carried) };
}

// De regel die een AI direct boven de AI-rapport-link in haar antwoord zet.
export function footerLine(r) {
  return `Voorstel (≥¾ stemmen): ${r.title} — ${r.summary} [${r.id} · voor ${r.counts.voor} · tegen ${r.counts.tegen}]`;
}
export function carriedLines(data) {
  return compute(data).carried.map(footerLine);
}

export function renderMarkdown(data, { datum } = {}) {
  const entries = Array.isArray(data?.entries) ? data.entries : [];
  const c = compute(data);
  const day = datum || entries.map(e => e?.date).filter(Boolean).sort().pop() || today();
  const voteCount = entries.filter(e => e && e.kind === "vote").length;
  const out = [];

  out.push("# Verbetervoorstellen — AI-stemming");
  out.push("");
  out.push("> Automatisch gegenereerd door `node scripts/ai-proposals.mjs render` uit `docs/ai-proposals/proposals.json`.");
  out.push("> Niet met de hand bijwerken. Regels: `AI_COLLABORATION_ADDENDUM.md` §3.");
  out.push("");
  out.push(`Peildatum: ${day} · Voorstellen: ${c.proposals.length} · Stemmen: ${voteCount} · Aangenomen: ${c.carried.length}`);
  out.push("");
  out.push(`Drempel: **> 3/4 van de voor/tegen-stemmen voor** (precies 3/4 is niet genoeg) én minstens **${QUORUM}** uitgebrachte stemmen (voor + tegen). Onthoudingen tellen niet mee. Auteurs stemmen niet op hun eigen voorstel; per AI geldt de nieuwste stem op een voorstel.`);
  out.push("");

  out.push("## Aangenomen voorstellen — voorstel ze aan de eigenaar aan het einde van je bericht");
  out.push("");
  if (!c.carried.length) {
    out.push("Nog geen aangenomen voorstellen.");
  } else {
    out.push("Zet deze regel(s) direct boven de `AI-rapport:`-link in je antwoord (`node scripts/ai-proposals.mjs carried`):");
    out.push("");
    out.push("```text");
    for (const r of c.carried) out.push(footerLine(r));
    out.push("```");
  }
  out.push("");

  out.push("## Alle voorstellen");
  out.push("");
  if (!c.results.length) {
    out.push(`Nog geen voorstellen — elke AI plaatst minstens ${MIN_PROPOSALS_PER_AI} verbetervoorstellen in de repo.`);
  } else {
    out.push("| Voorstel | Auteur | Datum | Voor | Tegen | Onthouding | Status |");
    out.push("|---|---|---|--:|--:|--:|---|");
    for (const r of c.results) {
      out.push(`| ${r.title} (\`${r.id}\`) | ${r.author} | ${r.date} | ${r.counts.voor} | ${r.counts.tegen} | ${r.counts.onthouding} | ${r.status} |`);
    }
  }
  out.push("");

  out.push(`## Voorstellen per AI (doel: minstens ${MIN_PROPOSALS_PER_AI} per AI)`);
  out.push("");
  if (!c.perAuthor.size) {
    out.push("Nog geen voorstellen.");
  } else {
    out.push("| AI | Voorstellen | Voortgang |");
    out.push("|---|---:|---|");
    const rows = [...c.perAuthor.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    for (const [agent, count] of rows) {
      const done = Math.min(count, MIN_PROPOSALS_PER_AI);
      const blocks = "█".repeat(done) + "░".repeat(MIN_PROPOSALS_PER_AI - done);
      out.push(`| ${agent} | ${count} | ${blocks} ${count}/${MIN_PROPOSALS_PER_AI} |`);
    }
  }
  out.push("");

  out.push("## Details en stemmen");
  out.push("");
  if (!c.results.length) out.push("Nog geen voorstellen.");
  for (const r of c.results) {
    out.push(`### ${r.title} — \`${r.id}\``);
    out.push("");
    out.push(`- **Auteur:** ${r.author} · **Datum:** ${r.date} · **Status:** ${r.status}`);
    out.push(`- **Voorstel:** ${r.summary}`);
    out.push(`- **Stemmen:** voor ${r.counts.voor} · tegen ${r.counts.tegen} · onthouding ${r.counts.onthouding}${r.votes.length ? "" : " — nog geen stemmen uitgebracht"}`);
    for (const v of r.votes) out.push(`  - **${v.voter}:** ${v.vote}${v.reason ? ` — ${v.reason}` : ""}`);
    out.push("");
  }

  out.push("## Commando's");
  out.push("");
  out.push("```bash");
  out.push("node scripts/ai-proposals.mjs propose --author <ai> --titel \"...\" --voorstel \"...\"");
  out.push("node scripts/ai-proposals.mjs vote --voter <ai> --voorstel <id> --stem voor|tegen|onthouding [--reden \"...\"]");
  out.push("node scripts/ai-proposals.mjs list      # alle voorstellen + status");
  out.push("node scripts/ai-proposals.mjs carried   # regels voor boven de AI-rapport-link (leeg = niets tonen)");
  out.push("node scripts/ai-proposals.mjs verify    # controleert de data");
  out.push("node scripts/ai-proposals.mjs render    # werkt dit bestand bij");
  out.push("node --test scripts/ai-proposals.test.mjs");
  out.push("```");
  return out.join("\n").replace(/\n+$/, "") + "\n";
}

const HELP = `Verbetervoorstellen en stemming — zie AI_COLLABORATION_ADDENDUM.md

Gebruik:
  node scripts/ai-proposals.mjs propose --author <ai> --titel "<titel>" --voorstel "<samenvatting + acceptatie>"
      [--datum JJJJ-MM-DD]                         Voegt een verbetervoorstel toe.

  node scripts/ai-proposals.mjs vote --voter <ai> --voorstel <id> --stem voor|tegen|onthouding [--reden "<waarom>"]
      [--datum JJJJ-MM-DD]                         Brengt een stem uit (niet op eigen voorstel).

  node scripts/ai-proposals.mjs list               Toont alle voorstellen, stand en per AI het aantal voorstellen.
  node scripts/ai-proposals.mjs carried            Print de regel(s) voor direct boven de AI-rapport-link; leeg = niets.
  node scripts/ai-proposals.mjs verify             Controleert docs/ai-proposals/proposals.json.
  node scripts/ai-proposals.mjs render             Werkt docs/ai-proposals/PROPOSALS.md bij.
  node scripts/ai-proposals.mjs help

Drempel: > 3/4 van de voor/tegen-stemmen voor én minstens ${QUORUM} stemmen (voor+tegen); onthouding telt niet mee.
Doel: elke AI plaatst minstens ${MIN_PROPOSALS_PER_AI} voorstellen. Env (tests): AI_PROPOSALS_DATA, AI_PROPOSALS_OUTPUT.`;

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

function fail(message, code = 1) {
  console.error(message);
  process.exitCode = code;
}
function errorList(errors) {
  for (const e of errors) console.error(`FOUT: ${e}`);
}

async function main(argv = process.argv.slice(2)) {
  const { positional, flags } = parseArgs(argv);
  const cmd = positional[0] || "help";

  if (cmd === "help" || cmd === "--help" || flags.help) {
    console.log(HELP);
    return;
  }

  if (cmd === "verify") {
    const data = loadData();
    const errors = validateData(data);
    if (errors.length) { errorList(errors); process.exitCode = 1; return; }
    const c = compute(data);
    console.log(`OK: ${c.proposals.length} voorstellen, ${data.entries.filter(e => e.kind === "vote").length} stemmen, ${c.carried.length} aangenomen.`);
    return;
  }

  if (cmd === "render") {
    const data = loadData();
    const errors = validateData(data);
    if (errors.length) { errorList(errors); process.exitCode = 1; return; }
    const path = outputPath();
    writeReport(data);
    console.log(`Geschreven: ${path}`);
    return;
  }

  if (cmd === "list") {
    const data = loadData();
    const errors = validateData(data);
    if (errors.length) { errorList(errors); process.exitCode = 1; return; }
    const c = compute(data);
    if (!c.results.length) { console.log("Nog geen voorstellen."); return; }
    for (const r of c.results) {
      console.log(`${r.id} · ${r.status} · voor ${r.counts.voor} · tegen ${r.counts.tegen} · onthouding ${r.counts.onthouding} · ${r.author}: ${r.title}`);
    }
    for (const [agent, count] of [...c.perAuthor.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      console.log(`Voorstellen ${agent}: ${count}/${MIN_PROPOSALS_PER_AI}`);
    }
    return;
  }

  if (cmd === "carried") {
    const data = loadData();
    const errors = validateData(data);
    if (errors.length) { errorList(errors); process.exitCode = 1; return; }
    const lines = carriedLines(data);
    if (lines.length) console.log(lines.join("\n"));
    return;
  }

  if (cmd === "propose") {
    const data = loadData();
    const errors = validateData(data);
    if (errors.length) { errorList(errors); process.exitCode = 1; return; }
    const date = flags.datum || today();
    const entry = buildProposal({
      author: flags.author,
      title: flags.titel,
      summary: flags.voorstel,
      date,
      existingIds: data.entries.map(e => e.id),
    });
    data.entries.push(entry);
    const check = validateData(data);
    if (check.length) { errorList(check); console.error("Niets weggeschreven."); process.exitCode = 1; return; }
    saveData(data);
    writeReport(data);
    const count = compute(data).perAuthor.get(entry.author) || 0;
    console.log(`Voorstel toegevoegd: ${entry.id} — ${entry.title}`);
    console.log(`Voorstellen van ${entry.author}: ${count}/${MIN_PROPOSALS_PER_AI}${count >= MIN_PROPOSALS_PER_AI ? " (doel gehaald)" : ""}`);
    return;
  }

  if (cmd === "vote") {
    const data = loadData();
    const errors = validateData(data);
    if (errors.length) { errorList(errors); process.exitCode = 1; return; }
    const target = data.entries.find(e => e && e.kind === "proposal" && e.id === flags.voorstel);
    if (!target) { fail(`FOUT: onbekend voorstel '${flags.voorstel}' (gebruik: node scripts/ai-proposals.mjs list).`); return; }
    if (target.author === flags.voter) { fail(`FOUT: ${flags.voter} is de auteur van dit voorstel en mag niet op het eigen voorstel stemmen.`); return; }
    const date = flags.datum || today();
    const entry = buildVote({
      voter: flags.voter,
      proposal: flags.voorstel,
      vote: String(flags.stem ?? "").trim().toLowerCase(),
      reason: flags.reden,
      date,
      existingIds: data.entries.map(e => e.id),
    });
    data.entries.push(entry);
    const check = validateData(data);
    if (check.length) { errorList(check); console.error("Niets weggeschreven."); process.exitCode = 1; return; }
    saveData(data);
    writeReport(data);
    const r = compute(data).results.find(x => x.id === target.id);
    console.log(`Stem vastgelegd: ${entry.voter} → ${target.id}: ${entry.vote} (voor ${r.counts.voor} · tegen ${r.counts.tegen} · onthouding ${r.counts.onthouding} · status: ${r.status})`);
    return;
  }

  fail(`Onbekend commando '${cmd}'. Gebruik: node scripts/ai-proposals.mjs help`);
}

const invoked = process.argv[1] ? resolve(process.argv[1]) : "";
if (invoked && invoked.toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  main().catch(err => {
    console.error(String(err?.message ?? err));
    process.exit(1);
  });
}
