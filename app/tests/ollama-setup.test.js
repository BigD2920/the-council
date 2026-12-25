import test from "node:test";
import assert from "node:assert/strict";
import {
  OLLAMA_DOWNLOAD_URL,
  OLLAMA_WINGET_ID,
  bindConnections,
  connectionsView,
  createRuntime,
  ollamaSetupState,
  confirmOllamaInstall,
  installOllamaAction,
  startOllamaAction,
} from "../src/connections.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function runtimeOllama(status, models = []) {
  const rt = createRuntime();
  rt.loaded = true;
  rt.aiSelected = "ollama";
  rt.providers = models.length ? [{ id: "ollama", label: "Ollama (lokaal)", has_key: true }] : [];
  rt.cli = [];
  rt.ollamaStatus = status;
  rt.ollamaRunning = status?.state === "running";
  rt.models.ollama = models;
  return rt;
}

test("ollamaSetupState en connectionsView onderscheiden alle drie toestanden", () => {
  const data = { preferences: {} };

  const notInstalled = runtimeOllama({
    state: "not_installed",
    installed: false,
    running: false,
    winget_id: OLLAMA_WINGET_ID,
    download_url: OLLAMA_DOWNLOAD_URL,
    size_note: "ca. 0,7–1 GB download · minstens 4 GB vrije schijfruimte nodig",
  });
  assert.equal(ollamaSetupState(notInstalled), "not_installed");
  const htmlNot = connectionsView(data, notInstalled, esc);
  assert.match(htmlNot, /niet geïnstalleerd/);
  assert.match(htmlNot, /0,7–1 GB download/);
  assert.match(htmlNot, /data-ollama-install/);
  assert.match(htmlNot, /https:\/\/ollama\.com\/download\/windows/);
  assert.doesNotMatch(htmlNot, /data-ollama-start/);

  const stopped = runtimeOllama({
    state: "installed_stopped",
    installed: true,
    running: false,
    download_url: OLLAMA_DOWNLOAD_URL,
  });
  assert.equal(ollamaSetupState(stopped), "installed_stopped");
  const htmlStopped = connectionsView(data, stopped, esc);
  assert.match(htmlStopped, /niet actief/);
  assert.match(htmlStopped, /data-ollama-start/);
  assert.doesNotMatch(htmlStopped, /data-ollama-install/);

  const running = runtimeOllama({ state: "running", installed: true, running: true }, ["llama3.2:3b"]);
  assert.equal(ollamaSetupState(running), "running");
  const htmlRunning = connectionsView(data, running, esc);
  assert.match(htmlRunning, /Ollama draait op deze pc/);
  assert.match(htmlRunning, /actief/);
  assert.match(htmlRunning, /llama3\.2:3b/);
});

test("zonder bevestiging start installOllamaAction niets en roept invoke niet aan", async () => {
  const calls = [];
  const invoke = async cmd => { calls.push(cmd); return { state: "running" }; };
  const rt = runtimeOllama({ state: "not_installed" });

  assert.equal(await confirmOllamaInstall(rt.ollamaStatus, null), false);
  assert.equal(await confirmOllamaInstall(rt.ollamaStatus, async () => false), false);
  assert.equal(await confirmOllamaInstall(rt.ollamaStatus, async () => { throw new Error("dialoog kapot"); }), false);

  const r1 = await installOllamaAction({ runtime: rt, invoke, confirmFn: async () => false });
  assert.deepEqual(r1, { state: "cancelled" });
  const r2 = await installOllamaAction({ runtime: rt, invoke, confirmFn: null });
  assert.deepEqual(r2, { state: "cancelled" });
  assert.deepEqual(calls, []);
});

