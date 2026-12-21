import test from "node:test";
import assert from "node:assert/strict";
import {
  createRuntime,
  normalizeAiTool,
  aiUpdatesSummary,
  aiUpdatesView,
  refreshAiTools,
  applyAiUpdateResult,
  updateAllAiTools,
  updateOneAiTool,
} from "../src/connections.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const tool = (over = {}) => ({ id: "claude", label: "Claude Code", current: "2.1.353", latest: "2.1.360", state: "outdated", source: "eigen updater", can_update: true, note: "", error: "", updatedTo: null, ...over });

test("toolstatus uit de backend wordt streng genormaliseerd", () => {
  const ok = normalizeAiTool({ id: "commandcode", label: "Command Code", current: "1.100.0", latest: "1.100.1", state: "outdated", source: "npm", can_update: true, note: "x".repeat(400) });
  assert.equal(ok.id, "commandcode");
  assert.equal(ok.state, "outdated");
  assert.equal(ok.can_update, true);
  assert.equal(ok.note.length, 300);
  assert.equal(normalizeAiTool({ id: "claude", label: "Claude Code", current: "<script>", latest: "1.0.0", state: "outdated", can_update: true }).current, null);
  assert.equal(normalizeAiTool({ id: "claude", label: "Claude Code", state: "iets", can_update: "ja" }).state, "unknown");
  assert.equal(normalizeAiTool({ id: "claude", label: "Claude Code", state: "outdated", can_update: "ja" }).can_update, false);
  assert.equal(normalizeAiTool({ id: "rm -rf", label: "X" }), null);
  assert.equal(normalizeAiTool({ id: "claude", label: "" }), null);
  assert.equal(normalizeAiTool(null), null);
});

test("paneel toont huidige → nieuwe versie, voortgang en één knop voor alles", () => {
  const runtime = createRuntime();
  runtime.aiUpdates.loaded = true;
  runtime.aiUpdates.items = [
    tool(),
    tool({ id: "gemini", label: "Gemini CLI", current: "0.74.1", latest: "0.74.1", state: "current", source: "npm" }),
  ];
  const html = aiUpdatesView(runtime.aiUpdates, esc);
  assert.ok(html.includes("AI-programma's bijwerken"));
  assert.ok(html.includes("1 update beschikbaar"));
  assert.ok(html.includes("v2.1.353 → v2.1.360"));
  assert.ok(html.includes("v0.74.1 → v0.74.1"));
  assert.ok(html.includes("✓ nieuwste"));
  assert.ok(html.includes("Alles bijwerken"));
  assert.equal(/id="ai-upd-all"[^>]*disabled/.test(html), false, "knop is actief zodra er een update is");
  assert.ok(html.includes(`data-ai-upd="claude"`));
  assert.equal(/data-ai-upd="claude"[^>]*disabled/.test(html), false);
  assert.equal(/data-ai-upd="gemini"[^>]*disabled/.test(html), true, "bijgewerkte tools hebben geen actieve knop");
  assert.ok(/data-ai-upd="claude"[^>]*>Bijwerken</.test(html));
});

test("paneel is eerlijk bij onbekende versies, fouten en escapet notities", () => {
  const runtime = createRuntime();
  runtime.aiUpdates.loaded = true;
  runtime.aiUpdates.items = [
    tool({ state: "unknown", current: null, latest: null, note: "<img src=x onerror=alert(1)>" }),
  ];
  const html = aiUpdatesView(runtime.aiUpdates, esc);
  assert.equal(html.includes("<img src=x"), false);
  assert.ok(html.includes("&lt;img src=x"));
  assert.ok(html.includes("huidige versie onbekend → nieuwste versie onbekend"));
  assert.ok(html.includes("versie onbekend"));
  assert.ok(html.includes("id=\"ai-upd-all\" disabled"), "geen updates betekent geen actieve alles-knop");

  runtime.aiUpdates.items = [tool({ error: "npm-registry niet bereikbaar" })];
  runtime.aiUpdates.error = "Controleren mislukt: <b>stuk</b>";
  const withError = aiUpdatesView(runtime.aiUpdates, esc);
  assert.ok(withError.includes("npm-registry niet bereikbaar"));
  assert.equal(withError.includes("<b>stuk</b>"), false);
  assert.ok(withError.includes("&lt;b&gt;stuk&lt;/b&gt;"));
});

