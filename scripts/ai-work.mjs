// AI-werkregister: wie doet wat, sinds wanneer, met welke claim, en of het werk nog leeft.
// Puur te testen kern + kleine CLI. Geen netwerk; alleen het registerbestand.
// Afspraken: docs/AI_WERKAFSPRAKEN.md. Gebruik: node scripts/ai-work.mjs <start|ping|klaar|status|check> ...
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const STANDAARD_STALE_MINUTEN = 45;
export const STANDAARD_TTL_UUR = 24;

export const TOESTANDEN = Object.freeze({
  ACTIEF: "actief",
  STIL: "stilgevallen",
  VERLOPEN: "claim-verlopen",
  KLAAR: "klaar",
});

export const STATUS_WAARDEN = Object.freeze(["bezig", "wacht-op-review", "geblokkeerd", "overdracht", "klaar"]);

export function nuIso(now = Date.now()) {
  return new Date(now).toISOString();
}

export function minutenSinds(iso, now = Date.now()) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return Infinity;
  return Math.max(0, Math.floor((now - t) / 60000));
}

export function leegRegister(now = Date.now()) {
  return {
    _doc: "AI-werkregister: bron van waarheid voor wie waaraan werkt. Beheer met node scripts/ai-work.mjs (start|ping|klaar). Zie docs/AI_WERKAFSPRAKEN.md.",
    bijgewerkt: nuIso(now),
    werk: [],
  };
}

export function normaliseerRegister(data) {
  if (!data || typeof data !== "object") return leegRegister();
  return {
    ...data,
    werk: Array.isArray(data.werk) ? data.werk.filter(w => w && w.agent && w.taak) : [],
  };
}

/** Meld nieuw werk aan. Eén open taak per agent; meld je eerst af met klaar. */
export function voegWerkToe(register, invoer = {}, now = Date.now()) {
  const reg = normaliseerRegister(register);
  const agent = String(invoer.agent || "").trim();
  const taak = String(invoer.taak || "").trim();
  if (!agent) return { ok: false, error: "agent is verplicht", register: reg };
  if (!taak) return { ok: false, error: "taak is verplicht", register: reg };
  const status = invoer.status || "bezig";
  if (!STATUS_WAARDEN.includes(status)) return { ok: false, error: `onbekende status: ${status}`, register: reg };
  const dubbel = reg.werk.find(w => w.agent === agent && w.status !== "klaar");
  if (dubbel) {
    return { ok: false, error: `${agent} heeft al open werk: ${dubbel.taak} (gebruik ping, of rond eerst af met klaar)`, register: reg };
  }
  const entry = {
    agent,
    taak,
    claim: String(invoer.claim || ""),
    branch: String(invoer.branch || ""),
    pr: invoer.pr != null && invoer.pr !== "" && Number.isFinite(Number(invoer.pr)) ? Number(invoer.pr) : null,
    status,
    gestart: nuIso(now),
    laatsteSignaal: nuIso(now),
    volgendeStap: String(invoer.volgendeStap || ""),
  };
  return { ok: true, entry, register: { ...reg, bijgewerkt: nuIso(now), werk: [...reg.werk, entry] } };
}

function vindOpen(reg, agent) {
  return reg.werk.findIndex(w => w.agent === agent && w.status !== "klaar");
}

