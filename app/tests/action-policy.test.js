import test from "node:test";
import assert from "node:assert/strict";
import { proposeAction, decideAction, verifyAndConsumeApproval } from "../src/action-policy.js";

test("rejects disallowed shell/command actions and unsafe URLs", () => {
  assert.equal(proposeAction({ type: "shell", target: "cmd.exe /c dir" }).ok, false);
  assert.equal(proposeAction({ type: "open_url", target: "javascript:alert(1)" }).ok, false);
  assert.equal(proposeAction({ type: "copy_text", target: "powershell -enc abc" }).ok, false);
  assert.equal(proposeAction({ type: "open_url", target: "https://github.com/BigD2920/the-council" }).ok, true);
  // URL's met ingebouwde inloggegevens of onzin worden geweigerd.
  const creds = proposeAction({ type: "open_url", target: "https://gebruiker:geheim@example.com" });
  assert.equal(creds.ok, false);
  assert.match(creds.error, /inloggegevens/);
  assert.equal(proposeAction({ type: "open_url", target: "https://" }).ok, false);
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

  // Replay is blocked met de juiste melding (niet 'niet goedgekeurd')
  const replay = verifyAndConsumeApproval(prop, { type: "open_url", target: "https://example.com/a", params: { tab: "new" } }, now + 3000);
  assert.equal(replay.ok, false);
  assert.match(replay.error, /al één keer gebruikt/);

  // Expired approval is blocked
  const p2 = proposeAction({ type: "copy_text", target: "Hallo", now, ttlMs: 10_000 }).proposal;
  assert.equal(decideAction(p2, true, now + 1000).ok, true);
  assert.equal(verifyAndConsumeApproval(p2, { type: "copy_text", target: "Hallo" }, now + 15_000).ok, false);
});
