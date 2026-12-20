import { test } from "node:test";
import assert from "node:assert/strict";

import {
  countTasks,
  teamScore,
  emptyState,
  defaultEmptyStates,
  buildHomeSummary,
  isDoneToday,
} from "../src/home-summary.js";

test("countTasks: lege lijst", () => {
  const r = countTasks([]);
  assert.deepEqual(r, { total: 0, active: 0, waiting: 0, done: 0, doneToday: 0, failed: 0, stopped: 0 });
});

test("countTasks: null/undefined", () => {
  assert.equal(countTasks(null).total, 0);
  assert.equal(countTasks(undefined).total, 0);
});

test("countTasks: telt correct", () => {
  const tasks = [
    { state: "bezig" },
    { state: "wacht" },
    { state: "klaar", finishedAt: new Date().toISOString() },
    { state: "fout" },
    { state: "gestopt" },
    { state: "overdracht" },
  ];
  const r = countTasks(tasks);
  assert.equal(r.total, 6);
  assert.equal(r.active, 3);
  assert.equal(r.waiting, 2);
  assert.equal(r.done, 1);
  assert.equal(r.doneToday, 1);
  assert.equal(r.failed, 1);
  assert.equal(r.stopped, 1);
});

test("teamScore: null bij onvoldoende data", () => {
  assert.equal(teamScore(null), null);
  assert.equal(teamScore({ merged: 1, closed: 1, reverted: 0 }), null);
});

test("teamScore: berekent score", () => {
  const score = teamScore({ merged: 8, closed: 2, reverted: 1 });
  assert.ok(score !== null);
  assert.ok(score >= 0 && score <= 100);
});

test("teamScore: perfecte score", () => {
  const score = teamScore({ merged: 10, closed: 0, reverted: 0 });
  assert.equal(score, 100);
});

test("emptyState: bouwt object", () => {
  const es = emptyState("Titel", "Uitleg", "Knop", "actie");
  assert.equal(es.title, "Titel");
  assert.equal(es.explanation, "Uitleg");
  assert.deepEqual(es.button, { label: "Knop", action: "actie" });
});

test("emptyState: geen knop", () => {
  const es = emptyState("Titel", "Uitleg", "", "");
  assert.equal(es.button, null);
});

test("defaultEmptyStates: bevat drie", () => {
  const states = defaultEmptyStates();
  assert.ok(states.noTasks);
  assert.ok(states.noActivity);
  assert.ok(states.noTeam);
});

test("buildHomeSummary: leeg", () => {
  const s = buildHomeSummary({ tasks: [], activity: [], stats: null });
  assert.equal(s.empty, true);
  assert.equal(s.counts.total, 0);
  assert.equal(s.teamScore, null);
  assert.equal(s.indicators.length, 4);
});

test("buildHomeSummary: met taken", () => {
  const tasks = [{ state: "bezig" }, { state: "wacht" }];
  const s = buildHomeSummary({ tasks, activity: [{ id: 1 }], stats: { merged: 5, closed: 1, reverted: 0 }, name: "Buffy" });
  assert.equal(s.empty, false);
  assert.equal(s.name, "Buffy");
  assert.equal(s.counts.total, 2);
  assert.ok(s.teamScore !== null);
});

test("isDoneToday: klaar vandaag", () => {
  const task = { state: "klaar", finishedAt: new Date().toISOString() };
  assert.equal(isDoneToday(task), true);
});

test("isDoneToday: niet klaar", () => {
  assert.equal(isDoneToday({ state: "bezig" }), false);
});

test("isDoneToday: gisteren", () => {
  const yesterday = new Date(Date.now() - 86400000).toISOString();
  assert.equal(isDoneToday({ state: "klaar", finishedAt: yesterday }), false);
});