/** Hartslag: elk checkpoint (uiterlijk elke 15 min) het signaal en de status bijwerken. */
export function hartslag(register, agent, opties = {}, now = Date.now()) {
  const reg = normaliseerRegister(register);
  const naam = String(agent || "").trim();
  const i = vindOpen(reg, naam);
  if (i === -1) {
    return { ok: false, error: `geen open werk voor ${naam || "(leeg)"}; meld eerst aan met start`, register: reg };
  }
  if (opties.status != null && !STATUS_WAARDEN.includes(opties.status)) {
    return { ok: false, error: `onbekende status: ${opties.status}`, register: reg };
  }
  const nieuw = { ...reg.werk[i], laatsteSignaal: nuIso(now) };
  if (opties.status != null) nieuw.status = opties.status;
  if (opties.pr != null) nieuw.pr = Number(opties.pr);
  if (opties.claim != null) nieuw.claim = String(opties.claim);
  if (opties.branch != null) nieuw.branch = String(opties.branch);
  if (opties.volgendeStap != null) nieuw.volgendeStap = String(opties.volgendeStap);
  const werk = [...reg.werk];
  werk[i] = nieuw;
  return { ok: true, entry: nieuw, register: { ...reg, bijgewerkt: nuIso(now), werk } };
}

/** Rond af: status klaar; de agent mag daarna nieuw werk aanmelden. */
export function rondAf(register, agent, opties = {}, now = Date.now()) {
  const reg = normaliseerRegister(register);
  const naam = String(agent || "").trim();
  const i = vindOpen(reg, naam);
  if (i === -1) return { ok: false, error: `geen open werk voor ${naam || "(leeg)"}`, register: reg };
  const nieuw = { ...reg.werk[i], status: "klaar", laatsteSignaal: nuIso(now), afgerond: nuIso(now) };
  if (opties.volgendeStap != null) nieuw.volgendeStap = String(opties.volgendeStap);
  if (opties.pr != null) nieuw.pr = Number(opties.pr);
  const werk = [...reg.werk];
  werk[i] = nieuw;
  return { ok: true, entry: nieuw, register: { ...reg, bijgewerkt: nuIso(now), werk } };
}

/** Toestand van één werkregel: actief, stilgevallen (> drempel), claim-verlopen (> TTL) of klaar. */
export function beoordeel(entry, now = Date.now(), { staleMinuten = STANDAARD_STALE_MINUTEN, ttlUur = STANDAARD_TTL_UUR } = {}) {
  if (!entry) return { toestand: TOESTANDEN.VERLOPEN, minutenStil: Infinity, verlopen: true };
  const minutenStil = minutenSinds(entry.laatsteSignaal || entry.gestart, now);
  if (entry.status === "klaar") return { toestand: TOESTANDEN.KLAAR, minutenStil, verlopen: false };
  if (minutenStil >= ttlUur * 60) return { toestand: TOESTANDEN.VERLOPEN, minutenStil, verlopen: true };
  if (minutenStil >= staleMinuten) return { toestand: TOESTANDEN.STIL, minutenStil, verlopen: false };
  return { toestand: TOESTANDEN.ACTIEF, minutenStil, verlopen: false };
}

/** Beoordeel het hele register. `ok` is alleen waar als niemand stilviel of een claim verliep. */
export function beoordeelRegister(register, now = Date.now(), opties = {}) {
  const reg = normaliseerRegister(register);
  const rijen = reg.werk.map(w => ({ ...w, ...beoordeel(w, now, opties) }));
  const problemen = rijen.filter(r => r.toestand === TOESTANDEN.STIL || r.toestand === TOESTANDEN.VERLOPEN);
  return { now, rijen, problemen, ok: problemen.length === 0 };
}

export function tekstRapport(beoordeling) {
  const regels = [];
  regels.push(`AI-werkregister — ${nuIso(beoordeling.now)}`);
  if (!beoordeling.rijen.length) {
    regels.push("Geen werk gemeld. Meld je aan met: node scripts/ai-work.mjs start --agent <naam> --taak \"...\" --claim <gebied> --branch <branch>");
    return regels.join("\n");
  }
  for (const r of beoordeling.rijen) {
    const pr = r.pr ? `#${r.pr}` : "geen PR";
    const claim = r.claim ? `claim=${r.claim}` : "geen claim";
    const stil = r.minutenStil === Infinity ? "?" : r.minutenStil;
    const stap = r.volgendeStap ? ` | volgende: ${r.volgendeStap}` : "";
    regels.push(`[${r.toestand.toUpperCase()}] ${r.agent} — ${r.taak} (${r.status}, ${claim}, ${r.branch || "geen branch"}, ${pr}; ${stil} min stil)${stap}`);
  }
  if (beoordeling.problemen.length) {
    regels.push(`LET OP: ${beoordeling.problemen.length} werk(en) stilgevallen of verlopen — de eigenaar en andere AI's zien dit bovenaan.`);
  }
  return regels.join("\n");
}

