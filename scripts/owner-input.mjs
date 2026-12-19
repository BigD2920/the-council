#!/usr/bin/env node
// Eigenaar-invoerarchief — zie AI_COLLABORATION_ADDENDUM.md §1.
// Publiek (deze repo): docs/owner-input/input.json (schema v2) bevat ALLEEN expliciet
// goedgekeurde, geschoonde samenvattingen van eigenaarinvoer; docs/owner-input/OWNER_INPUT.md
// is gegenereerd. Geen ruwe transcripten en geen uploads in de publieke repo.
// Ruwe invoer en uploads horen lokaal/privé: `archiveer` schrijft ze naar een privémap
// buiten de repo (standaard ~/.the-council/owner-input) en raakt de repo niet aan.
// Nooit geheimen (tokens, wachtwoorden, sleutels) archiveren, ook niet privé: rodeer ze eerst.
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, statSync, readdirSync, unlinkSync } from "node:fs";
import { dirname, join, resolve, basename, extname, sep } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, "..");
export const DEFAULT_DATA = join(ROOT, "docs", "owner-input", "input.json");
export const DEFAULT_OUTPUT = join(ROOT, "docs", "owner-input", "OWNER_INPUT.md");
export const DEFAULT_PRIVE_DIR = join(homedir(), ".the-council", "owner-input");
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const ID_RE = /^in-\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]{1,50}$/;
const FILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/;
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"]);
// Conservatieve patronen voor veelvoorkomende geheimen en persoonsgegevens.
// Nooit volledig, blijft mensenwerk; de hard rule in AGENTS.md blijft leidend.
const STRONG_SECRET_PATTERNS = [
  ["GitHub-token", /gh[pousr]_[A-Za-z0-9]{20,}/],
  ["GitHub-token", /github_pat_[A-Za-z0-9_]{20,}/],
  ["API-sleutel", /sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}/],
  ["AWS-sleutel", /AKIA[0-9A-Z]{16}/],
  ["priv\u00e9sleutel", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["JWT", /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/],
];
const PERSONAL_PATTERNS = [
  ["e-mailadres", /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/],
  ["mogelijk wachtwoord", /\b(?:password|passwd|wachtwoord|secret|api[_-]?key|token)\b\s*(?:is|:|=)?\s*["']?[^\s"']{6,}/i],
];
const TEXT_EXT = new Set([".txt", ".md", ".markdown", ".json", ".csv", ".tsv", ".log", ".yml", ".yaml", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".html", ".htm", ".xml", ".svg", ".ini", ".toml", ".sh", ".ps1", ".py", ".rs", ".css", ".env"]);
// Alleen deze velden mogen in een publiek record; ruwe tekst of uploads horen er niet in.
const PUBLIC_FIELDS = new Set(["id", "date", "bron", "samenvatting", "goedgekeurd"]);

function isProbablyText(buf) {
  const n = Math.min(buf.length, 4096);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return false;
  return true;
}

// Geeft een label terug zodra tekst een geheim of persoonsgegeven bevat; anders null.
export function findSensitive(text, { personal = true } = {}) {
  const value = String(text ?? "");
  for (const [label, re] of STRONG_SECRET_PATTERNS) if (re.test(value)) return label;
  if (personal) for (const [label, re] of PERSONAL_PATTERNS) if (re.test(value)) return label;
  return null;
}

// Leest een bijlage vóór het kopiëren. Tekstbestanden worden volledig gescand;
// binaire bestanden alleen op sterke tokenpatronen (e-mail/wachtwoord zouden ruis geven).
export function scanAttachment(path) {
  const buf = readFileSync(path);
  const personal = TEXT_EXT.has(extname(path).toLowerCase()) || isProbablyText(buf);
  return findSensitive(buf.toString("latin1"), { personal });
}

export function dataPath() {
  return process.env.AI_OWNER_INPUT_DATA || DEFAULT_DATA;
}
export function outputPath() {
  return process.env.AI_OWNER_INPUT_OUTPUT || DEFAULT_OUTPUT;
}
export function priveDir() {
  return resolve(process.env.AI_OWNER_INPUT_PRIVE_DIR || DEFAULT_PRIVE_DIR);
}
export function priveDataPath(dir = priveDir()) {
  return join(dir, "input.json");
}
export function priveOutputPath(dir = priveDir()) {
  return join(dir, "PRIVE_ARCHIEF.md");
}
export function priveAttachmentsDir(dir = priveDir()) {
  return join(dir, "bijlagen");
}
export function isInsideRepo(dir) {
  const target = resolve(dir).toLowerCase();
  const root = ROOT.toLowerCase();
  return target === root || target.startsWith(root + sep);
}
export function today() {
  return new Date().toISOString().slice(0, 10);
}

export function slugify(text) {
  const s = String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (s || "invoer").slice(0, 40).replace(/-+$/g, "") || "invoer";
}

// --- Publiek archief (docs/owner-input): alleen goedgekeurde, geschoonde samenvattingen ---

export function loadData(path = dataPath()) {
  if (!existsSync(path)) return { version: 2, entries: [] };
  return JSON.parse(readFileSync(path, "utf8"));
}
export function saveData(data, path = dataPath()) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n", "utf8");
}

export function validateData(data) {
  const errors = [];
  if (!data || typeof data !== "object" || Array.isArray(data)) return ["data is geen object"];
  if (data.version !== 2) errors.push("data.version moet 2 zijn");
  if (!Array.isArray(data.entries)) return [...errors, "data.entries ontbreekt of is geen lijst"];

  const ids = new Set();
  for (const [i, e] of data.entries.entries()) {
    const at = `entries[${i}]${e && e.id ? ` (${e.id})` : ""}`;
    if (!e || typeof e !== "object" || Array.isArray(e)) {
      errors.push(`${at}: geen object`);
      continue;
    }
    for (const k of Object.keys(e)) {
      if (PUBLIC_FIELDS.has(k)) continue;
      if (k === "tekst" || k === "bijlagen") {
        errors.push(`${at}: publiek archief bevat geen ruwe tekst of bijlagen (${k}); ruwe invoer en uploads blijven privé/lokaal`);
      } else {
        errors.push(`${at}: onbekend veld '${k}' in het publieke archief`);
      }
    }
    if (typeof e.id !== "string" || !ID_RE.test(e.id)) errors.push(`${at}: id ongeldig (verwacht in-JJJJ-MM-DD-slug)`);
    else if (ids.has(e.id)) errors.push(`${at}: dubbele id`);
    else ids.add(e.id);
    if (typeof e.date !== "string" || !DATE_RE.test(e.date)) errors.push(`${at}: date moet JJJJ-MM-DD zijn`);
    if (typeof e.bron !== "string" || !e.bron.trim()) errors.push(`${at}: bron ontbreekt`);
    else {
      const hit = findSensitive(e.bron);
      if (hit) errors.push(`${at}: bron bevat mogelijk een geheim of persoonsgegeven (${hit}); rodeer het en probeer opnieuw`);
    }
    if (e.goedgekeurd !== true) {
      errors.push(`${at}: goedgekeurd moet true zijn; alleen expliciet goedgekeurde, geschoonde samenvattingen horen in de publieke repo`);
    }
    if (typeof e.samenvatting !== "string" || e.samenvatting.trim().length < 2) {
      errors.push(`${at}: samenvatting ontbreekt`);
    } else {
      const hit = findSensitive(e.samenvatting);
      if (hit) errors.push(`${at}: samenvatting bevat mogelijk een geheim of persoonsgegeven (${hit}); rodeer het en probeer opnieuw`);
    }
  }
  return errors;
}

export function buildEntry({ bron, samenvatting, titel, date, existingIds = [] }) {
  const base = `in-${date}-${slugify(titel || samenvatting)}`;
  const taken = new Set(existingIds);
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return { id, date, bron, samenvatting, goedgekeurd: true };
}

// --- Privé/lokaal archief (buiten de repo): ruwe invoer en uploads ter referentie ---

export function loadPrivateData(dir = priveDir()) {
  const path = priveDataPath(dir);
  if (!existsSync(path)) return { version: 1, entries: [] };
  return JSON.parse(readFileSync(path, "utf8"));
}
export function savePrivateData(data, dir = priveDir()) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(priveDataPath(dir), JSON.stringify(data, null, 2) + "\n", "utf8");
}

