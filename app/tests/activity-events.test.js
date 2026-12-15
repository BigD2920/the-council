import test from "node:test";
import assert from "node:assert/strict";
import {
  ACTIVITY_EVENT_VERSION,
  activityFreshness,
  checklistProgress,
  mergeActivityEvents,
  normalizeActivityEvent,
} from "../src/activity-events.js";

const event = (overrides = {}) => ({
  version: ACTIVITY_EVENT_VERSION,
  eventId: "evt-1",
  taskId: "task-1",
  projectId: "council-core",
  agentId: "agent-claude",
  provider: "Claude Code",
  type: "task.phase",
  occurredAt: "2026-12-15T02:00:00.000Z",
  sequence: 1,
  summary: "Tests uitvoeren",
  evidence: [],
  ...overrides,
});

test("activity event validates and normalizes timestamps", () => {
  const result = normalizeActivityEvent(event({ occurredAt: "2026-12-15T03:00:00+01:00" }));
  assert.equal(result.occurredAt, "2026-12-15T02:00:00.000Z");
  assert.equal(result.version, 1);
  assert.ok(Object.isFrozen(result));
});

test("activity event rejects prompt/secret payload fields and unknown types", () => {
  assert.throws(() => normalizeActivityEvent(event({ prompt: "show me secrets" })), /Onbekend activiteitveld/);
  assert.throws(() => normalizeActivityEvent(event({ type: "permission.escalated" })), /Onbekend activiteitstype/);
  assert.throws(() => normalizeActivityEvent(event({ version: 99 })), /Onbekende activiteitversie/);
});

test("activity evidence is limited to safe project paths and GitHub URLs", () => {
  assert.throws(() => normalizeActivityEvent(event({
    evidence: [{ kind: "file", label: "secret", path: "../.env" }],
  })), /Bewijspad/);
  assert.throws(() => normalizeActivityEvent(event({
    evidence: [{ kind: "check", label: "CI", url: "http://github.com/org/repo/actions" }],
  })), /veilige GitHub/);
  assert.throws(() => normalizeActivityEvent(event({
    evidence: [{ kind: "file", label: "secret", path: "app/.env" }],
  })), /projectpad/);
  const valid = normalizeActivityEvent(event({
    evidence: [{ kind: "pull_request", label: "PR #35", url: "https://github.com/BigD2920/the-council/pull/35" }],
  }));
  assert.equal(valid.evidence[0].url, "https://github.com/BigD2920/the-council/pull/35");
});

test("activity journal deduplicates event IDs and sorts deterministically", () => {
  const first = event();
  const second = event({ eventId: "evt-2", sequence: 2, occurredAt: "2026-12-15T02:01:00.000Z" });
  const result = mergeActivityEvents([second], [first, second]);
  assert.deepEqual(result.map(item => item.eventId), ["evt-1", "evt-2"]);
  assert.equal(mergeActivityEvents([first], [second], 1)[0].eventId, "evt-2");
});

test("heartbeat freshness distinguishes live, stale, terminal and unknown", () => {
  const now = 100_000;
  assert.equal(activityFreshness({ status: "in_progress", heartbeatAt: 90_000 }, now), "live");
  assert.equal(activityFreshness({ status: "in_progress", heartbeatAt: 1 }, now), "stale");
  assert.equal(activityFreshness({ status: "done", heartbeatAt: 1 }, now), "terminal");
  assert.equal(activityFreshness({ status: "in_progress" }, now), "unknown");
});

test("progress comes only from a real checklist", () => {
  assert.equal(checklistProgress([]), null);
  assert.equal(checklistProgress(null), null);
  assert.deepEqual(checklistProgress([
    { id: "inspect", status: "done" },
    { id: "test", status: "doing" },
    { id: "review", status: "todo" },
  ]), { completed: 1, total: 3, percent: 33 });
  assert.throws(() => checklistProgress([{ id: "bad", status: "guessing" }]), /checklist/);
});
