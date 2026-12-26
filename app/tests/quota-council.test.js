import test from "node:test";
import assert from "node:assert/strict";
import { runCouncilRound, quotaOutcome } from "../src/council-round.js";
import { createQuotaLedger, recordQuota, dayKey } from "../src/quota-ledger.js";

const NOW = new Date(2026, 11, 21, 10, 0, 0, 0).getTime();

const cloud = (provider, model, extra = {}) => ({ kind: "cloud", provider, model, bloc: "Amerika's", ...extra });
const groq1 = cloud("groq", "llama-3.3-70b-versatile");
const gemini1 = cloud("gemini", "gemini-2.5-flash");
const ollamaBackup = cloud("ollama", "llama3.2", { substitute: true });
const mistralBackup = cloud("mistral", "mistral-large-latest", { substitute: true });
const cerebrasBackup = cloud("cerebras", "llama-3.3-70b", { substitute: true });

const STANDARD_ASK = asked => async (member, msgs) => {
  asked.push(`${member.provider}|${member.model}`);
  if (member.provider === "groq") throw new Error("De gratis limiet van Groq is bereikt (HTTP 429).");
  const sys = msgs[0]?.content || "";
  if (sys.includes("criticus")) return "Beide overgebleven antwoorden zijn helder en correct.";
  if (sys.includes("voorzitter")) return "Sync voegt per apparaat de bestanden samen zonder gegevensverlies.";
  return `Helder antwoord van ${member.model}.`;
};

test("quotaOutcome herkent succes, 429/limiet, 404 en overige fouten", () => {
  assert.deepEqual(quotaOutcome({ ok: true, text: "goed" }), { ok: true, status: 200 });
  assert.deepEqual(quotaOutcome({ ok: false, error: "HTTP 429 te veel verzoeken" }), { ok: false, status: 429, error: "HTTP 429 te veel verzoeken" });
  assert.equal(quotaOutcome({ ok: false, error: "gratis limiet bereikt" }).status, 429);
  assert.equal(quotaOutcome({ ok: false, error: "model niet gevonden (404)" }).status, 404);
  assert.deepEqual(quotaOutcome({ ok: false, error: "timeout" }), { ok: false, status: 0, error: "timeout" });
  assert.deepEqual(quotaOutcome(undefined), { ok: false, status: 0, error: "" });
});

test("zonder quotaLedger verandert er niets en is quota null", async () => {
  const asked = [];
  const ask = async (member, msgs) => {
    asked.push(`${member.provider}|${member.model}`);
    const sys = msgs[0]?.content || "";
    if (sys.includes("criticus")) return "Beide overgebleven antwoorden zijn helder en correct.";
    if (sys.includes("voorzitter")) return "Sync voegt per apparaat de bestanden samen zonder gegevensverlies.";
    return `Helder antwoord van ${member.model}.`;
  };
  const res = await runCouncilRound({ question: "Leg kort uit hoe sync werkt.", members: [groq1, gemini1], ask });
  assert.equal(res.quota, null);
  assert.equal(res.answers.filter(a => a.ok).length, 2);
  assert.ok(res.final);
});

test("invaller volgt de gratis-first ladder: Ollama lokaal vóór Mistral/Cerebras", async () => {
  const asked = [];
  const ask = STANDARD_ASK(asked);
  const ledger = createQuotaLedger(NOW);
  const snapshot = JSON.stringify(ledger);
  const res = await runCouncilRound({
    question: "Leg kort uit hoe sync werkt.",
    members: [groq1, gemini1],
    benchPool: [cerebrasBackup, mistralBackup, ollamaBackup],
    ask,
    quotaLedger: ledger,
    now: NOW,
  });
  assert.equal(asked[2], "ollama|llama3.2", "Ollama is de eerste invaller volgens de ladder");
  assert.ok(!asked.includes("cerebras|llama-3.3-70b"));
  assert.ok(!asked.includes("mistral|mistral-large-latest"));
  assert.equal(res.answers.filter(a => a.ok).length, 2);
  assert.equal(res.quota.usage.groq, 1);
  assert.equal(res.quota.circuits.groq.reason, "rate-limit");
  assert.ok(res.quota.usage.ollama >= 1);
  assert.equal(JSON.stringify(ledger), snapshot, "meegegeven ledger blijft ongemoeid");
});

