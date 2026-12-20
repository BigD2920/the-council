import test from "node:test";
import assert from "node:assert/strict";
import { tasksPanel } from "../src/selfwork-ui.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("de takenrij is compact: korte uitleg en startknoppen twee per rij", () => {
  const html = tasksPanel({ selfTasks: [], preferences: {} }, {}, esc);
  assert.match(html, /tk-start-grid/);
  assert.doesNotMatch(html, /WIP-checkpoint \+ Draft PR/, "de lange uitleg is weg");
  assert.match(html, /The Council werkt stap voor stap aan de repo/);
  assert.match(html, /Meer stappenplannen/);
  assert.match(html, /data-task-track=/, "de primaire sporen staan er nog");
});

test("een gestopte taak kan opnieuw gestart worden en oude fouten tonen geen ANSI-resten", () => {
  const data = {
    selfTasks: [
      { id: "t-stop", text: "Gestopte taak", state: "gestopt", plan: "", at: "19/12/2026", startedAt: 1, finishedAt: 2 },
      {
        id: "t-fout",
        text: "Mislukte taak",
        state: "fout",
        plan: "",
        at: "19/12/2026",
        startedAt: 1,
        finishedAt: 2,
        error: "Gemini CLI stopt met fout: geen toegang[31m[0m",
      },
    ],
    preferences: {},
  };
  const html = tasksPanel(data, {}, esc);
  assert.match(html, /data-task-retry="t-stop"/, "gestopte taak krijgt een knop Opnieuw");
  assert.match(html, /data-task-retry="t-fout"/);
  assert.equal(html.includes("[31m"), false, "ANSI-resten zijn uit de melding verdwenen");
  assert.equal(html.includes("[0m"), false);
  assert.match(html, /geen toegang/);
});
