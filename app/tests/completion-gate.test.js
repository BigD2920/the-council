import test from "node:test";
import assert from "node:assert/strict";
import { gateCompletion, canMarkComplete, markCompleteStatus, DECISION_ALLOW, DECISION_DENY, DECISION_PARTIAL } from "../src/completion-gate.js";

test("gateCompletion allow", () => {
  const g = gateCompletion({ evidence: { files_changed: true, tests_green: true } });
  assert.equal(g.decision, DECISION_ALLOW);
  assert.equal(markCompleteStatus(g), "klaar");
});

test("gateCompletion deny", () => {
  const g = gateCompletion({ evidence: {} });
  assert.equal(g.decision, DECISION_DENY);
  assert.equal(markCompleteStatus(g), "niet klaar");
});

test("gateCompletion partial", () => {
  const g = gateCompletion({ evidence: { files_changed: true } });
  assert.equal(g.decision, DECISION_PARTIAL);
  assert.equal(markCompleteStatus(g), "deels klaar");
});

test("canMarkComplete", () => {
  assert.equal(canMarkComplete(null, { files_changed: true, tests_green: true }), true);
  assert.equal(canMarkComplete(null, {}), false);
});