test("open circuit voor Mistral laat Cerebras als invaller voorgaan", async () => {
  const asked = [];
  const ask = async (member, msgs) => {
    asked.push(`${member.provider}|${member.model}`);
    if (member.provider === "gemini") throw new Error("Serverfout 500");
    const sys = msgs[0]?.content || "";
    if (sys.includes("criticus")) return "Beide overgebleven antwoorden zijn helder en correct.";
    if (sys.includes("voorzitter")) return "Sync voegt per apparaat de bestanden samen zonder gegevensverlies.";
    return `Helder antwoord van ${member.model}.`;
  };
  const ledger = recordQuota(createQuotaLedger(NOW), "mistral", NOW, { ok: false, status: 429 });
  assert.ok(ledger.circuits.mistral.openUntil > NOW);
  const res = await runCouncilRound({
    question: "Leg kort uit hoe sync werkt.",
    members: [groq1, gemini1],
    benchPool: [mistralBackup, cerebrasBackup],
    ask,
    quotaLedger: ledger,
    now: NOW,
  });
  assert.ok(asked.includes("cerebras|llama-3.3-70b"), "Cerebras neemt over");
  assert.ok(!asked.includes("mistral|mistral-large-latest"), "Mistral in rust wordt overgeslagen");
  assert.equal(res.quota.circuits.mistral.reason, "rate-limit");
  assert.ok(res.quota.usage.cerebras >= 1);
});

test("uitgeputte dagteller voor Cerebras laat Mistral als invaller voorgaan", async () => {
  const asked = [];
  const ask = async (member, msgs) => {
    asked.push(`${member.provider}|${member.model}`);
    if (member.provider === "gemini") throw new Error("Serverfout 500");
    const sys = msgs[0]?.content || "";
    if (sys.includes("criticus")) return "Beide overgebleven antwoorden zijn helder en correct.";
    if (sys.includes("voorzitter")) return "Sync voegt per apparaat de bestanden samen zonder gegevensverlies.";
    return `Helder antwoord van ${member.model}.`;
  };
  const ledger = { version: 1, day: dayKey(NOW), usage: { cerebras: 100 }, circuits: {}, windows: {} };
  const res = await runCouncilRound({
    question: "Leg kort uit hoe sync werkt.",
    members: [groq1, gemini1],
    benchPool: [cerebrasBackup, mistralBackup],
    ask,
    quotaLedger: ledger,
    now: NOW,
  });
  assert.ok(asked.includes("mistral|mistral-large-latest"), "Mistral neemt over");
  assert.ok(!asked.includes("cerebras|llama-3.3-70b"), "Cerebras met volle dagteller wordt overgeslagen");
  assert.equal(res.quota.usage.cerebras, 100, "volle dagteller blijft staan");
  assert.ok(res.quota.usage.mistral >= 1);
});

test("zonder storing in de ledger kiest de invaller de eerstvolgende ladderaanbieder (niet-falende groep eerst)", async () => {
  const asked = [];
  const ask = async (member, msgs) => {
    asked.push(`${member.provider}|${member.model}`);
    if (member.provider === "gemini") throw new Error("Serverfout 500");
    const sys = msgs[0]?.content || "";
    if (sys.includes("criticus")) return "Beide overgebleven antwoorden zijn helder en correct.";
    if (sys.includes("voorzitter")) return "Sync voegt per apparaat de bestanden samen zonder gegevensverlies.";
    return `Helder antwoord van ${member.model}.`;
  };
  const res = await runCouncilRound({
    question: "Leg kort uit hoe sync werkt.",
    members: [groq1, gemini1],
    benchPool: [cerebrasBackup, mistralBackup],
    ask,
    quotaLedger: createQuotaLedger(NOW),
    now: NOW,
  });
  assert.ok(asked.includes("mistral|mistral-large-latest"), "Mistral staat vóór Cerebras op de ladder");
  assert.ok(!asked.includes("cerebras|llama-3.3-70b"));
  assert.ok(res.quota.usage.gemini >= 1);
});

test("een late geslaagde aanroep sluit een net geopende limiet van dezelfde aanbieder niet", async () => {
  let clock = NOW;
  const later = ms => new Promise(resolve => setTimeout(resolve, ms));
  const snel = { kind: "cloud", provider: "groq", model: "snel" };
  const traag = { kind: "cloud", provider: "groq", model: "traag" };
  const ask = async (member, msgs) => {
    clock += 1;
    if (member.model === "snel") throw new Error("HTTP 429 Too Many Requests");
    await later(20);
    clock += 1000;
    return (msgs[0]?.content || "").includes("criticus") ? "Het antwoord klopt." : "Sync voegt per apparaat de bestanden samen.";
  };
  const res = await runCouncilRound({
    question: "Leg kort uit hoe sync werkt.",
    members: [traag, snel],
    ask,
    quotaLedger: createQuotaLedger(NOW),
    now: () => clock,
  });
  assert.ok(res.answers.some(a => a.member.model === "traag" && a.ok), "de trage aanroep is gelukt");
  assert.equal(res.quota.circuits.groq?.reason, "rate-limit");
  assert.ok(res.quota.circuits.groq.openUntil > clock, "Groq blijft rusten");
});
