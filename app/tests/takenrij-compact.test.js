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