test("installOllamaAction installeert na bevestiging zonder vrije argumenten en toont downloadlink bij fout", async () => {
  const calls = [];
  const logs = [];
  const rt = runtimeOllama({ state: "not_installed" });
  const invokeOk = async (cmd, args) => {
    calls.push([cmd, args]);
    if (cmd === "ollama_install") return { state: "running", installed: true, running: true };
    if (cmd === "ollama_status") return { state: "running", installed: true, running: true };
    if (cmd === "ollama_list_models") return [{ name: "llama3.2:3b" }];
    throw new Error("onverwacht: " + cmd);
  };
  let asked = "";
  const r = await installOllamaAction({
    runtime: rt,
    invoke: invokeOk,
    addLog: m => logs.push(m),
    rerender: () => {},
    confirmFn: async msg => { asked = msg; return true; },
  });
  assert.match(asked, /Ollama\.Ollama/);
  assert.match(asked, /GB/);
  assert.equal(r.state, "installed");
  assert.deepEqual(calls[0], ["ollama_install", undefined]);
  assert.equal(rt.ollamaRunning, true);
  assert.deepEqual(rt.models.ollama, ["llama3.2:3b"]);
  assert.match(logs.join("\n"), /geïnstalleerd/);

  const rtFail = runtimeOllama({ state: "not_installed" });
  const rFail = await installOllamaAction({
    runtime: rtFail,
    invoke: async () => { throw new Error("winget niet gevonden"); },
    addLog: () => {},
    rerender: () => {},
    confirmFn: async () => true,
  });
  assert.equal(rFail.state, "error");
  assert.equal(rtFail.results.ollama.ok, false);
  assert.match(rtFail.results.ollama.text, /https:\/\/ollama\.com\/download\/windows/);
});

test("startOllamaAction start een gestopte Ollama en laadt modellen", async () => {
  const calls = [];
  const rt = runtimeOllama({ state: "installed_stopped", installed: true, running: false });
  const res = await startOllamaAction({
    runtime: rt,
    invoke: async cmd => {
      calls.push(cmd);
      if (cmd === "ollama_start") return { state: "running", installed: true, running: true };
      if (cmd === "ollama_status") return { state: "running", installed: true, running: true };
      if (cmd === "ollama_list_models") return [{ name: "qwen3:4b" }];
      throw new Error("onverwacht: " + cmd);
    },
    addLog: () => {},
    rerender: () => {},
  });
  assert.equal(res.state, "running");
  assert.equal(calls[0], "ollama_start");
  assert.equal(rt.ollamaRunning, true);
  assert.deepEqual(rt.models.ollama, ["qwen3:4b"]);

  const rtErr = runtimeOllama({ state: "installed_stopped", installed: true, running: false });
  const resErr = await startOllamaAction({
    runtime: rtErr,
    invoke: async () => { throw new Error("Kon Ollama niet starten"); },
    addLog: () => {},
    rerender: () => {},
  });
  assert.equal(resErr.state, "error");
  assert.equal(rtErr.results.ollama.ok, false);
  assert.match(rtErr.results.ollama.text, /Kon Ollama niet starten/);
});

test("mislukte ollama_status herhaalt niet eindeloos bij rerender, wel na klik op Opnieuw zoeken", async () => {
  const prevDoc = globalThis.document;
  const scanBtn = { onclick: null };
  globalThis.document = {
    querySelector: () => null,
    querySelectorAll: sel => (sel === "[data-ollama-scan]" ? [scanBtn] : []),
  };
  try {
    const rt = createRuntime();
    rt.loaded = true;
    rt.aiUpdates.loaded = true;
    rt.ollamaRunning = false;
    let statusCalls = 0;
    let rerenders = 0;
    const invoke = async cmd => {
      if (cmd === "ollama_status") {
        statusCalls++;
        throw new Error("ollama_status tijdelijk onbereikbaar");
      }
      if (cmd === "provider_list" || cmd === "cli_status") return [];
      if (cmd === "ollama_list_models") throw new Error("niet actief");
      return null;
    };
    const data = { preferences: {} };
    const rerender = () => {
      rerenders++;
      if (rerenders > 10) throw new Error("eindeloze rerender-lus gedetecteerd");
      bindConnections({ getData: () => data, runtime: rt, invoke, save: () => {}, addLog: () => {}, rerender });
    };

    bindConnections({ getData: () => data, runtime: rt, invoke, save: () => {}, addLog: () => {}, rerender });
    await new Promise(r => setTimeout(r, 30));

    assert.equal(statusCalls, 1, "mislukte ollama_status mag slechts één keer automatisch lopen");
    assert.equal(rt.ollamaStatusFailed, true);
    assert.equal(rt.ollamaStatusChecked, true);

    // Extra rerender mag geen nieuwe controle starten.
    rerender();
    await new Promise(r => setTimeout(r, 30));
    assert.equal(statusCalls, 1, "extra rerender mag geen herhaling starten na mislukte controle");

    // Klik op Opnieuw zoeken start wél precies één nieuwe poging.
    assert.equal(typeof scanBtn.onclick, "function");
    scanBtn.onclick();
    await new Promise(r => setTimeout(r, 30));
    assert.equal(statusCalls, 2, "Opnieuw zoeken moet precies één nieuwe statuscontrole starten");
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
});
