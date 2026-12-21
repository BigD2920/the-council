import test from "node:test";
import assert from "node:assert/strict";
import { isForbidden, checkStep, sessionAllowed, VERDICT_ALLOW, VERDICT_DENY, VERDICT_STOP } from "../src/computer-use-safety.js";

test("isForbidden payment", () => {
  assert.equal(isForbidden({ target: "payment" }), true);
  assert.equal(isForbidden({ target: "ok" }), false);
});

test("checkStep allow", () => {
  const r = checkStep({ action: { target: "ok" }, stepsSoFar: 0 });
  assert.equal(r.verdict, VERDICT_ALLOW);
});

test("checkStep deny forbidden", () => {
  const r = checkStep({ action: { target: "payment" }, stepsSoFar: 0 });
  assert.equal(r.verdict, VERDICT_DENY);
  assert.equal(r.reason, "forbidden_action");
});

test("checkStep stop requested", () => {
  const r = checkStep({ action: { target: "ok" }, stopRequested: true });
  assert.equal(r.verdict, VERDICT_STOP);
});

test("checkStep max steps", () => {
  const r = checkStep({ action: { target: "ok" }, stepsSoFar: 100 });
  assert.equal(r.verdict, VERDICT_DENY);
  assert.equal(r.reason, "max_steps_exceeded");
});

test("sessionAllowed", () => {
  assert.equal(sessionAllowed({ stepsSoFar: 0 }), true);
  assert.equal(sessionAllowed({ stepsSoFar: 100 }), false);
  assert.equal(sessionAllowed({ stopRequested: true }), false);
});
