import test from "node:test";
import assert from "node:assert/strict";
import {
  ACTIVITY_STATUSES, DEFAULT_IDLE_AFTER_MS, DEFAULT_STALE_AFTER_MS,
  determineActivityStatus, statusLabel, summarizeStatuses,
} from "../src/activity-status.js";
import { createEvent } from "../src/orchestrator-events.js";

const now = 1_000_000;

test("ACTIVITY_STATUSES bevroren", () => {
  assert.ok(Object.isFrozen(ACTIVITY_STATUSES));
});

test("geen events -> unknown", () => {
  const r = determineActivityStatus([], "t1", { now });
  assert.equal(r.status, ACTIVITY_STATUSES.UNKNOWN);
  assert.equal(r.lastEvent, null);
});

test("geen events voor taak -> unknown", () => {
  const ev = [createEvent({ type: "heartbeat", taskId: "t2", timestamp: now - 1000 }).event];
  const r = determineActivityStatus(ev, "t1", { now });
  assert.equal(r.status, ACTIVITY_STATUSES.UNKNOWN);
});

test("task_completed -> finished", () => {
  const ev = [createEvent({ type: "task_completed", taskId: "t1", timestamp: now - 1000 }).event];
  const r = determineActivityStatus(ev, "t1", { now });
  assert.equal(r.status, ACTIVITY_STATUSES.FINISHED);
});

test("task_failed -> finished", () => {
  const ev = [createEvent({ type: "task_failed", taskId: "t1", timestamp: now - 1000 }).event];
  const r = determineActivityStatus(ev, "t1", { now });
  assert.equal(r.status, ACTIVITY_STATUSES.FINISHED);
});

test("blocker_added -> blocked", () => {
  const ev = [createEvent({ type: "blocker_added", taskId: "t1", timestamp: now - 1000, summary: "geen toegang" }).event];
  const r = determineActivityStatus(ev, "t1", { now });
  assert.equal(r.status, ACTIVITY_STATUSES.BLOCKED);
  assert.equal(r.reason, "geen toegang");
});

test("owner_input_requested -> awaiting_owner", () => {
  const ev = [createEvent({ type: "owner_input_requested", taskId: "t1", timestamp: now - 1000 }).event];
  const r = determineActivityStatus(ev, "t1", { now });
  assert.equal(r.status, ACTIVITY_STATUSES.AWAITING_OWNER);
});

test("recente heartbeat -> live", () => {
  const ev = [createEvent({ type: "heartbeat", taskId: "t1", timestamp: now - 5000 }).event];
  const r = determineActivityStatus(ev, "t1", { now });
  assert.equal(r.status, ACTIVITY_STATUSES.LIVE);
});

test("heartbeat vertraagd (idle) -> idle", () => {
  const ev = [createEvent({ type: "heartbeat", taskId: "t1", timestamp: now - 90_000 }).event];
  const r = determineActivityStatus(ev, "t1", { now, idleAfterMs: 60_000, staleAfterMs: 120_000 });
  assert.equal(r.status, ACTIVITY_STATUSES.IDLE);
});

test("oude heartbeat -> stale", () => {
  const ev = [createEvent({ type: "heartbeat", taskId: "t1", timestamp: now - 200_000 }).event];
  const r = determineActivityStatus(ev, "t1", { now, staleAfterMs: 120_000 });
  assert.equal(r.status, ACTIVITY_STATUSES.STALE);
});

test("recente actieve event zonder heartbeat -> live", () => {
  const ev = [createEvent({ type: "agent_started", taskId: "t1", timestamp: now - 1000 }).event];
  const r = determineActivityStatus(ev, "t1", { now });
  assert.equal(r.status, ACTIVITY_STATUSES.LIVE);
});

test("statusLabel", () => {
  assert.equal(statusLabel(ACTIVITY_STATUSES.LIVE), "Live");
  assert.equal(statusLabel("onbekend"), "Onbekend");
});

test("summarizeStatuses", () => {
  const ev = [
    createEvent({ type: "heartbeat", taskId: "t1", timestamp: now - 1000 }).event,
    createEvent({ type: "task_completed", taskId: "t2", timestamp: now - 2000 }).event,
  ];
  const s = summarizeStatuses(ev, { now });
  assert.equal(s.total, 2);
  assert.ok(s.counts[ACTIVITY_STATUSES.LIVE] >= 1);
  assert.ok(s.counts[ACTIVITY_STATUSES.FINISHED] >= 1);
});