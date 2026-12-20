import test from "node:test";
import assert from "node:assert/strict";
import { BENCHMARK_TASKS, BENCHMARK_MAX_MODELS, scoreAnswer, summarizeModel, rankModels, bestModelFor, modelKey, benchmarkTargets } from "../src/benchmark-run.js";

const task = id => BENCHMARK_TASKS.find(t => t.id === id);

test("de controles herkennen goede en foute antwoorden", () => {
  assert.equal(scoreAnswer(task("nl"), "De hoofdstad van België is Brussel.").ok, true);
  assert.equal(scoreAnswer(task("nl"), "Antwerpen").ok, false);
  assert.equal(scoreAnswer(task("reken"), "391").ok, true);
  assert.equal(scoreAnswer(task("reken"), "390").ok, false);
  assert.equal(scoreAnswer(task("json"), '{"ok": true, "n": 3}').ok, true);
  assert.equal(scoreAnswer(task("json"), '```json\n{"ok": true, "n": 3}\n```').ok, true);
  assert.equal(scoreAnswer(task("json"), '{"ok": false, "n": 3}').ok, false);
  assert.equal(scoreAnswer(task("code"), "function som(a, b) { return a + b; }").ok, true);
  assert.equal(scoreAnswer(task("code"), "function som(a, b) { return a - b; }").ok, false);
});

test("een kapotte controle telt als niet geslaagd", () => {
  const broken = { id: "x", check: () => { throw new Error("kapot"); } };
  assert.deepEqual(scoreAnswer(broken, "iets", 12), { id: "x", ok: false, ms: 12 });
  assert.equal(scoreAnswer(null, "iets").ok, false);
});

test("summarizeModel geeft score en gemiddelde tijd", () => {
  const s = summarizeModel([{ ok: true, ms: 100 }, { ok: false, ms: 300 }, { ok: true, ms: 0 }]);
  assert.equal(s.passed, 2);
  assert.equal(s.total, 3);
  assert.equal(s.score, 67);
  assert.equal(s.avgMs, 200);
  assert.deepEqual(summarizeModel([]), { passed: 0, total: 0, score: 0, avgMs: 0 });
});

test("rankModels sorteert op score en dan op snelheid", () => {
  const ranked = rankModels({
    "a|traag": { score: 90, avgMs: 900 },
    "b|snel": { score: 90, avgMs: 300 },
    "c|minder": { score: 50, avgMs: 100 },
    "d|kapot": { score: "x" },
  });
  assert.deepEqual(ranked.map(r => r.key), ["b|snel", "a|traag", "c|minder"]);
});

test("bestModelFor kiest het best gemeten model van een aanbieder", () => {
  const own = { [modelKey("groq", "m1")]: { score: 70, avgMs: 200 }, [modelKey("groq", "m2")]: { score: 90, avgMs: 500 }, [modelKey("gemini", "g1")]: { score: 99, avgMs: 100 } };
  assert.equal(bestModelFor("groq", ["m1", "m2", "m3"], own), "m2");
  assert.equal(bestModelFor("groq", ["m3"], own), "");
  assert.equal(bestModelFor("gemini", ["g1"], own), "g1");
});

test("benchmarkTargets neemt alleen verbonden aanbieders, max 3 modellen elk", () => {
  const providers = [{ id: "groq", has_key: true }, { id: "gemini", has_key: false }, { id: "mistral", has_key: true }];
  const models = { groq: ["a", "b", "c", "d"], gemini: ["x"], mistral: ["m1"] };
  assert.deepEqual(benchmarkTargets(providers, models), [{ provider: "groq", model: "a" }, { provider: "groq", model: "b" }, { provider: "groq", model: "c" }, { provider: "mistral", model: "m1" }]);
  assert.equal(benchmarkTargets(providers, models, 2).length, 2);
  assert.equal(BENCHMARK_MAX_MODELS >= 2, true);
});
