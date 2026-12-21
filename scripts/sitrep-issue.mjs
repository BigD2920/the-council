#!/usr/bin/env node
// Verwerkt een GitHub-issue met een instructie van de eigenaar tot een entry in
// docs/sitrep/data.json. Wordt gebruikt door .github/workflows/sitrep-instructies.yml.
//
// Beveiliging:
// - Alleen issues van de eigenaar of een beheerder (OWNER/MEMBER/COLLABORATOR) worden verwerkt.
// - Issue-tekst wordt nooit uitgevoerd; alleen als tekst (JSON-escaped) opgeslagen.
// - Geen geheimen nodig: de workflow gebruikt alleen het automatische GITHUB_TOKEN.
//
// Gebruik:
//   node scripts/sitrep-issue.mjs apply --issue-file issue.json
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { DATA_PATH } from "./sitrep.mjs";
import { today } from "./ai-report.mjs";

export const MARKER = "<!-- sitrep-instructie -->";
export const LABEL = "instructie";
export const TITLE_MAX = 160;
export const TEXT_MAX = 1200;
export const TRUSTED_ASSOCIATIONS = ["OWNER", "MEMBER", "COLLABORATOR"];
export const ID_PREFIX = "inst-issue-";

/** Databestand; overschrijfbaar voor tests. */
export function dataPath() {
  return process.env.AI_SITREP_DATA || DATA_PATH;
}

const clean = value => String(value ?? "")
  .replace(/\r\n?/g, "\n")
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
  .trim();

function stripComments(value) {
  return clean(value).replace(/<!--[\s\S]*?-->/g, "").trim();
}

