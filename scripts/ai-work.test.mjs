import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  TOESTANDEN,
  STANDAARD_STALE_MINUTEN,
  STANDAARD_TTL_UUR,
  leegRegister,
  voegWerkToe,
  hartslag,
  rondAf,
  beoordeel,
  beoordeelRegister,
  tekstRapport,
  parseArgs,
} from "./ai-work.mjs";

const T0 = Date.UTC(2026, 11, 21, 10, 0, 0);
const MIN = 60000;
const UUR = 60 * MIN;
const script = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "ai-work.mjs");

function start(reg, now = T0, extra = {}) {
  const r = voegWerkToe(reg, { agent: "ai-a", taak: "werkorder 1", claim: "providers", branch: "ai/ai-a/werk1", pr: 284, ...extra }, now);
  assert.equal(r.ok, true, r.error);
  return r.register;
}

test("start weigert zonder agent of taak", () => {
  const reg = leegRegister(T0);
  assert.equal(voegWerkToe(reg, { taak: "x" }, T0).ok, false);
  assert.equal(voegWerkToe(reg, { agent: "ai-a" }, T0).ok, false);
  assert.equal(voegWerkToe(reg, { agent: "ai-a", taak: "x", status: "onzin" }, T0).ok, false);
});

test("start voegt toe en weigert een tweede open taak voor dezelfde agent", () => {
  const reg = start(leegRegister(T0));
  assert.equal(reg.werk.length, 1);
  assert.equal(reg.werk[0].agent, "ai-a");
  assert.equal(reg.werk[0].status, "bezig");
  assert.equal(reg.werk[0].laatsteSignaal, new Date(T0).toISOString());
  const dubbel = voegWerkToe(reg, { agent: "ai-a", taak: "iets anders" }, T0 + MIN);
  assert.equal(dubbel.ok, false);
  assert.match(dubbel.error, /heeft al open werk/);
  assert.equal(voegWerkToe(reg, { agent: "ai-b", taak: "ander werk" }, T0 + MIN).ok, true);
});

test("ping werkt laatste signaal, status, pr en volgende stap bij", () => {
  let reg = start(leegRegister(T0));
  const r = hartslag(reg, "ai-a", { status: "wacht-op-review", pr: 285, volgendeStap: "review afwachten" }, T0 + 30 * MIN);
  assert.equal(r.ok, true, r.error);
  reg = r.register;
  assert.equal(reg.werk[0].laatsteSignaal, new Date(T0 + 30 * MIN).toISOString());
  assert.equal(reg.werk[0].status, "wacht-op-review");
  assert.equal(reg.werk[0].pr, 285);
  assert.equal(reg.werk[0].volgendeStap, "review afwachten");
  assert.equal(reg.werk[0].gestart, new Date(T0).toISOString());
  assert.equal(hartslag(reg, "onbekend", {}, T0 + 30 * MIN).ok, false);
  assert.equal(hartslag(reg, "ai-a", { status: "bestaat-niet" }, T0 + 30 * MIN).ok, false);
});

test("klaar markeert afgerond en geeft de agent vrij voor nieuw werk", () => {
  let reg = start(leegRegister(T0));
  const r = rondAf(reg, "ai-a", { volgendeStap: "gemerged", pr: 286 }, T0 + 2 * UUR);
  assert.equal(r.ok, true, r.error);
  reg = r.register;
  assert.equal(reg.werk[0].status, "klaar");
  assert.equal(reg.werk[0].afgerond, new Date(T0 + 2 * UUR).toISOString());
  assert.equal(reg.werk[0].pr, 286);
  assert.equal(voegWerkToe(reg, { agent: "ai-a", taak: "nieuw werk" }, T0 + 3 * UUR).ok, true);
  assert.equal(rondAf(leegRegister(T0), "niemand", {}, T0).ok, false);
});