test("voortgang van 'alles bijwerken' toont teller en hooguit 100%", () => {
  const runtime = createRuntime();
  runtime.aiUpdates.loaded = true;
  runtime.aiUpdates.busy = true;
  runtime.aiUpdates.running = "claude";
  runtime.aiUpdates.progress = { done: 1, total: 3 };
  runtime.aiUpdates.items = [tool(), tool({ id: "codex", label: "Codex" })];
  const html = aiUpdatesView(runtime.aiUpdates, esc);
  assert.ok(html.includes("Bijwerken… 1/3 · Claude Code"));
  assert.ok(html.includes("width:50%"), "1 afgerond + 1 lopend van 3");
  assert.ok(html.includes("Bezig…"));
  assert.equal(aiUpdatesSummary(runtime.aiUpdates), "Bijwerken… 1/3 · Claude Code");
});

test("samenvatting vertelt hoeveel AI-programma's bijgewerkt kunnen worden", () => {
  const runtime = createRuntime();
  assert.equal(aiUpdatesSummary(runtime.aiUpdates), "AI-programma's worden gecontroleerd…");
  runtime.aiUpdates.loaded = true;
  runtime.aiUpdates.checking = true;
  assert.equal(aiUpdatesSummary(runtime.aiUpdates), "Controleren op nieuwe versies…");
  runtime.aiUpdates.checking = false;
  runtime.aiUpdates.items = [tool(), tool({ id: "gemini", state: "current" })];
  assert.equal(aiUpdatesSummary(runtime.aiUpdates), "1 van 2 AI-programma('s) kan bijgewerkt worden.");
  runtime.aiUpdates.items = [tool({ state: "current" })];
  assert.equal(aiUpdatesSummary(runtime.aiUpdates), "Alle 1 gevonden AI-programma's zijn bij.");
  runtime.aiUpdates.items = [];
  assert.equal(aiUpdatesSummary(runtime.aiUpdates), "Geen bekende AI-programma's op deze pc gevonden.");
  runtime.aiUpdates.error = "timeout";
  assert.equal(aiUpdatesSummary(runtime.aiUpdates), "Controleren mislukt.");
});

test("status ophalen normaliseert antwoorden en vangt fouten", async () => {
  const runtime = createRuntime();
  const seen = [];
  await refreshAiTools(runtime, async (cmd) => {
    seen.push(cmd);
    return [
      { id: "claude", label: "Claude Code", current: "2.1.353", latest: "2.1.360", state: "outdated", source: "eigen updater", can_update: true },
      { id: "kapot", label: "" },
    ];
  });
  assert.deepEqual(seen, ["ai_tools_status"]);
  assert.equal(runtime.aiUpdates.loaded, true);
  assert.equal(runtime.aiUpdates.checking, false);
  assert.equal(runtime.aiUpdates.items.length, 1);
  assert.equal(runtime.aiUpdates.items[0].id, "claude");
  assert.equal(runtime.aiUpdates.error, "");

  const failing = createRuntime();
  await refreshAiTools(failing, async () => { throw new Error("registry plat"); });
  assert.equal(failing.aiUpdates.loaded, true);
  assert.equal(failing.aiUpdates.checking, false);
  assert.ok(failing.aiUpdates.error.includes("registry plat"));
  assert.deepEqual(failing.aiUpdates.items, []);
});

test("update-antwoord telt alleen een teruggelezen versie als resultaat", () => {
  const item = { current: "1.0.0", latest: "1.1.0", state: "outdated", note: "", updatedTo: null };
  applyAiUpdateResult(item, { from: "1.0.0", to: "1.1.0" });
  assert.equal(item.current, "1.1.0");
  assert.equal(item.state, "current");
  assert.equal(item.updatedTo, "1.1.0");

  const unread = { current: "1.0.0", latest: "1.1.0", state: "outdated", note: "", updatedTo: null };
  applyAiUpdateResult(unread, { from: "1.0.0", to: "" });
  assert.equal(unread.state, "unknown");
  assert.equal(unread.updatedTo, null);
  assert.ok(unread.note.includes("kon niet worden gelezen"));

  const noLatest = { current: "1.0.0", latest: null, state: "unknown", note: "", updatedTo: null };
  applyAiUpdateResult(noLatest, { from: "1.0.0", to: "1.1.0" });
  assert.equal(noLatest.current, "1.1.0");
  assert.equal(noLatest.state, "unknown", "zonder bekende nieuwste versie niet claimen dat iets bij is");
});