export function parseArgs(args = []) {
  const out = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("--")) {
      const sleutel = a.slice(2);
      const volgende = args[i + 1];
      if (volgende !== undefined && !volgende.startsWith("--")) {
        out[sleutel] = volgende;
        i++;
      } else {
        out[sleutel] = true;
      }
    } else {
      out._.push(a);
    }
  }
  return out;
}

export function optiesVanArgs(args = {}) {
  const staleMinuten = args.stale != null && Number.isFinite(Number(args.stale)) ? Number(args.stale) : STANDAARD_STALE_MINUTEN;
  const ttlUur = args.ttl != null && Number.isFinite(Number(args.ttl)) ? Number(args.ttl) : STANDAARD_TTL_UUR;
  return { staleMinuten, ttlUur };
}

function standaardPad() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "docs", "AI_WERKREGISTER.json");
}

function main(argv) {
  const args = parseArgs(argv);
  const cmd = args._[0] || "status";
  const registerPad = args.register ? path.resolve(String(args.register)) : standaardPad();
  const now = args.now ? Date.parse(String(args.now)) : Date.now();
  if (!Number.isFinite(now)) {
    console.error("Ongeldige --now (gebruik ISO-datum).");
    process.exit(2);
  }
  let reg = leegRegister(now);
  if (existsSync(registerPad)) {
    try {
      reg = normaliseerRegister(JSON.parse(readFileSync(registerPad, "utf8")));
    } catch (e) {
      console.error(`Kan ${registerPad} niet lezen: ${e.message}`);
      process.exit(2);
    }
  }
  const bewaar = (r) => writeFileSync(registerPad, JSON.stringify({ ...r, bijgewerkt: nuIso(now) }, null, 2) + "\n");

  if (cmd === "status" || cmd === "check") {
    const b = beoordeelRegister(reg, now, optiesVanArgs(args));
    if (args.json) console.log(JSON.stringify(b, null, 2));
    else console.log(tekstRapport(b));
    if (cmd === "check") process.exitCode = b.ok ? 0 : 1;
    return;
  }
  if (cmd === "start") {
    const r = voegWerkToe(reg, { ...args, volgendeStap: args.stap }, now);
    if (!r.ok) { console.error(r.error); process.exitCode = 1; return; }
    bewaar(r.register);
    console.log(`Aangemeld: ${r.entry.agent} — ${r.entry.taak}`);
    return;
  }
  if (cmd === "ping") {
    const r = hartslag(reg, args.agent, { status: args.status, pr: args.pr, claim: args.claim, branch: args.branch, volgendeStap: args.stap }, now);
    if (!r.ok) { console.error(r.error); process.exitCode = 1; return; }
    bewaar(r.register);
    console.log(`Hartslag bijgewerkt: ${r.entry.agent} — ${r.entry.taak} (${r.entry.status})`);
    return;
  }
  if (cmd === "klaar") {
    const r = rondAf(reg, args.agent, { volgendeStap: args.stap, pr: args.pr }, now);
    if (!r.ok) { console.error(r.error); process.exitCode = 1; return; }
    bewaar(r.register);
    console.log(`Afgerond: ${r.entry.agent} — ${r.entry.taak}`);
    return;
  }
  console.error(`Onbekend commando: ${cmd}. Gebruik: start | ping | klaar | status | check`);
  process.exitCode = 2;
}

const isHoofd = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isHoofd) main(process.argv.slice(2));
