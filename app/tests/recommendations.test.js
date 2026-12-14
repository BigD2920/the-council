import test from "node:test";
import assert from "node:assert/strict";
import { recommend, recommendedSet, TASKS } from "../src/recommendations.js";

const models = {
  gemini: ["gemini-flash-latest", "gemini-flash-lite-latest", "gemini-pro-latest", "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-pro", "gemini-3-pro", "gemini-3-pro-preview", "gemma-3-27b-it", "gemini-2.0-flash-001"],
  groq: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "qwen/qwen3-32b", "moonshotai/kimi-k2-instruct", "openai/gpt-oss-120b"],
  openrouter: ["deepseek/deepseek-r1:free", "mistralai/mistral-small-3.2-24b-instruct:free", "qwen/qwen3-coder:free"],
};

test("picks max 3 per task, newest stable version, no preview/lite", () => {
  const r = recommend(models, { claude: true });
  const think = r.find(t => t.id === "denken").found;
  assert.equal(think.length, 3);
  assert.equal(think[0].model, "Claude (premium)");
  assert.equal(think[1].model, "gemini-pro-latest");
  const fast = r.find(t => t.id === "snel").found.map(f => f.model);
  assert.deepEqual(fast, ["gemini-flash-latest", "gemini-2.5-flash", "llama-3.3-70b-versatile"]);
  for (const t of r) for (const f of t.found) assert.equal(/preview|lite|gemma|-001/.test(f.model), false, f.model);
  assert.equal(r.find(t => t.id === "europa").found[0].model, "mistralai/mistral-small-3.2-24b-instruct:free");
});

test("without loaded models only Claude is suggested; later-tasks stay empty", () => {
  const r = recommend({}, { claude: true });
  assert.equal(r.find(t => t.id === "code").found.length, 1);
  assert.equal(r.find(t => t.id === "spraak").found.length, 0);
  assert.equal(recommend({}, {}).every(t => t.found.length === 0), true);
});

test("star set contains provider|model keys", () => {
  const set = recommendedSet(models);
  assert.ok(set.has("gemini|gemini-flash-latest"));
  assert.equal(set.has("gemini|gemini-flash-lite-latest"), false);
  assert.equal(set.has("gemini|gemini-2.5-flash-lite"), false);
  assert.ok(TASKS.length >= 6);
});
