import test from "node:test";
import assert from "node:assert/strict";
import {
  EVENT_VERSION, EVENT_TYPES, isKnownType, createEvent, validateEvent,
  appendEvent, filterEvents, lastEvent, eventSummary, makeHeartbeat,
} from "../src/orchestrator-events.js";

test("EVENT_TYPES is bevroren en bevat de verwachte types", () => {
  assert.ok(Object.isFrozen(EVENT_TYPES));
  assert.ok(EVENT_TYPES.includes("task_created"));
  assert.ok(EVENT_TYPES.includes("heartbeat"));
  assert.ok(EVENT_TYPES.includes("task_completed"));
});

test("isKnownType", () => {
  assert.equal(isKnownType("task_created"), true);
  assert.equal(isKnownType("bogus"), false);
});

test("createEvent maakt een geldig event", () => {
  const r = createEvent({ type: "task_created", taskId: "t1", agentId: "a", summary: "gestart" });
  assert.equal(r.ok, true);
  assert.equal(r.event.type, "task_created");
  assert.equal(r.event.taskId, "t1");
  assert.equal(r.event.agentId, "a");
  assert.equal(r.event.version, EVENT_VERSION);
  assert.equal(typeof r.event.eventId, "string");
  assert.ok(r.event.eventId.startsWith("evt-"));
});

test("createEvent weigert onbekend type", () => {
  const r = createEvent({ type: "bogus", taskId: "t1" });
  assert.equal(r.ok, false);
  assert.match(r.error, /onbekend event-type/);
});

test("createEvent weigert ontbrekende taskId", () => {
  const r = createEvent({ type: "task_created" });
  assert.equal(r.ok, false);
  assert.match(r.error, /taskId ontbreekt/);
});

test("createEvent beperkt summary tot 500 tekens", () => {
  const long = "a".repeat(600);
  const r = createEvent({ type: "task_created", taskId: "t1", summary: long });
  assert.equal(r.ok, true);
  assert.equal(r.event.summary.length, 500);
});

test("validateEvent accepteert een geldig event", () => {
  const r = createEvent({ type: "task_created", taskId: "t1" });
  const v = validateEvent(r.event);
  assert.equal(v.ok, true);
  assert.deepEqual(v.errors, []);
});

test("validateEvent vangt ontbrekende velden", () => {
  const v = validateEvent({ version: EVENT_VERSION, type: "task_created" });
  assert.equal(v.ok, false);
  assert.ok(v.errors.some(e => e.includes("eventId")));
  assert.ok(v.errors.some(e => e.includes("taskId")));
  assert.ok(v.errors.some(e => e.includes("timestamp")));
});

test("validateEvent vangt onbekend type en verkeerde versie", () => {
  const r = createEvent({ type: "task_created", taskId: "t1" });
  const e = { ...r.event, type: "bogus", version: 999 };
  const v = validateEvent(e);
  assert.equal(v.ok, false);
  assert.ok(v.errors.some(e2 => e2.includes("onbekend type")));
  assert.ok(v.errors.some(e2 => e2.includes("ongeldige versie")));
});

test("validateEvent blokkeert gevoelige inhoud in summary", () => {
  const r = createEvent({ type: "task_created", taskId: "t1", summary: "password=secret123" });
  const v = validateEvent(r.event);
  assert.equal(v.ok, false);
  assert.ok(v.errors.some(e => e.includes("verboden inhoud")));
});

test("appendEvent voegt toe en sorteert op tijd", () => {
  const e1 = createEvent({ type: "task_created", taskId: "t1", timestamp: 100 }).event;
  const e2 = createEvent({ type: "heartbeat", taskId: "t1", timestamp: 50 }).event;
  const r = appendEvent([], e2);
  assert.equal(r.ok, true);
  const r2 = appendEvent(r.events, e1);
  assert.equal(r2.events[0].type, "heartbeat");
  assert.equal(r2.events[1].type, "task_created");
});

test("appendEvent is idempotent op eventId", () => {
  const e = createEvent({ type: "task_created", taskId: "t1" }).event;
  const r1 = appendEvent([], e);
  const r2 = appendEvent(r1.events, e);
  assert.equal(r2.ok, true);
  assert.equal(r2.duplicate, true);
  assert.equal(r2.events.length, 1);
});

test("appendEvent weigert ongeldig event", () => {
  const r = appendEvent([], { foo: "bar" });
  assert.equal(r.ok, false);
  assert.ok(Array.isArray(r.errors));
});

test("filterEvents filtert op taskId, type, agentId, since", () => {
  const e1 = createEvent({ type: "task_created", taskId: "t1", agentId: "a", timestamp: 10 }).event;
  const e2 = createEvent({ type: "heartbeat", taskId: "t2", agentId: "b", timestamp: 20 }).event;
  const events = [e1, e2];
  assert.equal(filterEvents(events, { taskId: "t1" }).length, 1);
  assert.equal(filterEvents(events, { type: "heartbeat" }).length, 1);
  assert.equal(filterEvents(events, { agentId: "b" }).length, 1);
  assert.equal(filterEvents(events, { since: 15 }).length, 1);
});

test("lastEvent geeft het laatste event", () => {
  const e1 = createEvent({ type: "task_created", taskId: "t1", timestamp: 10 }).event;
  const e2 = createEvent({ type: "heartbeat", taskId: "t1", timestamp: 20 }).event;
  assert.equal(lastEvent([e1, e2], "t1").type, "heartbeat");
  assert.equal(lastEvent([], "t1"), null);
});

test("eventSummary telt types en taken", () => {
  const e1 = createEvent({ type: "task_created", taskId: "t1" }).event;
  const e2 = createEvent({ type: "heartbeat", taskId: "t1" }).event;
  const e3 = createEvent({ type: "task_created", taskId: "t2" }).event;
  const s = eventSummary([e1, e2, e3]);
  assert.equal(s.total, 3);
  assert.equal(s.tasks, 2);
  assert.equal(s.byType.task_created, 2);
  assert.equal(s.byType.heartbeat, 1);
});

test("makeHeartbeat maakt een heartbeat-event", () => {
  const r = makeHeartbeat("t1", { agentId: "a", state: "running", progress: 50 });
  assert.equal(r.ok, true);
  assert.equal(r.event.type, "heartbeat");
  assert.equal(r.event.taskId, "t1");
  assert.match(r.event.summary, /running/);
});