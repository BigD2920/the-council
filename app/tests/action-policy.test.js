import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_APPROVAL_TTL_MS, proposeAction, decideAction, verifyAndConsumeApproval } from "../src/action-policy.js";

test("rejects disallowed shell/command actions and unsafe URLs", () => {
  assert.equal(proposeAction({ type: "shell", target: "cmd.exe /c dir" }).ok, false);
  assert.equal(proposeAction({ type: "open_url", target: "javascript:alert(1)" }).ok, false);
  assert.equal(proposeAction({ type: "copy_text", target: "powershell -enc abc" }).ok, false);
  assert.equal(proposeAction({ type: "open_url", target: "https://github.com/BigD2920/the-council" }).ok, true);
});

test("enforces exact-action approval binding, single-use token and expiry", () => {
  const now = 1_000_000;
  const created = proposeAction({ type: "open_url", target: "https://example.com/a", params: { tab: "new" }, now, ttlMs: 30_000 });
  assert.equal(created.ok, true);
  const prop = created.proposal;

  // Unapproved execution is blocked
  assert.equal(verifyAndConsumeApproval(prop, { type: "open_url", target: "https://example.com/a", params: { tab: "new" } }, now + 1000).ok, false);

  // Approve
  assert.equal(decideAction(prop, true, now + 1000).ok, true);

  // Mutated target is rejected!
  const tampered = verifyAndConsumeApproval(prop, { type: "open_url", target: "https://evil.example/a", params: { tab: "new" } }, now + 2000);
  assert.equal(tampered.ok, false);
  assert.match(tampered.error, /wijkt af/);

  // Exact action executes once
  assert.equal(verifyAndConsumeApproval(prop, { type: "open_url", target: "https://example.com/a", params: { tab: "new" } }, now + 2000).ok, true);

  // Replay is blocked
  assert.equal(verifyAndConsumeApproval(prop, { type: "open_url", target: "https://example.com/a", params: { tab: "new" } }, now + 3000).ok, false);

  // Expired approval is blocked
  const p2 = proposeAction({ type: "copy_text", target: "Hallo", now, ttlMs: 10_000 }).proposal;
  assert.equal(decideAction(p2, true, now + 1000).ok, true);
  assert.equal(verifyAndConsumeApproval(p2, { type: "copy_text", target: "Hallo" }, now + 15_000).ok, false);
});

test("TTL clamping: minimum 5 s, maximum 600 s, default for invalid values", () => {
  const now = 1_000_000;

  // ttlMs below minimum is clamped up
  const a = proposeAction({ type: "open_url", target: "https://example.com/a", now, ttlMs: 100 }).proposal;
  assert.equal(a.expiresAt - now, 5_000);

  // ttlMs above maximum is clamped down
  const b = proposeAction({ type: "open_url", target: "https://example.com/b", now, ttlMs: 999_999 }).proposal;
  assert.equal(b.expiresAt - now, 600_000);

  // valid ttlMs is used as-is
  const c = proposeAction({ type: "open_url", target: "https://example.com/c", now, ttlMs: 123_456 }).proposal;
  assert.equal(c.expiresAt - now, 123_456);

  // zero / missing / NaN ttlMs falls back to the default
  const d = proposeAction({ type: "open_url", target: "https://example.com/d", now, ttlMs: 0 }).proposal;
  assert.equal(d.expiresAt - now, DEFAULT_APPROVAL_TTL_MS);
  const e = proposeAction({ type: "open_url", target: "https://example.com/e", now }).proposal;
  assert.equal(e.expiresAt - now, DEFAULT_APPROVAL_TTL_MS);
});

test("rejects empty target and overly long target", () => {
  assert.equal(proposeAction({ type: "open_url", target: "" }).ok, false);
  assert.equal(proposeAction({ type: "copy_text", target: "x".repeat(1001) }).ok, false);
  assert.equal(proposeAction({ type: "copy_text", target: "x".repeat(1000) }).ok, true);
});

test("decideAction on an already-decided proposal is rejected", () => {
  const now = 1_000_000;
  const prop = proposeAction({ type: "open_url", target: "https://example.com/a", now, ttlMs: 30_000 }).proposal;
  assert.equal(decideAction(prop, true, now + 1000).ok, true);
  // already approved -> not pending anymore
  assert.equal(decideAction(prop, false, now + 2000).ok, false);
});
