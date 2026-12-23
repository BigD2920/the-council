import test from "node:test";
import assert from "node:assert/strict";
import { addTask, processTasks, tasksPanel, markStuckTasks, VASTGELOPEN_MIN } from "../src/selfwork-ui.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("takenrij: goedgekeurde taak start en wordt klaar (wachtrij → gestart → klaar)", async () => {
  const data = {};
  addTask(data, "Voeg een regressietest toe");
  const calls = [];
  const invoke = async (cmd, a) => {
    calls.push(cmd);
    if (cmd === "self_status") return { git: true, gh: true, gh_authenticated: true, repo_write_access: true, claude: true };
    if (cmd === "self_work") return a.mode === "plan" ? "Plan: x" : "Klaar https://github.com/BigD2920/the-council/pull/99";
    return "ok";
  };
  const ctx = { getData: () => data, rt: {}, invoke, save() {}, addLog() {}, rerender() {} };
  await processTasks(ctx);
  assert.equal(data.selfTasks[0].state, "wacht", "nieuw wordt eerst gepland en wacht op goedkeuring");
  data.selfTasks[0].state = "goedgekeurd";
  await processTasks(ctx);
  assert.equal(data.selfTasks[0].state, "klaar", "goedgekeurde taak wordt uitgevoerd en is klaar");
  assert.match(data.selfTasks[0].output || "", /pull\/99/);
  assert.ok(calls.includes("self_work"));
});

test("takenrij: taak zonder benodigde tooling wordt geblokkeerd met een zichtbare reden", async () => {
  const data = {};
  addTask(data, "Voeg een regressietest toe");
  const invoke = async (cmd) => {
    if (cmd === "self_status") return { git: false, claude: false };
    return "ok";
  };
  const ctx = { getData: () => data, rt: {}, invoke, save() {}, addLog() {}, rerender() {} };
  await processTasks(ctx);
  assert.equal(data.selfTasks[0].state, "fout", "taak die niet kan starten komt in fout");
  assert.match(data.selfTasks[0].error, /Git of een gekozen lokale\/cloud-AI ontbreekt/, "zichtbare blokkeringsreden");
});

test("taak die langer dan 30 minuten niet vooruitgaat wordt vastgelopen", () => {
  const data = {};
  const t = addTask(data, "Stomme taak");
  t.state = "bezig";
  t.startedAt = Date.now() - (VASTGELOPEN_MIN + 5) * 60_000;
  const changed = markStuckTasks(data);
  assert.equal(changed, 1);
  assert.equal(t.state, "vastgelopen");
  assert.match(t.error, /30 minuten zonder voortgang/);
  assert.ok(t.finishedAt > 0);
});

test("taak binnen 30 minuten wordt niet vastgelopen", () => {
  const data = {};
  const t = addTask(data, "Actieve taak");
  t.state = "bezig";
  t.startedAt = Date.now() - 5 * 60_000;
  const changed = markStuckTasks(data);
  assert.equal(changed, 0);
  assert.equal(t.state, "bezig");
});

test("wacht-taak die te lang op goedkeuring wacht wordt ook vastgelopen", () => {
  const data = {};
  const t = addTask(data, "Wachtende taak");
  t.state = "wacht";
  t.waitingSince = Date.now() - (VASTGELOPEN_MIN + 1) * 60_000;
  const changed = markStuckTasks(data);
  assert.equal(changed, 1);
  assert.equal(t.state, "vastgelopen");
});

test("teller telt alleen lopende (bezig/plannen) taken als actief", () => {
  const data = {
    selfTasks: [
      { id: "a", state: "nieuw", text: "Taak A" },
      { id: "b", state: "wacht", text: "Taak B" },
      { id: "c", state: "goedgekeurd", text: "Taak C" },
      { id: "d", state: "klaar", text: "Taak D" },
      { id: "e", state: "fout", text: "Taak E" },
      { id: "f", state: "gestopt", text: "Taak F" },
    ],
  };
  const html = tasksPanel(data, {}, esc);
  assert.match(html, /0 actief ·/, "wachtende/klaar/fout/gestopt taken tellen niet als actief");
});

test("vastgelopen-taak toont reden en Opnieuw/Stoppen-knoppen", () => {
  const data = {
    selfTasks: [{
      id: "v", state: "vastgelopen", text: "Vastgelopen taak",
      error: "Geen raadslid met quota beschikbaar: koppel een AI in AI-verbindingen",
      startedAt: 1,
    }],
  };
  const html = tasksPanel(data, {}, esc);
  assert.match(html, /Geen raadslid met quota beschikbaar/);
  assert.match(html, /data-task-retry="v"/, "Opnieuw proberen-knop");
  assert.match(html, /data-task-stop="v"/, "Stoppen-knop");
});
