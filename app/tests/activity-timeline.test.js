import test from "node:test";
import assert from "node:assert/strict";
import {
  eventToStep, eventsToTimeline, timelineByTask, stepLabel,
  timelineSummary, eventsToTimelineHtml,
} from "../src/activity-timeline.js";
import { createEvent } from "../src/orchestrator-events.js";

const now = 1_000_000;

test("eventToStep geldig event", () => {
  const ev = createEvent({ type: "phase_changed", taskId: "t1", agentId: "a1", timestamp: now, summary: "planning" }).event;
  const s = eventToStep(ev);
  assert.equal(s.step, "Fase gewijzigd");
  assert.equal(s.who, "a1");
  assert.equal(s.time, now);
  assert.equal(s.result, "planning");
  assert.equal(s.taskId, "t1");
});

test("eventToStep ongeldig -> null", () => {
  assert.equal(eventToStep(null), null);
  assert.equal(eventToStep({ type: "onbekend", taskId: "t1", timestamp: now }), null);
});

test("eventsToTimeline sorteert op tijd", () => {
  const events = [
    createEvent({ type: "task_completed", taskId: "t1", timestamp: now + 100 }).event,
    createEvent({ type: "task_created", taskId: "t1", timestamp: now - 100 }).event,
  ];
  const tl = eventsToTimeline(events, { taskId: "t1" });
  assert.equal(tl.length, 2);
  assert.equal(tl[0].type, "task_created");
  assert.equal(tl[1].type, "task_completed");
});

test("eventsToTimeline filtert op taskId", () => {
  const events = [
    createEvent({ type: "heartbeat", taskId: "t1", timestamp: now }).event,
    createEvent({ type: "heartbeat", taskId: "t2", timestamp: now }).event,
  ];
  const tl = eventsToTimeline(events, { taskId: "t1" });
  assert.equal(tl.length, 1);
  assert.equal(tl[0].taskId, "t1");
});

test("eventsToTimeline filtert op types", () => {
  const events = [
    createEvent({ type: "heartbeat", taskId: "t1", timestamp: now }).event,
    createEvent({ type: "task_completed", taskId: "t1", timestamp: now + 1 }).event,
  ];
  const tl = eventsToTimeline(events, { taskId: "t1", types: ["task_completed"] });
  assert.equal(tl.length, 1);
  assert.equal(tl[0].type, "task_completed");
});

test("eventsToTimeline limit", () => {
  const events = [
    createEvent({ type: "heartbeat", taskId: "t1", timestamp: now }).event,
    createEvent({ type: "heartbeat", taskId: "t1", timestamp: now + 1 }).event,
    createEvent({ type: "heartbeat", taskId: "t1", timestamp: now + 2 }).event,
  ];
  const tl = eventsToTimeline(events, { taskId: "t1", limit: 2 });
  assert.equal(tl.length, 2);
});

test("timelineByTask", () => {
  const events = [
    createEvent({ type: "task_created", taskId: "t1", timestamp: now }).event,
    createEvent({ type: "task_created", taskId: "t2", timestamp: now }).event,
  ];
  const by = timelineByTask(events);
  assert.ok(by.t1);
  assert.ok(by.t2);
  assert.equal(by.t1.length, 1);
});

test("stepLabel", () => {
  assert.equal(stepLabel("heartbeat"), "Heartbeat");
  assert.equal(stepLabel("onbekend"), "onbekend");
});

test("timelineSummary", () => {
  const events = [
    createEvent({ type: "task_created", taskId: "t1", timestamp: now }).event,
  ];
  const tl = eventsToTimeline(events);
  const s = timelineSummary(tl);
  assert.equal(s.total, 1);
  assert.ok(s.first);
  assert.ok(s.last);
});

test("eventsToTimelineHtml leeg bij geen events", () => {
  assert.equal(eventsToTimelineHtml([]), "");
});

test("eventsToTimelineHtml rendert", () => {
  const events = [
    createEvent({ type: "task_created", taskId: "t1", timestamp: now, summary: "ok" }).event,
  ];
  const html = eventsToTimelineHtml(events);
  assert.match(html, /Taak aangemaakt/);
  assert.match(html, /ok/);
});