import test from "node:test";
import assert from "node:assert/strict";
import {
  createMetrics, markStarted, markFirstToken, markFirstAudio,
  markInterrupted, markResumed, markEnded,
  ttfb, timeToFirstAudio, interruptionLatency, totalDuration,
  summarizeMetrics, metricsToLog,
} from "../src/voice-metrics.js";

test("createMetrics leeg", () => {
  const m = createMetrics();
  assert.equal(m.startedAt, null);
});

test("ttfb berekening", () => {
  let m = createMetrics();
  m = markStarted(m, 100);
  m = markFirstToken(m, 250);
  assert.equal(ttfb(m), 150);
});

test("ttfb null zonder token", () => {
  let m = createMetrics();
  m = markStarted(m, 100);
  assert.equal(ttfb(m), null);
});

test("timeToFirstAudio", () => {
  let m = createMetrics();
  m = markStarted(m, 100);
  m = markFirstAudio(m, 400);
  assert.equal(timeToFirstAudio(m), 300);
});

test("interruptionLatency", () => {
  let m = createMetrics();
  m = markInterrupted(m, 500);
  m = markResumed(m, 620);
  assert.equal(interruptionLatency(m), 120);
});

test("totalDuration", () => {
  let m = createMetrics();
  m = markStarted(m, 100);
  m = markEnded(m, 900);
  assert.equal(totalDuration(m), 800);
});

test("mark* idempotent firstToken/firstAudio", () => {
  let m = createMetrics();
  m = markStarted(m, 100);
  m = markFirstToken(m, 200);
  m = markFirstToken(m, 300);
  assert.equal(m.firstTokenAt, 200);
  m = markFirstAudio(m, 250);
  m = markFirstAudio(m, 400);
  assert.equal(m.firstAudioAt, 250);
});

test("summarizeMetrics", () => {
  let m = createMetrics();
  m = markStarted(m, 100);
  m = markFirstToken(m, 200);
  m = markFirstAudio(m, 350);
  const s = summarizeMetrics(m);
  assert.equal(s.ttfbMs, 100);
  assert.equal(s.timeToFirstAudioMs, 250);
});

test("metricsToLog bevat velden", () => {
  let m = createMetrics();
  m = markStarted(m, 100);
  const log = metricsToLog(m);
  assert.equal(log.startedAt, 100);
  assert.ok("ttfbMs" in log);
});