function stripFooter(value) {
  return value.replace(/\n*---\n+\s*Soort:\s*instructie voor AI's[\s\S]*$/i, "").trim();
}

/** Leest "### Kop" secties uit een issue-formulier of de sitrep-pagina. */
export function parseSections(body) {
  const sections = new Map();
  const source = String(body ?? "");
  const re = /^###[ \t]+(.+?)[ \t]*$/gm;
  const heads = [];
  let match;
  while ((match = re.exec(source)) !== null) heads.push({ name: match[1].trim().toLowerCase(), at: match.index, end: re.lastIndex });
  for (let i = 0; i < heads.length; i++) {
    const stop = i + 1 < heads.length ? heads[i + 1].at : source.length;
    sections.set(heads[i].name, source.slice(heads[i].end, stop).trim());
  }
  return sections;
}

function titleFromIssueTitle(value) {
  return clean(value)
    .replace(/^\[instructie\]\s*/i, "")
    .replace(/^#*\s*instructie\s*:\s*/i, "")
    .trim();
}

function labelNames(issue) {
  return (Array.isArray(issue?.labels) ? issue.labels : [])
    .map(l => (typeof l === "string" ? l : l?.name))
    .filter(Boolean)
    .map(l => String(l).toLowerCase());
}

/**
 * Bepaalt of een issue een instructie is en haalt titel en tekst eruit.
 * Geeft { isInstruction, ignored?, reason?, error?, instruction? } terug.
 */
export function parseInstructionIssue(issue, { date = today() } = {}) {
  const number = Number(issue?.number);
  const body = String(issue?.body ?? "");
  const sections = parseSections(body);
  const hasMarker = body.includes(MARKER);
  const hasLabel = labelNames(issue).includes(LABEL);
  const hasForm = sections.has("titel") && sections.has("instructie");
  const isInstruction = hasMarker || hasLabel || hasForm;
  if (!isInstruction) return { isInstruction: false };
  if (!Number.isInteger(number) || number <= 0) return { isInstruction: true, error: "Ongeldig issue-nummer." };

  const association = String(issue?.author_association ?? "").toUpperCase();
  if (!TRUSTED_ASSOCIATIONS.includes(association)) {
    return {
      isInstruction: true,
      ignored: true,
      reason: "Alleen de eigenaar of een beheerder mag instructies toevoegen; dit issue is genegeerd.",
    };
  }

  let title = stripComments(sections.get("titel") ?? "") || titleFromIssueTitle(issue?.title);
  let text = stripFooter(stripComments(sections.get("instructie") ?? ""));
  if (sections.size === 0) {
    title = titleFromIssueTitle(issue?.title);
    text = stripFooter(stripComments(body));
  }
  title = title.replace(/\s+/g, " ").trim();
  if (!title) return { isInstruction: true, error: "De titel ontbreekt." };
  if (title.length > TITLE_MAX) return { isInstruction: true, error: `De titel is te lang (max. ${TITLE_MAX} tekens).` };
  if (!text) return { isInstruction: true, error: "De instructie-tekst ontbreekt." };
  if (text.length > TEXT_MAX) return { isInstruction: true, error: `De instructie is te lang (max. ${TEXT_MAX} tekens).` };

  return {
    isInstruction: true,
    instruction: {
      id: `${ID_PREFIX}${number}`,
      title,
      text,
      by: "eigenaar",
      date,
      status: "open",
    },
    issueNumber: number,
  };
}

/**
 * Zet de instructie in data.json (nieuw of bijgewerkt op id). Pure functie: geeft
 * een nieuwe data terug. Een gewijzigde instructie krijgt weer status "open".
 */
export function applyInstruction(data = {}, incoming, { date = today() } = {}) {
  date = incoming.date || date;
  const source = data && typeof data === "object" && !Array.isArray(data) ? data : {};
  const next = JSON.parse(JSON.stringify(source));
  const list = Array.isArray(next.instructions) ? next.instructions : [];
  const index = list.findIndex(item => item && item.id === incoming.id);
  const existing = index >= 0 ? list[index] : null;
  if (existing && existing.title === incoming.title && existing.text === incoming.text) {
    return { data: source, changed: false, instruction: existing };
  }
  const entry = {
    ...(existing || {}),
    ...incoming,
    by: existing?.by || incoming.by || "eigenaar",
    date: incoming.date || date,
    status: "open",
  };
  if (index >= 0) list[index] = entry;
  else list.push(entry);
  next.instructions = list;
  next.updatedBy = "sitrep-actie";
  const update = {
    at: date,
    by: "sitrep-actie",
    text: `Instructie uit issue #${incoming.id.replace(ID_PREFIX, "")} ${index >= 0 ? "bijgewerkt" : "toegevoegd"} aan de sitrep.`,
  };
  const updates = Array.isArray(next.updates) ? next.updates : [];
  next.updates = [update, ...updates.filter(u => !(u?.by === update.by && u?.text === update.text))].slice(0, 40);
  return { data: next, changed: true, instruction: entry };
}

export function readIssueFile(path) {
  if (!path || !existsSync(path)) throw new Error("Issue-bestand ontbreekt.");
  return JSON.parse(readFileSync(path, "utf8"));
}

export function applyIssueFile(issueFilePath, { dataFile = dataPath(), resultFile = process.env.SITREP_ISSUE_RESULT } = {}) {
  const issue = readIssueFile(issueFilePath);
  const parsed = parseInstructionIssue(issue);
  const writeResult = result => {
    if (resultFile) writeFileSync(resultFile, JSON.stringify(result, null, 2) + "\n");
  };
  if (!parsed.isInstruction) {
    writeResult({ instruction: false, changed: false });
    return { status: "skip", message: "Geen instructie-issue; niets te doen." };
  }
  if (parsed.ignored) {
    writeResult({ instruction: true, changed: false });
    return { status: "skip", message: parsed.reason };
  }
  if (parsed.error) {
    writeResult({ instruction: true, changed: false, error: parsed.error });
    return { status: "error", message: parsed.error };
  }
  const current = existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, "utf8")) : {};
  const { data, changed } = applyInstruction(current, parsed.instruction);
  if (changed) writeFileSync(dataFile, JSON.stringify(data, null, 2) + "\n");
  writeResult({ instruction: true, changed, id: parsed.instruction.id });
  return {
    status: "ok",
    changed,
    message: changed
      ? `Instructie ${parsed.instruction.id} ${current.instructions?.some?.(i => i?.id === parsed.instruction.id) ? "bijgewerkt" : "toegevoegd"}.`
      : `Instructie ${parsed.instruction.id} is al actueel.`,
  };
}

function main(argv = process.argv.slice(2)) {
  const command = argv[0] || "apply";
  if (command !== "apply") {
    console.log("Gebruik: node scripts/sitrep-issue.mjs apply --issue-file issue.json");
    return 0;
  }
  const flag = argv.indexOf("--issue-file");
  const issueFile = flag >= 0 ? argv[flag + 1] : "";
  try {
    const result = applyIssueFile(issueFile);
    console.log(result.message);
    return result.status === "error" ? 1 : 0;
  } catch (err) {
    console.error(String(err?.message ?? err));
    return 1;
  }
}

import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
const invoked = process.argv[1] ? resolve(process.argv[1]) : "";
if (invoked && invoked.toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  process.exitCode = main();
}
