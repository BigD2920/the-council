#!/usr/bin/env node
// Genereert de claimtabel in AGENTS.md uit docs/claim-areas.json (één bron van waarheid).
// Gebruik: node scripts/claim-areas.mjs            -> print de tabel
//          node scripts/claim-areas.mjs --check    -> controleert of AGENTS.md nog in lijn is
//          node scripts/claim-areas.mjs --write    -> werkt de tabel in AGENTS.md bij
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const AREAS_PATH = resolve(here, "..", "docs", "claim-areas.json");
export const AGENTS_PATH = resolve(here, "..", "AGENTS.md");
export const TABLE_HEADER = "| Gebied (`claim:`) | Bestanden |";

/** Valideert de inhoud van docs/claim-areas.json en geeft het object terug. */
export function parseClaimAreas(text) {
  const data = JSON.parse(text);
  if (!Array.isArray(data.gebieden) || !data.gebieden.length) {
    throw new Error("claim-areas.json: 'gebieden' ontbreekt of is leeg");
  }
  const ids = new Set();
  for (const [i, gebied] of data.gebieden.entries()) {
    const waar = `gebieden[${i}]`;
    if (typeof gebied?.id !== "string" || !/^[a-z][a-z-]*$/.test(gebied.id)) {
      throw new Error(`${waar}: ongeldige id ${JSON.stringify(gebied?.id)}`);
    }
    if (ids.has(gebied.id)) throw new Error(`${waar}: dubbele id '${gebied.id}'`);
    ids.add(gebied.id);
    if (typeof gebied.patroon !== "string" || !gebied.patroon.startsWith("^") || !gebied.patroon.endsWith("$")) {
      throw new Error(`${waar} (${gebied.id}): patroon moet met ^ beginnen en met $ eindigen`);
    }
    try {
      new RegExp(gebied.patroon);
    } catch (error) {
      throw new Error(`${waar} (${gebied.id}): ongeldig patroon: ${error.message}`);
    }
    if (typeof gebied.bestanden !== "string" || !gebied.bestanden.trim()) {
      throw new Error(`${waar} (${gebied.id}): 'bestanden' ontbreekt`);
    }
  }
  return data;
}

export function loadClaimAreas(path = AREAS_PATH) {
  return parseClaimAreas(readFileSync(path, "utf8"));
}

/** De regels van de claimtabel zoals ze in AGENTS.md horen te staan. */
export function claimTableLines(data) {
  const lines = [TABLE_HEADER, "|---|---|"];
  for (const gebied of data.gebieden) {
    const label = gebied.gedeeld ? `\`${gebied.id}\` (gedeeld)` : `\`${gebied.id}\``;
    lines.push(`| ${label} | ${gebied.bestanden} |`);
  }
  return lines;
}

/** Haalt de claimtabel uit AGENTS.md (van kopregel tot de eerste regel die geen tabelrij is). */
export function extractClaimTable(markdown) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex(l => l.trim() === TABLE_HEADER);
  if (start < 0) return null;
  const table = [];
  for (let i = start; i < lines.length && lines[i].trim().startsWith("|"); i++) table.push(lines[i].trim());
  return table;
}

/** Vergelijkt de tabel in AGENTS.md met wat uit docs/claim-areas.json volgt. */
export function checkAgentsTable(markdown, data) {
  const verwacht = claimTableLines(data);
  const gevonden = extractClaimTable(markdown);
  const problemen = [];
  if (!gevonden) {
    return { ok: false, verwacht, gevonden: null, problemen: [`tabel niet gevonden; kopregel ontbreekt: ${TABLE_HEADER}`] };
  }
  if (gevonden.length !== verwacht.length) {
    problemen.push(`tabel heeft ${gevonden.length} regels, verwacht ${verwacht.length}`);
  }
  const max = Math.max(gevonden.length, verwacht.length);
  for (let i = 0; i < max; i++) {
    if (gevonden[i] !== verwacht[i]) {
      problemen.push(`regel ${i + 1} wijkt af:\n  verwacht: ${verwacht[i] ?? "(geen)"}\n  gevonden: ${gevonden[i] ?? "(geen)"}`);
    }
  }
  return { ok: problemen.length === 0, verwacht, gevonden, problemen };
}

/** Vervangt de claimtabel in AGENTS.md door de gegenereerde tabel; de regeleinden blijven gelijk. */
export function writeAgentsTable(markdown, data) {
  const eol = markdown.includes("\r\n") ? "\r\n" : "\n";
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex(l => l.trim() === TABLE_HEADER);
  if (start < 0) throw new Error(`tabel niet gevonden; kopregel ontbreekt: ${TABLE_HEADER}`);
  let end = start;
  while (end < lines.length && lines[end].trim().startsWith("|")) end++;
  return [...lines.slice(0, start), ...claimTableLines(data), ...lines.slice(end)].join(eol);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = new Set(process.argv.slice(2));
  const data = loadClaimAreas();
  if (args.has("--write")) {
    const oud = readFileSync(AGENTS_PATH, "utf8");
    writeFileSync(AGENTS_PATH, writeAgentsTable(oud, data), "utf8");
    console.log("AGENTS.md: claimtabel bijgewerkt uit docs/claim-areas.json");
  } else if (args.has("--check")) {
    const res = checkAgentsTable(readFileSync(AGENTS_PATH, "utf8"), data);
    if (!res.ok) {
      for (const probleem of res.problemen) console.error(probleem);
      process.exit(1);
    }
    console.log(`Claimtabel in AGENTS.md is in lijn met docs/claim-areas.json (${data.gebieden.length} gebieden).`);
  } else {
    console.log(claimTableLines(data).join("\n"));
  }
}
