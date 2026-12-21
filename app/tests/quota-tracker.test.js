import test from "node:test";
import assert from "node:assert/strict";
import {
  createQuota, recordUsage, getRemaining, getPercentage,
  isNearLimit, isExhausted, resetIfExpired, resetTime, msUntilReset, quotaSummary,
  DEFAULT_NEAR_LIMIT, DEFAULT_WINDOW_MS,
} from "../src/quota-tracker.js";

test("createQuota basis", () => {
  const q = createQuota({ provider: "groq", limit: 100 });
  assert.equal(q.provider, "groq");
  assert.equal(q.limit, 100);
  assert.equal(q.used, 0);
  assert.equal(q.nearLimit, DEFAULT_NEAR_LIMIT);
});

test("createQuota ongeldige limit wordt 100", () => {
  const q = createQuota({ limit: 0 });
  assert.equal(q.limit, 100);
  const q2 = createQuota({ limit: -5 });
  assert.equal(q2.limit, 100);
});

test("recordUsage telt op", () => {
  let q = createQuota({ provider: "groq", limit: 10 });
  q = recordUsage(q, 3);
  assert.equal(q.used, 3);
  q = recordUsage(q, 2);
  assert.equal(q.used, 5);
});

test("recordUsage clamped aan limit", () => {
  let q = createQuota({ provider: "groq", limit: 5 });
  q = recordUsage(q, 10);
  assert.equal(q.used, 5);
});

test("getPercentage", () => {
  let q = createQuota({ provider: "g", limit: 10 });
  q = recordUsage(q, 5);
  assert.equal(getPercentage(q), 0.5);
});

test("isNearLimit bij 80%", () => {
  let q = createQuota({ provider: "g", limit: 10, nearLimit: 0.8 });
  q = recordUsage(q, 7);
  assert.equal(isNearLimit(q), false);
  q = recordUsage(q, 1);
  assert.equal(isNearLimit(q), true);
});

test("isExhausted", () => {
  let q = createQuota({ provider: "g", limit: 3 });
  q = recordUsage(q, 3);
  assert.equal(isExhausted(q), true);
  assert.equal(getRemaining(q), 0);
});

test("resetIfExpired reset na window", () => {
  const now = 1000;
  let q = createQuota({ provider: "g", limit: 5, windowMs: 1000, now });
  q = recordUsage(q, 5, now);
  assert.equal(isExhausted(q, now), true);
  const later = now + 2000;
  const r = resetIfExpired(q, later);
  assert.equal(r.used, 0);
  assert.equal(isExhausted(r, later), false);
});

test("quotaSummary", () => {
  let q = createQuota({ provider: "gemini", limit: 20 });
  q = recordUsage(q, 16);
  const s = quotaSummary(q);
  assert.equal(s.provider, "gemini");
  assert.equal(s.used, 16);
  assert.equal(s.limit, 20);
  assert.equal(s.remaining, 4);
  assert.equal(s.nearLimit, true);
  assert.equal(s.exhausted, false);
});

test("msUntilReset", () => {
  const now = 5000;
  const q = createQuota({ provider: "g", limit: 5, windowMs: 10000, now });
  assert.equal(msUntilReset(q, now), 10000);
});
