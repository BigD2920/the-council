import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDevice, deviceState, overallStatus, syncSummary, SYNC_STATES } from "../src/sync-status.js";

test("deviceState synced", () => {
  const d = normalizeDevice({ id: "d1", pendingCount: 0, conflictCount: 0, online: true });
  assert.equal(deviceState(d), SYNC_STATES.SYNCED);
});

test("deviceState conflict", () => {
  const d = normalizeDevice({ id: "d1", conflictCount: 2 });
  assert.equal(deviceState(d), SYNC_STATES.CONFLICT);
});

test("overallStatus", () => {
  const devs = [{ id: "a", pendingCount: 1 }, { id: "b" }];
  assert.equal(overallStatus(devs), SYNC_STATES.PENDING);
});

test("syncSummary", () => {
  const devs = [{ id: "a", pendingCount: 2 }, { id: "b", conflictCount: 1 }];
  const s = syncSummary(devs);
  assert.equal(s.deviceCount, 2);
  assert.equal(s.pendingTotal, 2);
  assert.equal(s.conflictTotal, 1);
});
