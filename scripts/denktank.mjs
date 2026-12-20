#!/usr/bin/env node
// Denktank: AI's brengen dagelijks ideeën in, bekritiseren elkaar en de beste gaan naar de eigenaar.
// Data: docs/denktank/ideas.json. Werkwijze: AI_REPORT_SYSTEM.md §"Denktank".
//
//   node scripts/denktank.mjs idee --door <ai> --titel "…" --probleem "…" --voorstel "…" --kosten "…" --risico "…"
//   node scripts/denktank.mjs kritiek --door <ai> --idee <id> --tekst "zwakste plek of verbetering"
//   node scripts/denktank.mjs verwerkt --door <indiener> --idee <id> --kritiek <nr vanaf 1>
//   node scripts/denktank.mjs steun --door <ai> --idee <id>
//   node scripts/denktank.mjs status --idee <id> --naar voorstel|ja|nee   (ja/nee alleen op instructie van de eigenaar)
//   node scripts/denktank.mjs vandaag [--actief ai1,ai2]
//   node scripts/denktank.mjs verify
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { denktankSummary } from "./scoring.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DENKTANK_PATH = process.env.AI_DENKTANK_PATH || join(HERE, "..", "docs", "denktank", "ideas.json");
export const STATUSES = ["idee", "voorstel", "ja", "nee"];
export const MAX_IDEAS_PER_DAY = 3;
const NAME_RE = /^[a-z0-9][a-z0-9._-]{0,39}$/;

const today = () => new Date().toISOString().slice(0, 10);
const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max);

export function load(path = DENKTANK_PATH) {
  if (!existsSync(path)) return { version: 1, ideas: [] };
  const data = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(data.ideas)) data.ideas = [];
  return data;
}

export function save(data, path = DENKTANK_PATH) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
}

function name(value, label = "--door") {
  const n = clean(value, 40).toLowerCase();
  if (!NAME_RE.test(n)) throw new Error(`${label}: geef een AI-naam (kleine letters, bv. chatgpt).`);
  return n;
}

function findIdea(data, id) {
  const idea = data.ideas.find(i => i.id === id);
  if (!idea) throw new Error(`Idee ${id} bestaat niet.`);
  return idea;
}

export function addIdea(data, args, day = today()) {
  const door = name(args.door);
  const titel = clean(args.titel, 160);
  const probleem = clean(args.probleem, 800);
  const voorstel = clean(args.voorstel, 1200);
  if (!titel || !probleem || !voorstel) throw new Error("idee: --titel, --probleem en --voorstel zijn verplicht.");
  const mine = data.ideas.filter(i => i.author === door && i.date === day).length;
  if (mine >= MAX_IDEAS_PER_DAY) throw new Error(`Maximaal ${MAX_IDEAS_PER_DAY} ideeën per AI per dag: kies je beste.`);
  const base = `${day}-${titel.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "idee"}`;
  let id = base, n = 2;
  while (data.ideas.some(i => i.id === id)) id = `${base}-${n++}`;
  const idea = { id, date: day, author: door, title: titel, probleem, voorstel, kosten: clean(args.kosten, 400), risico: clean(args.risico, 400), status: "idee", kritiek: [], steun: [] };
  data.ideas.push(idea);
  return idea;
}

export function addCritique(data, args, day = today()) {
  const door = name(args.door);
  const idea = findIdea(data, clean(args.idee, 80));
  if (idea.author === door) throw new Error("Je kunt je eigen idee niet bekritiseren: laat een andere AI de zwakste plek zoeken.");
  const tekst = clean(args.tekst, 800);
  if (tekst.length < 20) throw new Error("kritiek: --tekst moet concreet zijn (minstens 20 tekens).");
  idea.kritiek.push({ door, date: day, tekst, verwerkt: false });
  return idea;
}

