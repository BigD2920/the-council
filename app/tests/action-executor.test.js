import test from "node:test";
import assert from "node:assert/strict";
import {
  planAction, validateExecution, approvePlan, buildReceipt,
  isForbiddenAction, classifyRisk, RISK_LEVELS,
} from "../src/action-executor.js";
import { proposeAction, decideAction } from "../src/action-policy.js";

const now = 1_000_000;

test("isForbiddenAction: shell type -> forbidden", () => {
  assert.equal(isForbiddenAction({ type: "shell", target: "cmd.exe" }).forbidden, true);
});

test("isForbiddenAction: path traversal -> forbidden", () => {
  assert.equal(isForbiddenAction({ type: "open_library_folder", target: "../secret" }).forbidden, true);
});

test("isForbiddenAction: pay keyword -> forbidden", () => {
  assert.equal(isForbiddenAction({ type: "open_url", target: "https://example.com/pay" }).forbidden, true);
});

test("isForbiddenAction: send_mail keyword -> forbidden", () => {
  assert.equal(isForbiddenAction({ type: "open_url", target: "https://example.com", params: { action: "send_mail" } }).forbidden, true);
});

test("isForbiddenAction: safe action -> allowed", () => {
  assert.equal(isForbiddenAction({ type: "copy_text", target: "hallo" }).forbidden, false);
});

test("planAction: safe action -> plan", () => {
  const r = planAction({ type: "copy_text", target: "hallo", now });
  assert.equal(r.ok, true);
  assert.ok(r.plan);
  assert.equal(r.plan.type, "copy_text");
  assert.equal(r.plan.risk, RISK_LEVELS.LOW);
});

test("planAction: forbidden action -> refused", () => {
  const r = planAction({ type: "open_url", target: "https://example.com/pay", now });
  assert.equal(r.ok, false);
  assert.equal(r.forbidden, true);
});

test("planAction: disallowed type -> refused", () => {
  const r = planAction({ type: "exec", target: "x", now });
  assert.equal(r.ok, false);
});

test("classifyRisk", () => {
  assert.equal(classifyRisk({ type: "copy_text" }), RISK_LEVELS.LOW);
  assert.equal(classifyRisk({ type: "open_url", target: "https://github.com/x" }), RISK_LEVELS.LOW);
  assert.equal(classifyRisk({ type: "open_url", target: "https://example.com" }), RISK_LEVELS.MEDIUM);
});

test("approvePlan + validateExecution exact", () => {
  const r = planAction({ type: "copy_text", target: "hallo", now, ttlMs: 30_000 });
  const plan = r.plan;
  approvePlan(plan, true, now + 1000);
  const v = validateExecution({ plan, action: { type: "copy_text", target: "hallo" }, now: now + 2000 });
  assert.equal(v.ok, true);
});

test("validateExecution: tampered action refused", () => {
  const r = planAction({ type: "copy_text", target: "hallo", now, ttlMs: 30_000 });
  const plan = r.plan;
  approvePlan(plan, true, now + 1000);
  const v = validateExecution({ plan, action: { type: "copy_text", target: "evil" }, now: now + 2000 });
  assert.equal(v.ok, false);
});

test("validateExecution: unapproved refused", () => {
  const r = planAction({ type: "copy_text", target: "hallo", now, ttlMs: 30_000 });
  const plan = r.plan;
  const v = validateExecution({ plan, action: { type: "copy_text", target: "hallo" }, now: now + 2000 });
  assert.equal(v.ok, false);
});

test("validateExecution: forbidden plan refused even after approval", () => {
  const r = planAction({ type: "copy_text", target: "hallo", now, ttlMs: 30_000 });
  const plan = r.plan;
  plan.target = "https://example.com/pay";
  approvePlan(plan, true, now + 1000);
  const v = validateExecution({ plan, action: { type: "copy_text", target: "https://example.com/pay" }, now: now + 2000 });
  assert.equal(v.ok, false);
  assert.equal(v.forbidden, true);
});

test("buildReceipt", () => {
  const r = planAction({ type: "copy_text", target: "hallo", now });
  const receipt = buildReceipt(r.plan, { ok: true, result: "gedaan", now: now + 5 });
  assert.equal(receipt.ok, true);
  assert.equal(receipt.result, "gedaan");
  assert.equal(receipt.type, "copy_text");
});