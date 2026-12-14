import test from "node:test";
import assert from "node:assert/strict";
import { familyOf, availability, councilNeeds, filterFamilies, ensureObservatory, scanModels, FAMILIES } from "../src/observatory.js";

test("familyOf koppelt modellen aan familie, land en regio", () => {
  assert.equal(familyOf("gemini-flash-latest").id, "gemini");
  assert.equal(familyOf("mistralai/mistral-small-3.2-24b-instruct:free").country, "Frankrijk");
  assert.equal(familyOf("deepseek/deepseek-r1-distill-llama-70b:free").id, "deepseek");
  assert.equal(familyOf("nvidia/llama-3.1-nemotron-70b-instruct:free").id, "nemotron");
  assert.equal(familyOf("meta-llama/llama-3.3-70b-instruct:free").id, "llama");
  assert.equal(familyOf("openai/gpt-oss-120b").region, "Amerika's");
  assert.equal(familyOf("qwen/qwen3-32b").flag, "🇨🇳");
  assert.equal(familyOf("iets-onbekends"), null);
  for (const f of FAMILIES) assert.ok(f.plus.length && f.minus.length && f.tasks.length && f.flag, f.id);
});

test("councilNeeds telt regio's (5) en specialisten (3), Claude telt mee", () => {
  const data = { preferences: { councilMembers: [{ provider: "groq", model: "qwen/qwen3-32b" }, { provider: "gemini", model: "gemini-flash-latest" }], claudeRole: "eindantwoord" } };
  const n = councilNeeds(data, true);
  const r = Object.fromEntries(n.regions.map(x => [x.region, x]));
  assert.equal(r["Azië"].have, 1); assert.equal(r["Azië"].need, 4);
  assert.equal(r["Amerika's"].have, 2);
  assert.equal(r["Europa"].need, 5);
  const code = n.specialists.find(s => s.id === "code");
  assert.equal(code.have, 2); assert.equal(code.need, 1);
  assert.equal(councilNeeds({ preferences: { councilMembers: [], claudeRole: "uit" } }, true).regions[2].have, 0);
});

test("scan en filters", async () => {
  const data = {};
  const runtime = { providers: [], cli: [], models: {}, results: {}, busy: {} };
  const invoke = async (cmd, a) => cmd === "provider_list" ? [{ id: "groq", has_key: true }, { id: "openrouter", has_key: false }]
    : cmd === "cli_status" ? [{ tool: "claude", available: true }]
    : cmd === "cloud_list_models" ? ["llama-3.3-70b-versatile", "qwen/qwen3-32b", "whisper-large-v3", "mystery-1"] : null;
  const r = await scanModels(data, runtime, invoke);
  assert.equal(r.keys, 1); assert.equal(r.total, 3);
  const o = ensureObservatory(data);
  const av = availability(o);
  assert.equal(av.map.qwen.length, 1); assert.equal(av.unknown, 1); assert.equal(av.map.claude[0].cli, "claude");
  o.filters.country = "China"; o.filters.onlyAvailable = true;
  assert.deepEqual(filterFamilies(o, av).map(f => f.id), ["qwen"]);
  o.filters.country = ""; o.filters.task = "code"; o.filters.onlyAvailable = false;
  assert.ok(filterFamilies(o, av).every(f => f.tasks.includes("code")));
});

test("scores: elke familie heeft scores, topmodellen hoger, sorteren en minimum", async () => {
  const { SCORES, scoreOf } = await import("../src/observatory.js");
  for (const f of FAMILIES) assert.ok(SCORES[f.id], "scores voor " + f.id);
  assert.ok(scoreOf("claude") > scoreOf("olmo"));
  assert.equal(scoreOf("deepseek", "denken"), 90);
  const o = ensureObservatory({});
  const av = { map: Object.fromEntries(FAMILIES.map(f => [f.id, []])) };
  o.filters.sort = "code"; o.filters.minScore = 80;
  const ids = filterFamilies(o, av).map(f => f.id);
  assert.ok(ids.length && ids.every(id => scoreOf(id, "code") >= 80));
  assert.equal(ids[0], "claude");
});

test("autoArrange: per regio max 5, beste eerst, rest op de bank", async () => {
  const { autoArrange } = await import("../src/observatory.js");
  const data = { observatory: { models: {
    openrouter: ["mistralai/mistral-small:free", "deepseek/deepseek-r1:free", "qwen/qwen3-coder:free", "qwen/qwen3-235b:free", "z-ai/glm-4.5-air:free", "moonshotai/kimi-k2:free", "minimax/minimax-m1:free", "meta-llama/llama-3.3-70b-instruct:free"],
    gemini: ["gemini-flash-latest", "gemini-2.5-flash", "gemma-3-27b-it"] } } };
  const r = autoArrange(data);
  const prefs = data.preferences;
  const per = reg => prefs.councilMembers.filter(m => familyOf(m.model).region === reg).length;
  assert.equal(per("Azië"), 5); assert.equal(per("Europa"), 1); assert.ok(per("Amerika's") <= 5);
  assert.equal(r.missing["Andere regio's"], 5); assert.equal(r.missing["Europa"], 4);
  assert.equal(prefs.councilMembers.length + prefs.bench.length, 11);
  assert.ok(prefs.councilMembers.some(m => m.model === "gemini-flash-latest"), "-latest eerst");
  assert.equal(new Set(prefs.councilMembers.filter(m => familyOf(m.model).region === "Azië").map(m => familyOf(m.model).id)).size, 5, "eerst één per familie");
});

import { availability as availForLinked } from "../src/observatory.js";
test("availability telt raadsleden en Claude CLI mee zonder scan", () => {
  const { map } = availForLinked({ models: {} }, { councilMembers: [{ provider: "gemini", model: "gemini-flash-latest" }], bench: [] }, { cli: [{ tool: "claude", available: true }] });
  assert.equal(map.gemini.length, 1);
  assert.equal(map.claude[0].cli, "claude");
});

import { getRoutes } from "../src/observatory.js";
test("getRoutes geeft gratis bronnen per familie, alleen https", () => {
  const q = getRoutes("qwen", "Qwen");
  assert.ok(q.some(r => /groq/.test(r.url)) && q.some(r => /openrouter/.test(r.url)) && q.some(r => /ollama/.test(r.url)));
  assert.match(getRoutes("claude", "Claude")[0].url, /^https:\/\/code\.claude\.com/);
  for (const f of ["gemini", "mistral", "yandex"]) for (const r of getRoutes(f, f)) assert.match(r.url, /^https:\/\//);
});

import { LOCAL_PICKS, confidenceOf } from "../src/observatory.js";
import { classifyModel as classifyForNew, isValidModelName as validForNew } from "../src/connections.js";
test("nieuwe families en lokale downloads", () => {
  assert.equal(familyOf("hf.co/elyza/Llama-3-ELYZA-JP-8B-GGUF:latest")?.id, "elyza");
  assert.equal(familyOf("hf.co/yandex/YandexGPT-5-Lite-8B-instruct-GGUF:latest")?.id, "yandex");
  assert.equal(classifyForNew("hf.co/elyza/Llama-3-ELYZA-JP-8B-GGUF"), "Azië");
  assert.equal(classifyForNew("bielik-11b"), "Europa");
  for (const [id, tag] of Object.entries(LOCAL_PICKS)) {
    assert.ok(FAMILIES.some(f => f.id === id), id);
    assert.ok(validForNew("ollama", tag), tag);
  }
  assert.equal(confidenceOf("claude"), "hoog");
  assert.equal(confidenceOf("elyza"), "laag");
});
