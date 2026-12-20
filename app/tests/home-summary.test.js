import test from "node:test";
import assert from "node:assert/strict";
import { homeSummary } from "../src/home-summary.js";

const now = 1_000_000;

test("homeSummary leeg", () => {
  const s = homeSummary([], { now });
  assert.equal(s.total, 0);
  assert.equal(s.busy, 0);
  assert.equal(s.emptyStates.noTasks, true);
});

test("homeSummary telt busy/waiting/doneToday", () => {
  const tasks = [
    { status: "in_progress" },
    { status: "awaiting_owner" },
    { status: "done", completedAt: now - 1000 },
    { status: "done", completedAt: now - 10 * 24 * 60 * 60 * 1000 },
  ];
  const s = homeSummary(tasks, { now });
  assert.equal(s.busy, 1);
  assert.equal(s.waitingOnYou, 1);
  assert.equal(s.doneToday, 1);
});

test("homeSummary teamScore", () => {
  const tasks = [{ status: "done" }, { status: "done" }, { status: "in_progress" }];
  const s = homeSummary(tasks, { now });
  assert.equal(s.teamScore, 67);
});

test("homeSummary emptyStates", () => {
  const s = homeSummary([{ status: "in_progress" }], { now });
  assert.equal(s.emptyStates.noWaiting, true);
  assert.equal(s.emptyStates.noDoneToday, true);
});