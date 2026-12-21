import test from "node:test";
import assert from "node:assert/strict";
import { createSession, appendStep, endSession, sessionSummary, chainHash } from "../src/computer-use-log.js";

test("createSession", () => {
  const s = createSession({ id: "s1" });
  assert.equal(s.sessionId, "s1");
  assert.equal(s.status, "running");
  assert.equal(s.steps.length, 0);
});

test("appendStep", () => {
  let s = createSession({ id: "s1" });
  s = appendStep(s, { action: { type: "click" }, result: "ok", verdict: "allow" });
  assert.equal(s.steps.length, 1);
  assert.equal(s.steps[0].action.type, "click");
});

test("endSession", () => {
  let s = createSession({ id: "s1" });
  s = endSession(s, { status: "completed" });
  assert.equal(s.status, "completed");
  assert.ok(s.endedAt);
});

test("sessionSummary", () => {
  let s = createSession({ id: "s1" });
  s = appendStep(s, { action: { type: "click" } });
  const sum = sessionSummary(s);
  assert.equal(sum.sessionId, "s1");
  assert.equal(sum.stepCount, 1);
});

test("chainHash deterministisch", () => {
  const steps = [{ action: { type: "click" } }];
  const h1 = chainHash(steps);
  const h2 = chainHash(steps);
  assert.equal(h1, h2);
  assert.notEqual(chainHash([]), h1);
});
