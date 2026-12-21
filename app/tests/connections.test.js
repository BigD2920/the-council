import test from "node:test";
import assert from "node:assert/strict";
import { CLOUD_PROVIDERS, ensureConnectionPrefs, isValidModelName, filterProviderModels, pickDefaultModel, looksLikeKey, connectionsView, createRuntime } from "../src/connections.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

test("connection prefs are normalised and never hold keys", () => {
  const data = { preferences: { connections: { groq: { model: "llama-3.3-70b-versatile", key: "secret" }, openrouter: { model: "openai/gpt-4o" }, evil: {} } } };
  const prefs = ensureConnectionPrefs(data);
  assert.deepEqual(Object.keys(prefs).sort(), CLOUD_PROVIDERS.map(p => p.id).sort());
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

test("OpenRouter houdt betaalde modellen buiten de lijst en de standaardkeuze", () => {
  const listed = ["openai/gpt-4o", "deepseek/deepseek-r1:free", "meta-llama/llama-3.3-70b-instruct:free", "whisper-large-v3"];
  assert.deepEqual(filterProviderModels("openrouter", listed), ["deepseek/deepseek-r1:free", "meta-llama/llama-3.3-70b-instruct:free"]);
  assert.deepEqual(filterProviderModels("openrouter", null), []);
  assert.equal(pickDefaultModel("openrouter", ["openai/gpt-4o", "deepseek/deepseek-r1:free"]), "deepseek/deepseek-r1:free", "betaald model mag nooit de standaard worden");
  assert.equal(pickDefaultModel("openrouter", ["openai/gpt-4o"]), "", "alleen betaalde modellen betekent geen standaardkeuze");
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

import { refreshConnections as refreshForTimeout, summarizeConnectionHealth, pruneUnavailableCouncilMembers, testAllConnectedProviders, quickAddProvider } from "../src/connections.js";
test("refreshConnections blijft niet hangen als een controle nooit antwoordt", async () => {
  const rt = {};
  const invoke = cmd => cmd === "cli_status" ? new Promise(() => {}) : Promise.resolve([{ id: "gemini", has_key: true }]);
  await refreshForTimeout(rt, invoke, 50);
  assert.equal(rt.loaded, true);
  assert.equal(rt.providers[0].has_key, true);
  assert.match(rt.loadError, /CLI zoeken/);
});

test("refreshConnections wist verouderde Ollama-modellen als Ollama niet meer draait", async () => {
  const rt = {};
  let up = true;
  const invoke = async cmd => {
    if (cmd === "provider_list") return [{ id: "groq", has_key: true }];
    if (cmd === "cli_status") return [];
    if (cmd === "ollama_list_models") {
      if (!up) throw new Error("Ollama offline");
      return [{ name: "llama3.1:8b" }];
    }
    return [];
  };
  await refreshForTimeout(rt, invoke, 200);
  assert.equal(rt.ollamaRunning, true);
  assert.deepEqual(rt.models.ollama, ["llama3.1:8b"]);
  assert.equal(rt.providers.find(p => p.id === "ollama")?.has_key, true);

  up = false;
  await refreshForTimeout(rt, invoke, 200);
  assert.equal(rt.ollamaRunning, false);
  assert.deepEqual(rt.models.ollama, []);
  assert.equal(rt.providers.some(p => p.id === "ollama"), false);
});

test("summarizeConnectionHealth & pruneUnavailableCouncilMembers verplaatsen onbereikbare leden veilig naar de reservebank", () => {
  const data = {
    preferences: {
      councilMembers: [
        { provider: "groq", model: "llama-3.3-70b-versatile" },
        { provider: "mistral", model: "mistral-small-latest" },
        { provider: "groq", model: "old-removed-model" },
      ],
      bench: [],
    },
  };
  const rt = createRuntime();
  rt.loaded = true;
  rt.providers = [{ id: "groq", has_key: true }, { id: "mistral", has_key: false }];
  rt.models = { groq: ["llama-3.3-70b-versatile"] };
  rt.cli = [{ tool: "claude", available: true }, { tool: "gemini", available: true }];

  const health = summarizeConnectionHealth(data, rt);
  assert.equal(health.connectedProviders, 1);
  assert.equal(health.totalModels, 1);
  assert.deepEqual(health.cliReady, ["Claude Code", "Gemini CLI"]);
  assert.equal(health.unavailableMembers.length, 2);

  const html = connectionsView(data, rt, esc);
  assert.match(html, /conn-test-all/);
  assert.match(html, /conn-prune-dead/);
  assert.match(html, /Claude Code ↔ Gemini CLI/);

  const res = pruneUnavailableCouncilMembers(data, rt);
  assert.equal(res.moved.length, 2);
  assert.equal(res.kept, 1);
  assert.deepEqual(data.preferences.councilMembers, [{ provider: "groq", model: "llama-3.3-70b-versatile" }]);
  assert.equal(data.preferences.bench.length, 2, "verplaatste leden blijven bewaard op de reservebank");

  // Succesvol geladen maar lege lijst moet een overgebleven oud model ook als onbereikbaar detecteren.
  rt.models.groq = [];
  rt.loadedProviders.groq = true;
  assert.equal(summarizeConnectionHealth(data, rt).unavailableMembers.length, 1);
});

test("testAllConnectedProviders test alleen aanbieders met sleutel en rapporteert samenvatting", async () => {
  const data = { preferences: {} };
  const rt = createRuntime();
  rt.loaded = true;
  rt.providers = [
    { id: "groq", has_key: true },
    { id: "mistral", has_key: true },
    { id: "openrouter", has_key: false },
  ];
  const called = [];
  const invoke = async (cmd, args) => {
    called.push(`${cmd}:${args.provider}`);
    if (cmd === "cloud_list_models" && args.provider === "groq") return ["llama-3.3-70b-versatile", "whisper-large-v3"];
    if (cmd === "cloud_list_models" && args.provider === "mistral") throw new Error("401 ongeldige sleutel");
    if (cmd === "cloud_chat") return "Ik ben Llama 3.3.";
    return [];
  };
  let saved = 0;
  const r = await testAllConnectedProviders({ getData: () => data, runtime: rt, invoke, save: () => { saved++; }, addLog() {}, rerender() {} });
  assert.equal(r.total, 2);
  assert.equal(r.ok, 1);
  assert.equal(r.failed, 1);
  assert.equal(saved, 1);
  assert.equal(called.some(c => c.includes("openrouter")), false, "aanbieders zonder sleutel worden nooit aangeroepen");
  assert.equal(rt.results.groq.ok, true);
  assert.equal(rt.results.mistral.ok, false);
  assert.equal(rt.batchSummary.ok, false);
  assert.match(rt.batchSummary.text, /1\/2 aanbieders geslaagd/);
});


test("AI-console toont elke AI met een eigen detailpaneel en één-klik-actie", () => {
  const data = { preferences: {} };
  const rt = createRuntime();
  rt.loaded = true;
  rt.providers = [];
  rt.cli = [];
  const html = connectionsView(data, rt, esc);
  assert.match(html, /data-ai-select="groq"/);
  assert.match(html, /data-ai-select="gemini"/);
  assert.doesNotMatch(html, /data-ai-select="github"/);
  assert.match(html, /data-ai-select="cli-claude"/);
  assert.match(html, /data-quick-add="groq"/);
  assert.match(html, /ai-key-input/);
  assert.match(html, /data-key-toggle="groq"/);
  assert.match(html, />Bewaren</);
  assert.match(html, /model-manual-groq/);
  rt.aiSelected = "gemini";
  assert.match(connectionsView(data, rt, esc), /Open Google AI Studio/);
  rt.aiSelected = "mistral";
  assert.match(connectionsView(data, rt, esc), /Open Mistral-sleutels/);
});

test("quickAddProvider regelt bewaren, laden, testen en toevoegen in één klik", async () => {
  const data = { preferences: {} };
  const rt = createRuntime();
  rt.loaded = true;
  rt.providers = [{ id: "groq", has_key: false }];
  const calls = [];
  const invoke = async (cmd, args) => {
    calls.push(cmd);
    if (cmd === "provider_save_key") { rt.providers = [{ id: "groq", has_key: true }]; return; }
    if (cmd === "provider_list") return rt.providers;
    if (cmd === "cli_status") return [];
    if (cmd === "ollama_list_models") throw new Error("offline");
    if (cmd === "cloud_list_models") return ["llama-3.3-70b-versatile", "whisper-large-v3"];
    if (cmd === "cloud_chat") return "Ik ben Llama 3.3.";
    return [];
  };
  let saved = 0;
  const logged = [];
  const res = await quickAddProvider({ getData: () => data, runtime: rt, invoke, save: () => saved++, addLog: m => logged.push(m), rerender() {} }, "groq", "gsk_abcdefghijklmnop1234");
  assert.equal(res.ok, true);
  assert.match(res.text, /toegevoegd aan je raad/);
  assert.deepEqual(data.preferences.councilMembers, [{ provider: "groq", model: "llama-3.3-70b-versatile" }]);
  assert.equal(data.preferences.connections.groq.model, "llama-3.3-70b-versatile");
  assert.deepEqual(calls, ["provider_save_key", "provider_list", "cli_status", "ollama_list_models", "cloud_list_models", "cloud_chat"]);
  assert.equal(saved, 1);
  assert.equal(logged.length, 1);
});

test("quickAddProvider weigert een ongeldige sleutel zonder iets op te slaan", async () => {
  let called = false;
  const res = await quickAddProvider({ getData: () => ({ preferences: {} }), runtime: createRuntime(), invoke: async () => { called = true; }, save() {}, addLog() {}, rerender() {} }, "groq", "kort");
  assert.equal(res.ok, false);
  assert.equal(called, false);
});

test("quickAddProvider meldt een fout en voegt dan geen lid toe", async () => {
  const data = { preferences: {} };
  const rt = createRuntime();
  rt.loaded = true;
  rt.providers = [{ id: "groq", has_key: true }];
  const invoke = async (cmd) => {
    if (cmd === "provider_list") return rt.providers;
    if (cmd === "cli_status") return [];
    if (cmd === "ollama_list_models") throw new Error("offline");
    if (cmd === "cloud_list_models") return ["llama-3.3-70b-versatile"];
    if (cmd === "cloud_chat") throw new Error("401 ongeldige sleutel");
    return [];
  };
  const res = await quickAddProvider({ getData: () => data, runtime: rt, invoke, save() {}, addLog() {}, rerender() {} }, "groq", "gsk_abcdefghijklmnop1234");
  assert.equal(res.ok, false);
  assert.match(res.text, /401/);
  assert.equal(data.preferences.councilMembers, undefined);
});

test("quickAddProvider gebruikt een handmatige model-ID als de lijst leeg is", async () => {
  const data = { preferences: {} };
  const rt = createRuntime();
  rt.loaded = true;
  rt.providers = [{ id: "groq", has_key: true }];
  const calls = [];
  const invoke = async (cmd) => {
    calls.push(cmd);
    if (cmd === "cloud_list_models") return [];
    if (cmd === "cloud_chat") return "Ik ben een eigen model.";
    return [];
  };
  const res = await quickAddProvider({ getData: () => data, runtime: rt, invoke, save() {}, addLog() {}, rerender() {} }, "groq", "", "mijn-eigen-model");
  assert.equal(res.ok, true);
  assert.equal(data.preferences.connections.groq.model, "mijn-eigen-model");
  assert.deepEqual(data.preferences.councilMembers, [{ provider: "groq", model: "mijn-eigen-model" }]);
  assert.deepEqual(calls, ["cloud_list_models", "cloud_chat"], "zonder nieuwe sleutel wordt de sleutel niet opnieuw bewaard");
});

test("quickAddProvider weigert een ongeldige model-ID en doet dan niets", async () => {
  let called = false;
  const res = await quickAddProvider({ getData: () => ({ preferences: {} }), runtime: createRuntime(), invoke: async () => { called = true; }, save() {}, addLog() {}, rerender() {} }, "groq", "gsk_abcdefghijklmnop1234", "model met spaties");
  assert.equal(res.ok, false);
  assert.equal(called, false);
});

test("quickAddProvider vraagt een sleutel als er nog geen bewaarde sleutel is", async () => {
  let called = false;
  const res = await quickAddProvider({ getData: () => ({ preferences: {} }), runtime: createRuntime(), invoke: async () => { called = true; }, save() {}, addLog() {}, rerender() {} }, "groq", "", "mijn-eigen-model");
  assert.equal(res.ok, false);
  assert.match(res.text, /Plak eerst je API-sleutel/);
  assert.equal(called, false);
});

test("CLI-detail biedt een native terminal-login aan", () => {
  const rt = createRuntime();
  rt.loaded = true; rt.providers = []; rt.cli = [];
  rt.aiSelected = "cli-gemini";
  const html = connectionsView({ preferences: {} }, rt, esc);
  assert.match(html, /Native sign-in/);
  assert.match(html, /data-copy-cmd="gemini"/);
});
