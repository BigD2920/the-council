import test from "node:test";
import assert from "node:assert/strict";
import { createDuo, addDuo, duoMembers, duoSteps, parseVerdict, recoverDuos, reviewerMessages, runDuo, steerDuo, workerMessages, MAX_DUOS } from "../src/duo-session.js";

const A = { kind: "cloud", provider: "ollama", model: "model-a", label: "Model A" };
const B = { kind: "cloud", provider: "groq", model: "model-b", label: "Model B" };
const make = (over = {}) => createDuo({ task: "Schrijf een korte handleiding", worker: A, reviewer: B, ...over });
const script = (work, review) => {
  const calls = [];
  const ask = async (member, messages) => { calls.push({ member, messages }); return member === A ? work.shift() : review.shift(); };
  return { ask, calls };
};

test("het duo stopt zodra de controleur GOED zegt en geeft de vervolgprompt door", async () => {
  const { ask, calls } = script(["versie 1", "versie 2"], ["OORDEEL: AANPASSEN\nVoeg stap 3 toe", "OORDEEL: GOED"]);
  const duo = await runDuo(make(), { ask });
  assert.equal(duo.state, "goed");
  assert.equal(duo.round, 2);
  assert.equal(calls.length, 4);
  assert.match(calls[2].messages[1].content, /Voeg stap 3 toe/);
  assert.match(calls[2].messages[1].content, /versie 1/);
  assert.match(calls[3].messages[1].content, /versie 2/);
});

test("na het maximum aantal rondes beslist de eigenaar, en verdergaan geeft nieuwe rondes", async () => {
  const duo = make({ maxRounds: 2 });
  const ask = async m => m === A ? "werk" : "OORDEEL: AANPASSEN\nNog eens";
  await runDuo(duo, { ask });
  assert.equal(duo.state, "wacht");
  assert.equal(duo.round, 2);
  await runDuo(duo, { ask });
  assert.equal(duo.round, 4);
});

test("zonder automatisch doorgaan wacht het duo en wordt de aangepaste prompt gebruikt", async () => {
  const { ask, calls } = script(["een", "twee"], ["OORDEEL: AANPASSEN\nOrigineel", "OORDEEL: GOED"]);
  const duo = await runDuo(make({ autoContinue: false }), { ask });
  assert.equal(duo.state, "wacht");
  duo.nextPrompt = "Mijn eigen prompt";
  await runDuo(duo, { ask });
  assert.match(calls[2].messages[1].content, /Mijn eigen prompt/);
  assert.doesNotMatch(calls[2].messages[1].content, /Origineel/);
  assert.equal(duo.state, "goed");
});

test("een onduidelijk of herhaald oordeel telt nooit als goedkeuring", async () => {
  assert.equal(parseVerdict("Ziet er GOED uit").verdict, "onduidelijk");
  assert.equal(parseVerdict("OORDEEL: GOED of OORDEEL: AANPASSEN").verdict, "onduidelijk");
  assert.equal(parseVerdict("**OORDEEL:** GOED").verdict, "goed");
  assert.deepEqual(parseVerdict("OORDEEL: AANPASSEN\nFout in zin 2"), { verdict: "aanpassen", feedback: "Fout in zin 2" });
  const duo = await runDuo(make(), { ask: async m => m === A ? "werk" : "Prima zo" });
  assert.equal(duo.state, "wacht");
});

test("stoppen, fouten en lege antwoorden laten een eerlijke status achter", async () => {
  let stop = false;
  const gestopt = await runDuo(make(), { ask: async () => { stop = true; return "werk"; }, shouldStop: () => stop });
  assert.equal(gestopt.state, "gestopt");
  assert.equal(gestopt.reviewerLog.length, 0);
  const fout = await runDuo(make(), { ask: async () => { throw new Error("Ollama draait niet"); } });
  assert.equal(fout.state, "fout");
  assert.match(fout.error, /Ollama draait niet/);
  const leeg = await runDuo(make(), { ask: async () => "  " });
  assert.match(leeg.error, /leeg antwoord/);
});

test("bijsturen gaat naar de werker en de controleur", () => {
  const duo = make();
  assert.equal(steerDuo(duo, "  "), false);
  assert.equal(steerDuo(duo, "Hou het onder 100 woorden"), true);
  assert.match(workerMessages(duo)[1].content, /onder 100 woorden/);
  assert.match(reviewerMessages(duo)[1].content, /onder 100 woorden/);
});

test("dezelfde AI kan zijn eigen werk niet controleren", () => {
  assert.throws(() => make({ reviewer: A }), /verschillende/);
  assert.throws(() => make({ task: " " }), /opdracht/);
});

test("berichten blijven onder de grens van de lokale aanroep", () => {
  const duo = make({ task: "x".repeat(20000) });
  duo.workerLog.push({ who: "werker", round: 1, text: "y".repeat(20000) });
  duo.nextPrompt = "z".repeat(20000);
  steerDuo(duo, "s".repeat(9000));
  for (const m of [...workerMessages(duo, { skills: "k".repeat(9000) }), ...reviewerMessages(duo)]) assert.ok(m.content.length <= 12000, String(m.content.length));
  const prompt = workerMessages(duo)[1].content;
  for (const kop of ["OPDRACHT:", "EXTRA AANWIJZINGEN", "JE VORIGE VERSIE:", "WAT DE CONTROLEUR VRAAGT:", "Geef de volledige verbeterde versie"]) assert.ok(prompt.includes(kop), kop);
});

test("duoMembers toont alleen AI's die nu werken, lokaal eerst", () => {
  const data = { preferences: { councilMembers: [{ provider: "groq", model: "m1" }, { provider: "mistral", model: "m2" }] } };
  const runtime = { providers: [{ id: "groq", has_key: true }, { id: "mistral", has_key: false }], models: { ollama: ["lokaal:7b"] }, cli: [{ tool: "claude", available: true }, { tool: "gemini", available: false }] };
  assert.deepEqual(duoMembers(data, runtime).map(m => m.id), ["ollama|lokaal:7b", "groq|m1", "cli|claude"]);
  assert.deepEqual(duoMembers({ preferences: {} }, {}), []);
});

test("na een herstart staat niets nog op bezig en de lijst blijft begrensd", () => {
  const data = {};
  for (let i = 0; i < MAX_DUOS + 5; i += 1) addDuo(data, make());
  assert.equal(data.duos.length, MAX_DUOS);
  data.duos[0].state = "werkt";
  recoverDuos(data);
  assert.equal(data.duos[0].state, "gestopt");
  assert.equal(duoSteps(data.duos[0]).length, 4);
});