test("beoordeel: actief binnen de drempel, stilgevallen na 45 min, verlopen na 24 uur, klaar blijft klaar", () => {
  const reg = start(leegRegister(T0));
  const entry = reg.werk[0];
  assert.equal(STANDAARD_STALE_MINUTEN, 45);
  assert.equal(STANDAARD_TTL_UUR, 24);
  assert.equal(beoordeel(entry, T0 + 10 * MIN).toestand, TOESTANDEN.ACTIEF);
  assert.equal(beoordeel(entry, T0 + 44 * MIN).toestand, TOESTANDEN.ACTIEF);
  assert.equal(beoordeel(entry, T0 + 45 * MIN).toestand, TOESTANDEN.STIL);
  assert.equal(beoordeel(entry, T0 + 45 * MIN).minutenStil, 45);
  assert.equal(beoordeel(entry, T0 + 24 * UUR).toestand, TOESTANDEN.VERLOPEN);
  assert.equal(beoordeel(entry, T0 + 24 * UUR).verlopen, true);
  assert.equal(beoordeel({ ...entry, status: "klaar" }, T0 + 100 * UUR).toestand, TOESTANDEN.KLAAR);
  assert.equal(beoordeel(null, T0).toestand, TOESTANDEN.VERLOPEN);
  assert.equal(beoordeel(entry, T0 + 60 * MIN, { staleMinuten: 90 }).toestand, TOESTANDEN.ACTIEF);
});

test("beoordeelRegister telt problemen en een verse hartslag maakt het weer ok", () => {
  const reg = start(leegRegister(T0));
  const stil = beoordeelRegister(reg, T0 + 50 * MIN);
  assert.equal(stil.ok, false);
  assert.equal(stil.problemen.length, 1);
  const vers = hartslag(reg, "ai-a", {}, T0 + 50 * MIN).register;
  const ok = beoordeelRegister(vers, T0 + 55 * MIN);
  assert.equal(ok.ok, true);
  assert.equal(ok.rijen[0].toestand, TOESTANDEN.ACTIEF);
  assert.equal(beoordeelRegister(leegRegister(T0), T0 + 100 * UUR).ok, true);
});

test("tekstRapport noemt toestand, agent, taak, claim, pr en stilte-minuten", () => {
  const reg = start(leegRegister(T0));
  const tekst = tekstRapport(beoordeelRegister(reg, T0 + 50 * MIN));
  assert.match(tekst, /\[STILGEVALLEN\] ai-a — werkorder 1/);
  assert.match(tekst, /claim=providers/);
  assert.match(tekst, /#284/);
  assert.match(tekst, /50 min stil/);
  assert.match(tekst, /1 werk\(en\) stilgevallen of verlopen/);
  assert.match(tekstRapport(beoordeelRegister(leegRegister(T0), T0)), /Geen werk gemeld/);
});

test("parseArgs leest vlaggen met en zonder waarde", () => {
  const a = parseArgs(["start", "--agent", "ai-a", "--taak", "twee woorden", "--json", "--pr", "12"]);
  assert.deepEqual(a._, ["start"]);
  assert.equal(a.agent, "ai-a");
  assert.equal(a.taak, "twee woorden");
  assert.equal(a.json, true);
  assert.equal(a.pr, "12");
});

test("CLI: start -> status actief -> stilgevallen -> ping -> klaar", () => {
  const map = mkdtempSync(path.join(tmpdir(), "ai-work-"));
  const register = path.join(map, "register.json");
  const run = (...args) => spawnSync(process.execPath, [script, ...args, "--register", register], { encoding: "utf8" });
  try {
    let r = run("start", "--agent", "testai", "--taak", "proef", "--claim", "council", "--branch", "ai/test/proef", "--now", new Date(T0).toISOString());
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /Aangemeld: testai/);

    r = run("status", "--json", "--now", new Date(T0 + 10 * MIN).toISOString());
    assert.equal(r.status, 0);
    assert.equal(JSON.parse(r.stdout).rijen[0].toestand, "actief");

    r = run("check", "--now", new Date(T0 + 50 * MIN).toISOString());
    assert.equal(r.status, 1);
    assert.match(r.stdout, /STILGEVALLEN/);

    r = run("ping", "--agent", "testai", "--status", "geblokkeerd", "--stap", "wacht op eigenaar", "--now", new Date(T0 + 50 * MIN).toISOString());
    assert.equal(r.status, 0, r.stderr);
    r = run("check", "--now", new Date(T0 + 55 * MIN).toISOString());
    assert.equal(r.status, 0, r.stdout + r.stderr);

    r = run("klaar", "--agent", "testai", "--now", new Date(T0 + 60 * MIN).toISOString());
    assert.equal(r.status, 0, r.stderr);
    r = run("status", "--json", "--now", new Date(T0 + 100 * UUR).toISOString());
    assert.equal(JSON.parse(r.stdout).rijen[0].toestand, "klaar");
    assert.equal(run("bestaatniet").status, 2);
  } finally {
    rmSync(map, { recursive: true, force: true });
  }
});
