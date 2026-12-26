import test from "node:test";
import assert from "node:assert/strict";
import { addTask, ensureTasks, enqueueTrack, MAX_TASKS, mergeDuplicateTasks, normalizeTaskText, trimTasks } from "../src/selfwork-taken.js";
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

test("een volle takenlijst wist nooit open werk: eerst oude dubbels, dan oude afgeronde taken", () => {
  const maak = (n, state, prefix) => Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, text: `${prefix} ${i}`, track: "", state }));
  // Nieuwste vooraan: 50 dubbels, 5 afgeronde en achteraan (oudst) 15 open taken.
  const data = { selfTasks: [...maak(50, "samengevoegd", "d"), ...maak(5, "klaar", "k"), ...maak(15, "nieuw", "o")] };
  addTask(data, "Nieuwe taak");
  const states = data.selfTasks.map(t => t.state);
  assert.equal(data.selfTasks.length, MAX_TASKS);
  assert.equal(states.filter(s => s === "nieuw").length, 16, "alle 15 open taken en de nieuwe blijven");
  assert.equal(states.filter(s => s === "klaar").length, 5, "afgeronde taken blijven zolang er dubbels weg kunnen");
  assert.ok(data.selfTasks.some(t => t.id === "d0") && !data.selfTasks.some(t => t.id === "d49"), "de oudste dubbels gaan eerst");
});

test("alleen open taken boven de limiet: er verdwijnt niets", () => {
  const open = Array.from({ length: 65 }, (_, i) => ({ id: `o${i}`, text: `t${i}`, state: i % 2 ? "nieuw" : "goedgekeurd" }));
  assert.equal(trimTasks(open).length, 65);
});