export function validatePrivateData(data, { attachments } = {}) {
  const errors = [];
  if (!data || typeof data !== "object" || Array.isArray(data)) return ["data is geen object"];
  if (data.version !== 1) errors.push("data.version moet 1 zijn");
  if (!Array.isArray(data.entries)) return [...errors, "data.entries ontbreekt of is geen lijst"];
  const ids = new Set();
  for (const [i, e] of data.entries.entries()) {
    const at = `entries[${i}]${e && e.id ? ` (${e.id})` : ""}`;
    if (!e || typeof e !== "object" || Array.isArray(e)) {
      errors.push(`${at}: geen object`);
      continue;
    }
    if (typeof e.id !== "string" || !ID_RE.test(e.id)) errors.push(`${at}: id ongeldig (verwacht in-JJJJ-MM-DD-slug)`);
    else if (ids.has(e.id)) errors.push(`${at}: dubbele id`);
    else ids.add(e.id);
    if (typeof e.date !== "string" || !DATE_RE.test(e.date)) errors.push(`${at}: date moet JJJJ-MM-DD zijn`);
    if (typeof e.bron !== "string" || !e.bron.trim()) errors.push(`${at}: bron ontbreekt`);
    else {
      const hit = findSensitive(e.bron);
      if (hit) errors.push(`${at}: bron bevat mogelijk een geheim of persoonsgegeven (${hit}); rodeer het en probeer opnieuw`);
    }
    if (typeof e.tekst !== "string" || e.tekst.trim().length < 2) errors.push(`${at}: tekst ontbreekt`);
    else {
      const hit = findSensitive(e.tekst);
      if (hit) errors.push(`${at}: tekst bevat mogelijk een geheim of persoonsgegeven (${hit}); rodeer het en probeer opnieuw`);
    }
    if (!Array.isArray(e.bijlagen)) {
      errors.push(`${at}: bijlagen moet een lijst zijn`);
      continue;
    }
    const seen = new Set();
    for (const name of e.bijlagen) {
      if (typeof name !== "string" || !FILE_RE.test(name) || name === "." || name === "..") {
        errors.push(`${at}: ongeldige bijlagennaam '${name}'`);
        continue;
      }
      if (seen.has(name)) errors.push(`${at}: dubbele bijlage '${name}'`);
      seen.add(name);
      if (attachments !== undefined && !attachments.includes(name)) {
        errors.push(`${at}: bijlage '${name}' ontbreekt in de bijlagenmap`);
      }
    }
  }
  return errors;
}