export function markProcessed(data, args) {
  const door = name(args.door);
  const idea = findIdea(data, clean(args.idee, 80));
  if (idea.author !== door) throw new Error("Alleen de indiener markeert kritiek als verwerkt.");
  const k = idea.kritiek[Number(args.kritiek) - 1];
  if (!k) throw new Error("kritiek: geef het nummer (vanaf 1) van de kritiek.");
  k.verwerkt = true;
  return idea;
}

export function addSupport(data, args, day = today()) {
  const door = name(args.door);
  const idea = findIdea(data, clean(args.idee, 80));
  if (idea.author === door) throw new Error("Je kunt je eigen idee niet steunen.");
  if (idea.steun.some(s => s.door === door)) throw new Error("Je steunt dit idee al.");
  idea.steun.push({ door, date: day });
  return idea;
}

export function setStatus(data, args) {
  const idea = findIdea(data, clean(args.idee, 80));
  const naar = clean(args.naar, 20);
  if (!STATUSES.includes(naar)) throw new Error(`--naar moet een van ${STATUSES.join(", ")} zijn.`);
  if (naar === "voorstel" && !idea.kritiek.some(k => k.door !== idea.author)) throw new Error("Eerst minstens één kritiek van een andere AI, dan pas een voorstel.");
  idea.status = naar;
  return idea;
}

export function verify(data) {
  const errors = [];
  const ids = new Set();
  for (const i of data.ideas) {
    if (!i.id || ids.has(i.id)) errors.push(`dubbel of leeg id: ${i.id}`);
    ids.add(i.id);
    if (!NAME_RE.test(i.author || "")) errors.push(`${i.id}: ongeldige indiener`);
    if (!STATUSES.includes(i.status)) errors.push(`${i.id}: ongeldige status`);
    if ((i.kritiek || []).some(k => k.door === i.author)) errors.push(`${i.id}: zelfkritiek telt niet`);
    if ((i.steun || []).some(s => s.door === i.author)) errors.push(`${i.id}: zelfsteun telt niet`);
    if (new Set((i.steun || []).map(s => s.door)).size !== (i.steun || []).length) errors.push(`${i.id}: dubbele steun`);
  }
  return errors;
}

export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) { out[argv[i].slice(2)] = argv[i + 1] ?? ""; i++; } else out._.push(argv[i]);
  }
  return out;
}

function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const cmd = args._[0] || "help";
  const data = load();
  const actions = { idee: addIdea, kritiek: addCritique, verwerkt: markProcessed, steun: addSupport, status: setStatus };
  if (actions[cmd]) {
    const idea = actions[cmd](data, args);
    const errors = verify(data);
    if (errors.length) throw new Error(errors.join("\n"));
    save(data);
    console.log(`OK: ${cmd} op ${idea.id}. Draai nu: node scripts/sitrep.mjs build`);
    return;
  }
  if (cmd === "verify") {
    const errors = verify(data);
    if (errors.length) throw new Error(errors.join("\n"));
    console.log(`OK: denktank, ${data.ideas.length} ideeën.`);
    return;
  }
  if (cmd === "vandaag") {
    const active = clean(args.actief, 400).split(",").map(s => s.trim()).filter(Boolean);
    const s = denktankSummary(data.ideas, today(), active);
    console.log(`Denktank ${s.day}: ${s.ideasToday}/${s.goalToday} ideeën vandaag.`);
    if (s.waiting.length) console.log(`Wacht op kritiek (pak het oudste): ${s.waiting.slice(0, 3).map(w => `${w.id} (${w.author}, ${w.days} d)`).join(", ")}`);
    else console.log("Geen ideeën die op kritiek wachten.");
    return;
  }
  console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 12).join("\n").replace(/^\/\/ ?/gm, ""));
}

const invoked = process.argv[1] ? resolve(process.argv[1]) : "";
if (invoked && invoked.toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  try { main(); } catch (err) { console.error(String(err?.message ?? err)); process.exit(1); }
}
