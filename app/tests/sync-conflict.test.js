import test from "node:test";
import assert from "node:assert/strict";
import { resolveConflict, resolveAll, conflictSummary, STRATEGY_LWW, STRATEGY_MANUAL, STRATEGY_MERGE } from "../src/sync-conflict.js";

test("resolveConflict LWW local newer", () => {
  const c = { id: "c1", localValue: "L", remoteValue: "R", localUpdatedAt: 10, remoteUpdatedAt: 5, strategy: STRATEGY_LWW };
  const r = resolveConflict(c);
  assert.equal(r.resolution, "auto");
  assert.equal(r.value, "L");
});

test("resolveConflict manual", () => {
  const c = { id: "c1", localValue: "L", remoteValue: "R", strategy: STRATEGY_MANUAL };
  const r = resolveConflict(c);
  assert.equal(r.resolution, "manual");
  assert.equal(r.value, null);
});

test("resolveConflict merge", () => {
  const c = { id: "c1", localValue: { a: 1 }, remoteValue: { b: 2 }, strategy: STRATEGY_MERGE };
  const r = resolveConflict(c);
  assert.equal(r.resolution, "auto");
  assert.deepEqual(r.value, { a: 1, b: 2 });
});

test("resolveAll counts", () => {
  const cs = [
    { id: "c1", localValue: "L", remoteValue: "R", localUpdatedAt: 10, remoteUpdatedAt: 5, strategy: STRATEGY_LWW },
    { id: "c2", localValue: "L2", remoteValue: "R2", strategy: STRATEGY_MANUAL },
  ];
  const r = resolveAll(cs);
  assert.equal(r.total, 2);
  assert.equal(r.auto, 1);
  assert.equal(r.pending, 1);
});

test("conflictSummary", () => {
  const cs = [{ id: "c1", localValue: "L", remoteValue: "R", strategy: STRATEGY_MANUAL }];
  const s = conflictSummary(cs);
  assert.equal(s.total, 1);
  assert.equal(s.needsManual, 1);
});