export function buildPrivateEntry({ bron, titel, tekst, bijlagen = [], date, existingIds = [] }) {
  const base = `in-${date}-${slugify(titel || tekst)}`;
  const taken = new Set(existingIds);
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return { id, date, bron, tekst, bijlagen };
}

// Kopieert een bijlage naar de meegegeven (privé) bijlagenmap; weigert te grote of ontbrekende bestanden.
// Bestaat er al een identiek bestand, dan wordt die hergebruikt; anders komt er -2, -3, ... bij.
export function importAttachment(sourcePath, dir) {
  if (!existsSync(sourcePath)) throw new Error(`bijlage niet gevonden: ${sourcePath}`);
  const size = statSync(sourcePath).size;
  if (size > MAX_ATTACHMENT_BYTES) throw new Error(`bijlage te groot (${size} bytes; max ${MAX_ATTACHMENT_BYTES})`);
  mkdirSync(dir, { recursive: true });
  const cleaned = basename(sourcePath).replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[-._]+/, "");
  const rawName = cleaned || "bijlage";
  const ext = extname(rawName);
  const stem = rawName.slice(0, rawName.length - ext.length) || "bijlage";
  let name = rawName;
  for (let n = 2; existsSync(join(dir, name)); n++) {
    if (readFileSync(join(dir, name)).equals(readFileSync(sourcePath))) return { name, copied: false };
    name = `${stem}-${n}${ext}`;
  }
  copyFileSync(sourcePath, join(dir, name));
  return { name, copied: true };
}

function attachmentMarkdown(name) {
  const href = `bijlagen/${encodeURIComponent(name)}`;
  if (IMAGE_EXT.has(extname(name).toLowerCase())) return `![${name}](${href})`;
  return `- [${name}](${href})`;
}

// Weergave-veilig: ruwe HTML (zoals <!-- -->) mag tekst niet verbergen en een pijp
// mag de tabel/quote niet breken.
function escapeMarkdownText(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/\|/g, "\\|");
}

