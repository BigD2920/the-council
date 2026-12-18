import test from "node:test";
import assert from "node:assert/strict";
import { CLOUD_PROVIDERS, ensureConnectionPrefs, isValidModelName, pickDefaultModel, looksLikeKey, connectionsView, createRuntime } from "../src/connections.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

test("connection prefs are normalised and never hold keys", () => {
  const data = { preferences: { connections: { groq: { model: "llama-3.3-70b-versatile", key: "secret" }, openrouter: { model: "openai/gpt-4o" }, evil: {} } } };
  const prefs = ensureConnectionPrefs(data);
  const expected = CLOUD_PROVIDERS.filter(p => !p.retired).map(p => p.id).sort();
  assert.deepEqual(Object.keys(prefs).sort(), expected);
  assert.equal(prefs.groq.model, "llama-3.3-70b-versatile");
  assert.equal(prefs.openrouter.model, "", "paid OpenRouter model is dropped");
  assert.equal(JSON.stringify(data).includes("secret"), false);
});

test("missing or corrupt prefs fall back to empty models", () => {
  for (const bad of [undefined, null, [], "x", 5]) {
    const data = { preferences: { connections: bad } };
    const prefs = ensureConnectionPrefs(data);
    assert.equal(prefs.gemini.model, "");
  }
  const noPrefs = {};
  ensureConnectionPrefs(noPrefs);
  assert.ok(noPrefs.preferences.connections.groq);
});

test("model names are validated and OpenRouter is free-only", () => {
  assert.equal(isValidModelName("openrouter", "deepseek/deepseek-r1:free"), true);
  assert.equal(isValidModelName("openrouter", "openai/gpt-4o"), false);
  assert.equal(isValidModelName("groq", "llama-3.3-70b-versatile"), true);
  assert.equal(isValidModelName("groq", "bad model"), false);
  assert.equal(isValidModelName("groq", "<script>"), false);
});

test("default model prefers current, then preferred list, then first", () => {
  assert.equal(pickDefaultModel("groq", ["a", "b"], "b"), "b");
  assert.equal(pickDefaultModel("groq", ["a", "llama-3.3-70b-versatile"], "gone"), "llama-3.3-70b-versatile");
  assert.equal(pickDefaultModel("groq", ["z", "y"]), "z");
  assert.equal(pickDefaultModel("groq", []), "");
});

test("key shape check matches the Rust validation", () => {
  assert.equal(looksLikeKey("gsk_abcdefghijklmnop1234"), true);
  assert.equal(looksLikeKey("short"), false);
  assert.equal(looksLikeKey("with spaces in the middle 12345"), false);
});

test("view escapes model names and results", () => {
  const data = { preferences: {} };
  const runtime = createRuntime();
  runtime.loaded = true;
  runtime.providers = [{ id: "groq", label: "Groq", has_key: true }];
  runtime.models.groq = ["llama-3.3-70b-versatile"];
  runtime.results.groq = { ok: false, text: "<img src=x onerror=alert(1)>" };
  const html = connectionsView(data, runtime, esc);
  assert.equal(html.includes("<img src=x"), false);
  assert.ok(html.includes("&lt;img"));
  assert.ok(html.includes("sleutel bewaard"));
  assert.ok(html.includes("Claude Code"));
});

test("normalising twice keeps the same objects (handlers may hold references)", () => {
  const data = { preferences: {} };
  const first = ensureConnectionPrefs(data);
  const groq = first.groq;
  groq.model = "llama-3.3-70b-versatile";
  const second = ensureConnectionPrefs(data);
  assert.equal(second, first);
  assert.equal(second.groq, groq);
  assert.equal(data.preferences.connections.groq.model, "llama-3.3-70b-versatile");
});

import { classifyModel, blocCoverage, BLOCS } from "../src/connections.js";

test("models are classified into the four seat blocs", () => {
  assert.deepEqual(BLOCS, ["Europa", "Azië", "Andere regio's", "Amerika's"]);
  assert.equal(classifyModel("mistralai/mistral-small-3.2-24b-instruct:free"), "Europa");
  assert.equal(classifyModel("qwen/qwen3-32b"), "Azië");
  assert.equal(classifyModel("deepseek-r1-distill-llama-70b"), "Azië");
  assert.equal(classifyModel("moonshotai/kimi-k2-instruct"), "Azië");
  assert.equal(classifyModel("tiiuae/falcon-h1"), "Andere regio's");
  assert.equal(classifyModel("llama-3.3-70b-versatile"), "Amerika's");
  assert.equal(classifyModel("models/gemini-2.5-flash"), "Amerika's");
  assert.equal(classifyModel("openai/gpt-oss-120b"), "Amerika's");
  assert.equal(classifyModel("something-new"), "Onbekend");
});

