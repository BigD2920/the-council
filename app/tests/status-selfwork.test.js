import test from "node:test";
import assert from "node:assert/strict";
import { memberState, statusPanel } from "../src/status-ui.js";
import { planPrompt, runPrompt } from "../src/selfwork-ui.js";

test("memberState: groen, rood, oranje en grijs", () => {
  const m = { provider: "groq", model: "llama-3.3-70b-versatile" };
  const base = { councilPrefs: undefined };
  const data = { ...base, metrics: [{ provider: "groq", model: m.model, ok: true, ms: 1200, at: new Date().toISOString() }] };
  assert.equal(memberState(data, m).state, "ok");
  data.metrics.unshift({ provider: "groq", model: m.model, ok: false, ms: 0, error: "503", at: new Date().toISOString() });
  assert.equal(memberState(data, m).state, "fout");
  assert.equal(memberState({ metrics: [] }, { provider: "groq", model: "x" }).state, "nieuw");
  const esc = s => String(s);
  assert.match(statusPanel({ metrics: [] }, esc), /Status van je raad/);
});

test("zelfwerk-opdrachten: plan wijzigt niets, uitvoeren merget nooit", () => {
  assert.match(planPrompt("x"), /wijzig niets/);
  assert.match(runPrompt("x", "p"), /council/);
  assert.match(runPrompt("x", "p"), /Push NOOIT/i);
  assert.match(runPrompt("x", "p"), /merge NOOIT/i);
  assert.doesNotMatch(runPrompt("x", "p"), /gh pr create/i);
});

import { addTask, ensureTasks, processTasks, tasksPanel } from "../src/selfwork-ui.js";
test("taken: plan, wachten op goedkeuring, uitvoeren met PR-link", async () => {
  const data = {};
  addTask(data, "Toon links een lijst met gesprekken");
  const calls = [];
  const invoke = async (cmd, a) => { calls.push(cmd); if (cmd === "self_status") return { git: true, claude: true }; if (cmd === "self_work") return a.mode === "plan" ? "Plan: x" : "Klaar https://github.com/BigD2920/the-council/pull/99"; return "ok"; };
  const ctx = { getData: () => data, rt: {}, invoke, save() {}, addLog() {}, rerender() {} };
  await processTasks(ctx);
  assert.equal(data.selfTasks[0].state, "wacht");
  data.selfTasks[0].state = "goedgekeurd";
  await processTasks(ctx);
  assert.equal(data.selfTasks[0].state, "klaar");
  assert.match(tasksPanel(data, {}, s => String(s)), /pull\/99/);
  // Herstel gebeurt één keer bij het laden van de workspace.
  const interrupted = { selfTasks: [{ id: "old-plan", state: "plannen" }, { id: "old-run", state: "bezig" }] };
  ensureTasks(interrupted);
  assert.equal(interrupted.selfTasks[0].state, "nieuw");
  assert.equal(interrupted.selfTasks[1].state, "goedgekeurd");

  // Latere renders mogen lopende statussen niet resetten.
  data.selfTasks[0].state = "bezig";
  ensureTasks(data);
  assert.equal(data.selfTasks[0].state, "bezig");
  data.selfTasks[0].state = "plannen";
  ensureTasks(data);
  assert.equal(data.selfTasks[0].state, "plannen");
});