export function renderMarkdown(data, { datum } = {}) {
  const entries = Array.isArray(data?.entries) ? data.entries : [];
  const day = datum || entries.map(e => e?.date).filter(Boolean).sort().pop() || today();
  const out = [];

  out.push("# Eigenaar-invoerarchief — goedgekeurde samenvattingen");
  out.push("");
  out.push("> Automatisch gegenereerd door `node scripts/owner-input.mjs render` uit `docs/owner-input/input.json`.");
  out.push("> Niet met de hand bijwerken. Alleen goedgekeurde, geschoonde samenvattingen; append-only. Regels: `AI_COLLABORATION_ADDENDUM.md` §1.");
  out.push("");
  out.push(`Peildatum: ${day} · Goedgekeurde samenvattingen: ${entries.length}`);
  out.push("");
  out.push("Alleen **expliciet goedgekeurde, geschoonde samenvattingen** van eigenaarinvoer staan in deze publieke repo. Ruwe gesprekken, transcripten, afbeeldingen, spraak en andere uploads horen hier **niet**: die blijven lokaal/privé (`node scripts/owner-input.mjs archiveer ...`, buiten de repo) of in de privérepo. Nooit geheimen of persoonsgegevens; rodeer ze vóór publicatie. Eerdere records worden nooit gewijzigd of verwijderd. **Uitzondering:** een kleine bugfix die direct opgelost is hoeft geen record — de commit/PR is dan de referentie.");
  out.push("");
  out.push("## Goedgekeurde samenvattingen (chronologisch, append-only)");
  out.push("");
  if (!entries.length) out.push("Nog geen goedgekeurde samenvattingen vastgelegd.");
  for (const e of entries) {
    out.push(`### ${e.date} — \`${e.id}\``);
    out.push("");
    out.push(`**Bron:** ${escapeMarkdownText(e.bron)} · **Goedgekeurd voor publicatie:** ja`);
    out.push("");
    for (const line of String(e.samenvatting).split(/\r?\n/)) out.push(`> ${escapeMarkdownText(line)}`);
    out.push("");
  }

  out.push("## Commando's");
  out.push("");
  out.push("```bash");
  out.push("# Publiek: alleen een expliciet goedgekeurde, geschoonde samenvatting");
  out.push("node scripts/owner-input.mjs publiceer --samenvatting \"<geschoonde samenvatting>\" --goedgekeurd --bron \"<ai>\" [--titel <korte-slug>] [--datum JJJJ-MM-DD]");
  out.push("# Lokaal/privé (buiten de repo, nooit committen): ruwe invoer en uploads");
  out.push("node scripts/owner-input.mjs archiveer --tekst \"<wat de eigenaar zei of uploadde>\" --bron \"<ai>\" [--bijlage <pad>]... [--titel <korte-slug>] [--datum JJJJ-MM-DD]");
  out.push("node scripts/owner-input.mjs list      # alle goedgekeurde samenvattingen");
  out.push("node scripts/owner-input.mjs verify    # controleert input.json");
  out.push("node scripts/owner-input.mjs render    # werkt dit bestand bij");
  out.push("node --test scripts/owner-input.test.mjs");
  out.push("```");
  return out.join("\n").replace(/\n+$/, "") + "\n";
}

export function renderPrivateMarkdown(data, { datum } = {}) {
  const entries = Array.isArray(data?.entries) ? data.entries : [];
  const day = datum || entries.map(e => e?.date).filter(Boolean).sort().pop() || today();
  const bijlagen = entries.reduce((a, e) => a + (Array.isArray(e.bijlagen) ? e.bijlagen.length : 0), 0);
  const out = [];
  out.push("# Privé-eigenaararchief (lokaal — nooit committen)");
  out.push("");
  out.push("> Automatisch gegenereerd door `node scripts/owner-input.mjs archiveer` in een privémap buiten de publieke repo.");
  out.push("> Ruwe invoer en uploads blijven hier lokaal/privé. Publiceer alleen een expliciet goedgekeurde, geschoonde samenvatting met `publiceer`.");
  out.push("");
  out.push(`Peildatum: ${day} · Records: ${entries.length} · Bijlagen: ${bijlagen}`);
  out.push("");
  out.push("## Records (chronologisch, append-only)");
  out.push("");
  if (!entries.length) out.push("Nog geen privé-invoer vastgelegd.");
  for (const e of entries) {
    out.push(`### ${e.date} — \`${e.id}\``);
    out.push("");
    out.push(`**Bron:** ${escapeMarkdownText(e.bron)}`);
    out.push("");
    for (const line of String(e.tekst).split(/\r?\n/)) out.push(`> ${escapeMarkdownText(line)}`);
    out.push("");
    if (Array.isArray(e.bijlagen) && e.bijlagen.length) {
      out.push("**Bijlagen (lokaal/privé):**");
      out.push("");
      for (const name of e.bijlagen) out.push(attachmentMarkdown(name));
      out.push("");
    }
  }
  return out.join("\n").replace(/\n+$/, "") + "\n";
}