test("coverage counts loaded models and found programs per bloc", () => {
  const cov = blocCoverage({ models: { groq: ["llama-3.3-70b-versatile", "qwen/qwen3-32b"], openrouter: ["mistralai/x:free"] }, cli: [{ tool: "claude", available: true }, { tool: "gemini", available: false }] });
  assert.equal(cov["Amerika's"].length, 2);
  assert.equal(cov["Azië"].length, 1);
  assert.equal(cov["Europa"].length, 1);
  assert.equal(cov["Andere regio's"].length, 0);
});

import { isUsefulModel } from "../src/connections.js";
test("noise models are hidden from lists", () => {
  for (const id of ["gemini-2.5-computer-use-preview-10-2025", "gemini-2.5-flash-lite", "gemini-3-flash-preview", "gemini-2.0-flash-001", "gemini-robotics-er-2-preview", "gemini-nano-banana-3", "gemini-transcribe-1", "gemini-omni-1.2-flash", "whisper-large-v3"])
    assert.equal(isUsefulModel(id), false, id);
  for (const id of ["gemini-flash-latest", "gemini-pro-latest", "gemini-2.5-flash", "gemini-3.8-flash", "llama-3.3-70b-versatile", "deepseek/deepseek-r1:free", "qwen/qwen3-32b"])
    assert.equal(isUsefulModel(id), true, id);
});

import { refreshConnections as refreshForTimeout } from "../src/connections.js";
test("refreshConnections blijft niet hangen als een controle nooit antwoordt", async () => {
  const rt = {};
  const invoke = cmd => cmd === "cli_status" ? new Promise(() => {}) : Promise.resolve([{ id: "gemini", has_key: true }]);
  await refreshForTimeout(rt, invoke, 50);
  assert.equal(rt.loaded, true);
  assert.equal(rt.providers[0].has_key, true);
  assert.match(rt.loadError, /CLI zoeken/);
});

import { categorizeProviderError, providerActionableMessage, recordProviderFailure, recordProviderSuccess, providerFailureState } from "../src/connections.js";

test("categorizeProviderError herkent foutcategorieën", () => {
  assert.equal(categorizeProviderError({ message: "De gratis limiet van Groq is bereikt" }), "quota");
  assert.equal(categorizeProviderError({ message: "Groq weigert de API-sleutel" }), "auth");
  assert.equal(categorizeProviderError({ message: "biedt dit model niet met je (gratis) sleutel" }), "model");
  assert.equal(categorizeProviderError({ message: "heeft een storing (HTTP 503)" }), "server");
  assert.equal(categorizeProviderError({ message: "is niet bereikbaar" }), "network");
  assert.equal(categorizeProviderError({ message: "iets onbekends" }), "other");
});

test("providerActionableMessage geeft actieve Nederlandse boodschap", () => {
  const quota = providerActionableMessage("groq", "llama-3.3-70b-versatile", { message: "limiet bereikt" });
  assert.ok(quota.includes("limiet"));
  assert.ok(quota.includes("llama-3.3-70b-versatile"));
  assert.ok(quota.includes("aanbieder"));
  const auth = providerActionableMessage("mistral", "mistral-small-latest", { message: "sleutel" });
  assert.ok(auth.includes("sleutel"));
  assert.ok(auth.includes("mistral-small-latest"));
  const net = providerActionableMessage("openrouter", "x:free", { message: "niet bereikbaar" });
  assert.ok(net.includes("niet bereikbaar"));
});

test("recordProviderFailure bouwt degradatie op en is na 2x degraded", () => {
  const rt = createRuntime();
  const e1 = recordProviderFailure(rt, "groq", "llama", { message: "limiet" });
  assert.equal(e1.consecutiveFailures, 1);
  assert.equal(providerFailureState(rt, "groq", "llama").degraded, false);
  const e2 = recordProviderFailure(rt, "groq", "llama", { message: "limiet" });
  assert.equal(e2.consecutiveFailures, 2);
  assert.equal(providerFailureState(rt, "groq", "llama").degraded, true);
  assert.equal(providerFailureState(rt, "gemini", "flash").degraded, false);
});

test("recordProviderSuccess wisst de foutstatus", () => {
  const rt = createRuntime();
  recordProviderFailure(rt, "groq", "llama", { message: "limiet" });
  recordProviderFailure(rt, "groq", "llama", { message: "limiet" });
  assert.equal(providerFailureState(rt, "groq", "llama").degraded, true);
  recordProviderSuccess(rt, "groq", "llama");
  assert.equal(providerFailureState(rt, "groq", "llama").degraded, false);
});
