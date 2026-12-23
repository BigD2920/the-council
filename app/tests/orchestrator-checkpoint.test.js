import test from "node:test";
import assert from "node:assert/strict";
import {
  CHECKPOINT_VERSION, toCheckpoint, serializeCheckpoint, parseCheckpoint,
  isRestorable, restoreCheckpoint, forkCheckpoint, checkpointSummary,
  TERMINAL_CHECKPOINT_STATES,
} from "../src/orchestrator-checkpoint.js";
import { createTask, transition, STATES, SIDE_STATES } from "../src/orchestrator-state.js";

test("toCheckpoint maakt een momentopname", () => {
  const t = createTask({ id: "t1", goal: "doe iets", maxRetries: 3 });
  const cp = toCheckpoint(t, { by: "agent-a", reason: "handmatig" });
  assert.equal(cp.version, CHECKPOINT_VERSION);
  assert.equal(cp.taskId, "t1");
  assert.equal(cp.state, STATES.QUEUED);
  assert.equal(cp.goal, "doe iets");
  assert.equal(cp.maxRetries, 3);
  assert.equal(cp.checkpointedBy, "agent-a");
  assert.equal(cp.checkpointReason, "handmatig");
  assert.ok(typeof cp.checkpointedAt === "number");
});

test("toCheckpoint geeft null bij ongeldige taak", () => {
  assert.equal(toCheckpoint(null), null);
  assert.equal(toCheckpoint({}), null);
});

test("serialize/parse roundtrip", () => {
  const t = createTask({ id: "t1" });
  const cp = toCheckpoint(t);
  const str = serializeCheckpoint(cp);
  assert.equal(typeof str, "string");
  const parsed = parseCheckpoint(str);
  assert.deepEqual(parsed, cp);
});

test("parseCheckpoint weigert ongeldige input", () => {
  assert.equal(parseCheckpoint(null), null);
  assert.equal(parseCheckpoint("geen json"), null);
  assert.equal(parseCheckpoint("{}"), null);
  assert.equal(parseCheckpoint(JSON.stringify({ version: 999, taskId: "x" })), null);
  assert.equal(parseCheckpoint(JSON.stringify({ version: CHECKPOINT_VERSION })), null);
});

test("isRestorable: terminale staten niet herstelbaar", () => {
  const t = createTask({ id: "t1" });
  const cp = toCheckpoint(t);
  assert.equal(isRestorable(cp), true);
  const completed = { ...cp, state: "completed" };
  assert.equal(isRestorable(completed), false);
  assert.equal(TERMINAL_CHECKPOINT_STATES.has("completed"), true);
  assert.equal(isRestorable("geen json"), false);
});

test("restoreCheckpoint herstelt een taak", () => {
  let t = createTask({ id: "t1", goal: "x" });
  t = transition(t, STATES.PREFLIGHT).task;
  t = transition(t, STATES.READY).task;
  const cp = toCheckpoint(t);
  const restored = restoreCheckpoint(cp);
  assert.ok(restored);
  assert.equal(restored.id, "t1");
  assert.equal(restored.state, STATES.READY);
  assert.equal(restored.goal, "x");
  assert.equal(restored.history.length, 2);
});

test("restoreCheckpoint slaat voltooide taak over", () => {
  const t = createTask({ id: "t1" });
  const cp = toCheckpoint(t);
  const completed = { ...cp, state: "completed" };
  assert.equal(restoreCheckpoint(completed), null);
});

test("restoreCheckpoint geeft null bij ongeldige input", () => {
  assert.equal(restoreCheckpoint(null), null);
  assert.equal(restoreCheckpoint("geen json"), null);
});

test("restoreCheckpoint behoudt extra velden", () => {
  const t = createTask({ id: "t1" });
  t.customField = "waarde";
  const cp = toCheckpoint(t);
  assert.equal(cp.customField, "waarde");
  const restored = restoreCheckpoint(cp);
  assert.equal(restored.customField, "waarde");
});

test("forkCheckpoint maakt een nieuwe lineage", () => {
  let t = createTask({ id: "t1" });
  t = transition(t, STATES.PREFLIGHT).task;
  const cp = toCheckpoint(t);
  const forked = forkCheckpoint(cp, "t1-fork", { reason: "experiment" });
  assert.ok(forked);
  assert.equal(forked.id, "t1-fork");
  assert.equal(forked.state, STATES.PREFLIGHT);
  assert.notEqual(forked.id, "t1");
  assert.ok(forked.history.length >= t.history.length);
});

test("forkCheckpoint geeft null bij terminale checkpoint", () => {
  const t = createTask({ id: "t1" });
  const cp = { ...toCheckpoint(t), state: "cancelled" };
  assert.equal(forkCheckpoint(cp, "x"), null);
});

test("checkpointSummary geeft korte info", () => {
  const t = createTask({ id: "t1" });
  const cp = toCheckpoint(t);
  const s = checkpointSummary(cp);
  assert.equal(s.taskId, "t1");
  assert.equal(s.state, STATES.QUEUED);
  assert.equal(s.restorable, true);
  assert.equal(typeof s.checkpointedAt, "number");
});

test("checkpointSummary geeft null bij ongeldige input", () => {
  assert.equal(checkpointSummary(null), null);
  assert.equal(checkpointSummary("geen json"), null);
});