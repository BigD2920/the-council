import test from "node:test";
import assert from "node:assert/strict";
import {
  GATE_STATES, DEFAULT_GATE_TTL_MS,
  createGate, isExpired, decideGate, expireGate, resumeGate, gateStatus,
  gateSummary, interruptPayload,
} from "../src/human-gate.js";

const action = { type: "open_url", target: "https://example.com", params: { x: 1 } };

test("GATE_STATES bevroren", () => {
  assert.ok(Object.isFrozen(GATE_STATES));
});

test("createGate geldige actie", () => {
  const r = createGate({ action, now: 1000 });
  assert.equal(r.ok, true);
  assert.equal(r.gate.state, GATE_STATES.PENDING);
  assert.equal(r.gate.digest.includes("open_url"), true);
  assert.equal(r.gate.expiresAt, 1000 + DEFAULT_GATE_TTL_MS);
});

test("createGate lege/ongeldige actie", () => {
  assert.equal(createGate({}).ok, false);
  assert.equal(createGate({ action: null }).ok, false);
  assert.equal(createGate({ action: { type: "", target: "" } }).ok, false);
});

test("isExpired", () => {
  const r = createGate({ action, now: 1000, ttlMs: 5000 });
  assert.equal(isExpired(r.gate, 5000), false);
  assert.equal(isExpired(r.gate, 7000), true);
});

test("decideGate goedkeuren", () => {
  const r = createGate({ action, now: 1000 });
  const d = decideGate(r.gate, true, { now: 1100 });
  assert.equal(d.ok, true);
  assert.equal(d.state, GATE_STATES.APPROVED);
  assert.ok(r.gate.resumePayload);
  assert.equal(r.gate.consumed, false);
});

test("decideGate afwijzen", () => {
  const r = createGate({ action, now: 1000 });
  const d = decideGate(r.gate, false, { now: 1100 });
  assert.equal(d.ok, true);
  assert.equal(d.state, GATE_STATES.REJECTED);
});

test("decideGate verlopen", () => {
  const r = createGate({ action, now: 1000, ttlMs: 5000 });
  const d = decideGate(r.gate, true, { now: 7000 });
  assert.equal(d.ok, false);
  assert.equal(r.gate.state, GATE_STATES.EXPIRED);
});

test("decideGate niet meer open", () => {
  const r = createGate({ action, now: 1000 });
  decideGate(r.gate, true, { now: 1100 });
  const d2 = decideGate(r.gate, false, { now: 1200 });
  assert.equal(d2.ok, false);
});

test("expireGate", () => {
  const r = createGate({ action, now: 1000, ttlMs: 5000 });
  const e = expireGate(r.gate, 7000);
  assert.equal(e.expired, true);
  assert.equal(r.gate.state, GATE_STATES.EXPIRED);
});

test("resumeGate: token-binding en idempotentie", () => {
  const r = createGate({ action, now: 1000 });
  decideGate(r.gate, true, { now: 1100 });
  const res = resumeGate(r.gate, action, { now: 1200 });
  assert.equal(res.ok, true);
  assert.ok(res.resumePayload);
  // tweede keer: al gebruikt
  const res2 = resumeGate(r.gate, action, { now: 1300 });
  assert.equal(res2.ok, false);
});

test("resumeGate: afwijkende actie wordt geweigerd", () => {
  const r = createGate({ action, now: 1000 });
  decideGate(r.gate, true, { now: 1100 });
  const other = { type: "open_url", target: "https://other.com" };
  const res = resumeGate(r.gate, other, { now: 1200 });
  assert.equal(res.ok, false);
});

test("resumeGate: verlopen", () => {
  const r = createGate({ action, now: 1000, ttlMs: 100 });
  // forceer approved zonder expiry-check door direct state te zetten? gebruik decideGate voor expiry
  // in plaats daarvan: gate approved dan verlopen door tijd
  const r2 = createGate({ action, now: 1000, ttlMs: 10000 });
  decideGate(r2.gate, true, { now: 1100 });
  const res = resumeGate(r2.gate, action, { now: 200000 });
  assert.equal(res.ok, false);
});

test("gateStatus en gateSummary", () => {
  const r = createGate({ action, now: 1000, ttlMs: 5000 });
  expireGate(r.gate, 7000);
  assert.equal(gateStatus(r.gate, 7000), GATE_STATES.EXPIRED);
  const s = gateSummary(r.gate);
  assert.equal(s.state, GATE_STATES.EXPIRED);
  assert.equal(s.hasResumePayload, false);
});

test("interruptPayload", () => {
  const r = createGate({ action, now: 1000 });
  const p = interruptPayload(r.gate);
  assert.equal(p.gateId, r.gate.id);
  assert.equal(p.token, r.gate.token);
  assert.ok(p.question.includes("open_url"));
});