const HELP = `Eigenaar-invoerarchief — zie AI_COLLABORATION_ADDENDUM.md §1

Publiek (docs/owner-input/): ALLEEN expliciet goedgekeurde, geschoonde samenvattingen.
Geen ruwe transcripten en geen uploads in de publieke repo.

  node scripts/owner-input.mjs publiceer --samenvatting "<geschoonde samenvatting>" --goedgekeurd
      [--bron "<ai>"] [--titel <korte-slug>] [--datum JJJJ-MM-DD]
      Legt een goedgekeurde samenvatting vast in docs/owner-input/input.json (append-only) en werkt OWNER_INPUT.md bij.
      Zonder --goedgekeurd weigert het commando; --tekst en --bijlage worden geweigerd.

  node scripts/owner-input.mjs archiveer --tekst "<wat de eigenaar zei of uploadde>" [--bron "<ai>"]
      [--titel <korte-slug>] [--datum JJJJ-MM-DD] [--bijlage <pad>]...
      Lokaal/privé archief buiten de repo (standaard ${DEFAULT_PRIVE_DIR}): ruwe invoer en uploads.
      Raakt de publieke repo nooit aan; niet committen.

  node scripts/owner-input.mjs list      Toont alle goedgekeurde samenvattingen.
  node scripts/owner-input.mjs verify    Controleert docs/owner-input/input.json.
  node scripts/owner-input.mjs render    Werkt docs/owner-input/OWNER_INPUT.md bij.
  node scripts/owner-input.mjs help

Uitzondering: een kleine bugfix die direct opgelost is hoeft geen record (commit/PR is de referentie).
Nooit geheimen of persoonsgegevens archiveren: tokens, wachtwoorden, sleutels en e-mailadressen moeten eerst gerodeerd/verwijderd worden.
Max. ${Math.round(MAX_ATTACHMENT_BYTES / (1024 * 1024))} MB per private bijlage. Env (tests): AI_OWNER_INPUT_DATA, AI_OWNER_INPUT_OUTPUT, AI_OWNER_INPUT_PRIVE_DIR.`;

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  const lists = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      positional.push(a);
      continue;
    }
    const eq = a.indexOf("=");
    let key;
    let value;
    if (eq > 0) {
      key = a.slice(2, eq);
      value = a.slice(eq + 1);
    } else {
      key = a.slice(2);
      value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) value = "true";
      else i++;
    }
    flags[key] = value;
    (lists[key] ||= []).push(value);
  }
  return { positional, flags, lists };
}

function fail(message, code = 1) {
  console.error(message);
  process.exitCode = code;
}
function errorList(errors) {
  for (const e of errors) console.error(`FOUT: ${e}`);
}
function listAttachments(dir) {
  if (!existsSync(dir)) return [];
  try {
    // Alleen bestandsnamen; submappen horen niet in de bijlagenmap.
    return readdirSync(dir).filter(name => statSync(join(dir, name)).isFile());
  } catch {
    return [];
  }
}