test("alles bijwerken: alleen verouderde tools, na elkaar, en een fout stopt de rest niet", async () => {
  const runtime = createRuntime();
  runtime.aiUpdates.loaded = true;
  runtime.aiUpdates.items = [
    tool(),
    tool({ id: "gemini", label: "Gemini CLI", current: "0.74.1", latest: "0.74.1", state: "current", source: "npm" }),
    tool({ id: "commandcode", label: "Command Code", current: "1.100.0", latest: "1.100.1", state: "outdated", source: "npm" }),
    tool({ id: "codex", label: "Codex", current: "0.179.0", latest: "0.180.0", state: "outdated", can_update: false }),
  ];
  const calls = [];
  const logs = [];
  let inflight = 0, maxInflight = 0;
  const invoke = async (cmd, args) => {
    calls.push([cmd, args]);
    inflight++;
    maxInflight = Math.max(maxInflight, inflight);
    await Promise.resolve();
    inflight--;
    if (args.toolId === "claude") return { id: "claude", from: "2.1.353", to: "2.1.360", message: "ok" };
    if (args.toolId === "commandcode") throw new Error("npm install faalde");
    throw new Error("mag niet aangeroepen worden");
  };
  const result = await updateAllAiTools({ runtime, invoke, addLog: line => logs.push(line), rerender: () => {} });
  assert.deepEqual(calls, [
    ["ai_tool_update", { toolId: "claude" }],
    ["ai_tool_update", { toolId: "commandcode" }],
  ]);
  assert.equal(maxInflight, 1, "npm-globale installaties lopen nooit parallel");
  assert.deepEqual(result, { ok: 1, failed: 1 });
  const [claude, gemini, commandcode, codex] = runtime.aiUpdates.items;
  assert.equal(claude.state, "current");
  assert.equal(claude.current, "2.1.360");
  assert.equal(gemini.state, "current");
  assert.equal(commandcode.state, "outdated");
  assert.ok(commandcode.error.includes("npm install faalde"));
  assert.equal(codex.error, "", "tool zonder automatische updater wordt overgeslagen");
  assert.equal(runtime.aiUpdates.busy, false);
  assert.equal(runtime.aiUpdates.running, "");
  assert.ok(runtime.aiUpdates.summary.includes("1 bijgewerkt, 1 mislukt"));
  assert.ok(logs.some(line => line.includes("Claude Code") && line.includes("2.1.360")));
  assert.ok(logs.some(line => line.includes("mislukt") && line.includes("Command Code")));
});

test("één tool bijwerken gebruikt het vaste id en weigert onbekende of niet-updatebare tools", async () => {
  const runtime = createRuntime();
  runtime.aiUpdates.loaded = true;
  runtime.aiUpdates.items = [tool(), tool({ id: "gemini", label: "Gemini CLI", state: "outdated", can_update: false })];
  const calls = [];
  const result = await updateOneAiTool({
    runtime,
    invoke: async (cmd, args) => { calls.push([cmd, args]); return { id: args.toolId, from: "2.1.353", to: "2.1.360", message: "ok" }; },
    addLog: () => {},
    rerender: () => {},
    id: "claude",
  });
  assert.deepEqual(calls, [["ai_tool_update", { toolId: "claude" }]]);
  assert.equal(result.ok, true);
  assert.equal(runtime.aiUpdates.items[0].state, "current");
  assert.equal(runtime.aiUpdates.busy, false);

  const refused = await updateOneAiTool({ runtime, invoke: async () => { throw new Error("mag niet"); }, addLog: () => {}, rerender: () => {}, id: "gemini" });
  assert.equal(refused.ok, false);
  assert.equal(calls.length, 1, "niet-updatebare tool bereikt de backend nooit");
  const unknown = await updateOneAiTool({ runtime, invoke: async () => { throw new Error("mag niet"); }, addLog: () => {}, rerender: () => {}, id: "rm -rf" });
  assert.equal(unknown.ok, false);
});

test("fout bij één tool laat de oude versie staan en toont de fout", async () => {
  const runtime = createRuntime();
  runtime.aiUpdates.loaded = true;
  runtime.aiUpdates.items = [tool()];
  const result = await updateOneAiTool({
    runtime,
    invoke: async () => { throw new Error("Registry niet bereikbaar"); },
    addLog: () => {},
    rerender: () => {},
    id: "claude",
  });
  assert.equal(result.ok, false);
  assert.equal(runtime.aiUpdates.items[0].current, "2.1.353");
  assert.equal(runtime.aiUpdates.items[0].state, "outdated");
  assert.ok(runtime.aiUpdates.items[0].error.includes("Registry niet bereikbaar"));
  assert.equal(runtime.aiUpdates.busy, false);
});
