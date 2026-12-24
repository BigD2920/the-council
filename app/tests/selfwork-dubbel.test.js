import test from "node:test";
import assert from "node:assert/strict";
import { addTask, ensureTasks, enqueueTrack, mergeDuplicateTasks, normalizeTaskText } from "../src/selfwork-taken.js";
import { SELFWORK_TRACKS } from "../src/selfwork-ui.js";

test("twee keer dezelfde taak toevoegen geeft 1 taak", () => {
  const data = {};
  const a = addTask(data, "Voer een kritische zelfanalyse uit", { track: "x" });
  const b = addTask(data, "  voer een  KRITISCHE zelfanalyse uit ", { track: "x" });
  assert.equal(data.selfTasks.length, 1);
  assert.equal(a.id, b.id);
});

test("zelfde titel in een ander spoor of na afronding mag wel opnieuw", () => {
  const data = {};
  const a = addTask(data, "Taak A", { track: "x" });
  addTask(data, "Taak A", { track: "y" });
  assert.equal(data.selfTasks.length, 2);
  a.state = "klaar";
  addTask(data, "Taak A", { track: "x" });
  assert.equal(data.selfTasks.length, 3);
});

test("migratie voegt dubbele taken samen zonder dataverlies; oudste blijft", () => {
  const data = { selfTasks: [
    { id: "n2", text: "Zelfanalyse", track: "s", state: "nieuw", at: "2" },
    { id: "n1", text: "zelfanalyse ", track: "s", state: "nieuw", at: "1" },
    { id: "k", text: "Zelfanalyse", track: "s", state: "klaar", at: "0" },
    { id: "o", text: "Iets anders", track: "s", state: "nieuw", at: "3" },
  ] };
  const tasks = ensureTasks(data);
  assert.equal(tasks.length, 4, "niets verwijderd");
  const by = Object.fromEntries(tasks.map(t => [t.id, t]));
  assert.equal(by.n1.state, "nieuw");
  assert.equal(by.n2.state, "samengevoegd");
  assert.equal(by.n2.mergedInto, "n1");
  assert.equal(by.k.state, "klaar");
  assert.equal(by.o.state, "nieuw");
  assert.equal(data.selfTasksMerged, 1);
  assert.equal(mergeDuplicateTasks(tasks), 0, "idempotent");
});

test("twee keer op een stappenplan-knop klikken maakt geen dubbele reeks", () => {
  const data = {};
  const id = SELFWORK_TRACKS[0].id;
  const first = enqueueTrack(data, id);
  const second = enqueueTrack(data, id);
  assert.equal(first.added, SELFWORK_TRACKS[0].steps.length);
  assert.equal(second.added, 0);
  assert.equal(second.skipped, first.added);
  assert.equal(data.selfTasks.length, first.added);
});

test("normalizeTaskText vouwt witruimte en hoofdletters", () => {
  assert.equal(normalizeTaskText("  A \n B "), "a b");
});