async function main(argv = process.argv.slice(2)) {
  const { positional, flags, lists } = parseArgs(argv);
  const cmd = positional[0] || "help";

  if (cmd === "help" || cmd === "--help" || flags.help) {
    console.log(HELP);
    return;
  }

  if (cmd === "verify") {
    const path = dataPath();
    const data = loadData(path);
    const errors = validateData(data);
    if (errors.length) {
      errorList(errors);
      process.exitCode = 1;
      return;
    }
    console.log(`OK: ${data.entries.length} goedgekeurde samenvattingen in docs/owner-input/input.json (geen ruwe invoer of bijlagen in de publieke repo).`);
    return;
  }

  if (cmd === "render") {
    const data = loadData();
    const errors = validateData(data);
    if (errors.length) {
      errorList(errors);
      process.exitCode = 1;
      return;
    }
    const path = outputPath();
    writeFileSync(path, renderMarkdown(data), "utf8");
    console.log(`Geschreven: ${path}`);
    return;
  }

  if (cmd === "list") {
    const data = loadData();
    const errors = validateData(data);
    if (errors.length) {
      errorList(errors);
      process.exitCode = 1;
      return;
    }
    if (!data.entries.length) {
      console.log("Nog geen goedgekeurde samenvattingen vastgelegd.");
      return;
    }
    for (const e of data.entries) {
      const first = String(e.samenvatting).replace(/\s+/g, " ").slice(0, 80);
      console.log(`${e.id} · ${e.date} · ${e.bron} :: ${first}`);
    }
    return;
  }

  if (cmd === "publiceer") {
    if (flags.tekst !== undefined) {
      fail("FOUT: ruwe tekst hoort niet in de publieke repo; gebruik 'archiveer' (lokaal/privé) en publiceer alleen een geschoonde samenvatting met --samenvatting.");
      return;
    }
    if ((lists.bijlage || []).length) {
      fail("FOUT: uploads/bijlagen horen niet in de publieke repo; gebruik 'archiveer' (lokaal/privé).");
      return;
    }
    if (flags.goedgekeurd !== "true") {
      fail("FOUT: --goedgekeurd is verplicht: publiceer alleen een samenvatting die de eigenaar expliciet voor publicatie heeft goedgekeurd.");
      return;
    }
    const samenvatting = typeof flags.samenvatting === "string" ? flags.samenvatting : "";
    if (samenvatting.trim().length < 2) {
      fail("FOUT: --samenvatting is verplicht (geschoonde samenvatting van wat de eigenaar zei of uploadde).");
      return;
    }
    const samenvattingHit = findSensitive(samenvatting);
    if (samenvattingHit) {
      fail(`FOUT: de samenvatting bevat mogelijk een geheim of persoonsgegeven (${samenvattingHit}). Rodeer het en probeer opnieuw; geheimen en priv\u00e9gegevens horen nooit in deze publieke repo.`);
      return;
    }
    const date = flags.datum || today();
    if (!DATE_RE.test(date)) {
      fail("FOUT: --datum moet JJJJ-MM-DD zijn.");
      return;
    }
    const bron = typeof flags.bron === "string" && flags.bron.trim() ? flags.bron.trim() : "eigenaar via AI";
    const bronHit = findSensitive(bron);
    if (bronHit) {
      fail(`FOUT: --bron bevat mogelijk een geheim of persoonsgegeven (${bronHit}). Rodeer het en probeer opnieuw.`);
      return;
    }
    const titel = flags.titel || flags.id;
    if (titel) {
      const titelHit = findSensitive(String(titel));
      if (titelHit) {
        fail(`FOUT: --titel bevat mogelijk een geheim of persoonsgegeven (${titelHit}). Kies een neutrale titel.`);
        return;
      }
    }
    const path = dataPath();
    const data = loadData(path);
    const existingErrors = validateData(data);
    if (existingErrors.length) {
      errorList(existingErrors);
      process.exitCode = 1;
      return;
    }
    const entry = buildEntry({
      bron,
      samenvatting,
      titel,
      date,
      existingIds: data.entries.map(e => e.id),
    });
    data.entries.push(entry);
    const errors = validateData(data);
    if (errors.length) {
      errorList(errors);
      console.error("Niets weggeschreven.");
      process.exitCode = 1;
      return;
    }
    saveData(data, path);
    writeFileSync(outputPath(), renderMarkdown(data), "utf8");
    console.log(`Gepubliceerd: ${entry.id} (goedgekeurde samenvatting)`);
    console.log(`Goedgekeurde samenvattingen: ${data.entries.length}`);
    return;
  }

  if (cmd === "archiveer") {
    const dir = priveDir();
    if (isInsideRepo(dir)) {
      fail(`FOUT: het priv\u00e9-archief mag niet in de publieke repo staan (${dir}); kies een map buiten de repo.`);
      return;
    }
    const data = loadPrivateData(dir);
    const attDir = priveAttachmentsDir(dir);
    const current = listAttachments(attDir);
    const existingErrors = validatePrivateData(data, { attachments: current });
    if (existingErrors.length) {
      errorList(existingErrors);
      process.exitCode = 1;
      return;
    }
    const tekst = typeof flags.tekst === "string" ? flags.tekst : "";
    if (tekst.trim().length < 2) {
      fail("FOUT: --tekst is verplicht (wat de eigenaar zei of uploadde).");
      return;
    }
    const tekstHit = findSensitive(tekst);
    if (tekstHit) {
      fail(`FOUT: de tekst bevat mogelijk een geheim of persoonsgegeven (${tekstHit}). Rodeer het en probeer opnieuw; ook een priv\u00e9-archief bewaart nooit geheimen.`);
      return;
    }
    const date = flags.datum || today();
    if (!DATE_RE.test(date)) {
      fail("FOUT: --datum moet JJJJ-MM-DD zijn.");
      return;
    }
    const bron = typeof flags.bron === "string" && flags.bron.trim() ? flags.bron.trim() : "eigenaar via AI";
    const bronHit = findSensitive(bron);
    if (bronHit) {
      fail(`FOUT: --bron bevat mogelijk een geheim of persoonsgegeven (${bronHit}). Rodeer het en probeer opnieuw.`);
      return;
    }
    const titel = flags.titel || flags.id;
    if (titel) {
      const titelHit = findSensitive(String(titel));
      if (titelHit) {
        fail(`FOUT: --titel bevat mogelijk een geheim of persoonsgegeven (${titelHit}). Kies een neutrale titel.`);
        return;
      }
    }
    const sources = (lists.bijlage || []).filter(v => v !== "true");
    // Eerst alle bronnen controleren (bestaan, grootte én inhoud) voordat er iets gekopieerd wordt.
    for (const src of sources) {
      if (!existsSync(src)) {
        fail(`FOUT: bijlage niet gevonden: ${src}`);
        return;
      }
      const size = statSync(src).size;
      if (size > MAX_ATTACHMENT_BYTES) {
        fail(`FOUT: bijlage te groot (${size} bytes; max ${MAX_ATTACHMENT_BYTES}): ${src}`);
        return;
      }
      const hit = scanAttachment(src);
      if (hit) {
        fail(`FOUT: bijlage ${src} bevat mogelijk een geheim of persoonsgegeven (${hit}). Verwijder of rodeer het en probeer opnieuw.`);
        return;
      }
    }
    const imported = [];
    const copied = [];
    for (const src of sources) {
      const res = importAttachment(src, attDir);
      imported.push(res.name);
      if (res.copied) copied.push(res.name);
    }
    const entry = buildPrivateEntry({
      bron,
      titel,
      tekst,
      bijlagen: imported,
      date,
      existingIds: data.entries.map(e => e.id),
    });
    data.entries.push(entry);
    const errors = validatePrivateData(data, { attachments: listAttachments(attDir) });
    if (errors.length) {
      // Geen weesbestanden achterlaten als de laatste validatie alsnog faalt.
      for (const name of copied) {
        try { unlinkSync(join(attDir, name)); } catch { /* al weg of niet van ons */ }
      }
      errorList(errors);
      console.error("Niets weggeschreven.");
      process.exitCode = 1;
      return;
    }
    savePrivateData(data, dir);
    writeFileSync(priveOutputPath(dir), renderPrivateMarkdown(data), "utf8");
    console.log(`Priv\u00e9 vastgelegd: ${entry.id}${imported.length ? ` (+${imported.length} bijlage(n): ${imported.join(", ")})` : ""} in ${dir} — niet committen.`);
    console.log(`Publiceer alleen een expliciet goedgekeurde, geschoonde samenvatting met 'publiceer'.`);
    return;
  }

  fail(`Onbekend commando '${cmd}'. Gebruik: node scripts/owner-input.mjs help`);
}

const invoked = process.argv[1] ? resolve(process.argv[1]) : "";
if (invoked && invoked.toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  main().catch(err => {
    console.error(String(err?.message ?? err));
    process.exit(1);
  });
}
