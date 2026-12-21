import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAction, assessRisk, planStep, buildPlan, RISK_BLOCKED } from "../src/computer-use-plan.js";

test("normalizeAction geldig", () => {
  const a = normalizeAction({ type: "click", target: "button.ok", params: { x: 10 } });
  assert.ok(a);
  assert.equal(a.type, "click");
  assert.equal(a.target, "button.ok");
});

test("normalizeAction ongeldig", () => {
  assert.equal(normalizeAction({ type: "foo" }), null);
  assert.equal(normalizeAction(null), null);
});

test("assessRisk blocked target", () => {
  const a = normalizeAction({ type: "click", target: "payment" });
  assert.equal(assessRisk(a), RISK_BLOCKED);
});

test("planStep ok", () => {
  const r = planStep({ step: 0, action: { type: "click", target: "ok" } });
  assert.equal(r.ok, true);
});

test("planStep max steps", () => {
  const r = planStep({ step: 100, action: { type: "click" }, maxSteps: 50 });
  assert.equal(r.ok, false);
  assert.equal(r.reason, "max_steps_exceeded");
});

test("buildPlan", () => {
  const p = buildPlan({ steps: [{ type: "click", target: "ok" }, { type: "invalid" }] });
  assert.equal(p.totalSteps, 2);
  assert.equal(p.plannedSteps, 1);
  assert.equal(p.errors.length, 1);
});
