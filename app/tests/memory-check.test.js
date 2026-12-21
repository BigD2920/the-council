import test from "node:test";
import assert from "node:assert/strict";
import { checkAgainstEvidence, memoryVerdict, STATUS_VERIFIED, STATUS_STALE, STATUS_CONTRADICTED, STATUS_UNKNOWN } from "../src/memory-check.js";

test("geen claim -> unknown", () => {
  const r = checkAgainstEvidence(null, []);
  assert.equal(r.status, STATUS_UNKNOWN);
});

test("geen bewijs -> unknown of stale", () => {
  const r = checkAgainstEvidence({ text: "prefereert donker thema" }, []);
  assert.ok([STATUS_UNKNOWN, STATUS_STALE].includes(r.status));
});

test("support -> verified", () => {
  const r = checkAgainstEvidence({ text: "prefereert donker thema" }, [{ type: "support", timestamp: Date.now() }]);
  assert.equal(r.status, STATUS_VERIFIED);
});

test("contradiction -> contradicted", () => {
  const r = checkAgainstEvidence({ text: "prefereert donker thema" }, [{ type: "contradiction", timestamp: Date.now() }]);
  assert.equal(r.status, STATUS_CONTRADICTED);
});

test("oud support -> stale", () => {
  const old = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const r = checkAgainstEvidence({ text: "x" }, [{ type: "support", timestamp: old }]);
  assert.equal(r.status, STATUS_STALE);
});

test("memoryVerdict telt", () => {
  const claims = [{ text: "a" }, { text: "b" }];
  const ev = { a: [{ type: "support", timestamp: Date.now() }] };
  const r = memoryVerdict(claims, ev);
  assert.equal(r.total, 2);
  assert.equal(r.counts.verified, 1);
});
