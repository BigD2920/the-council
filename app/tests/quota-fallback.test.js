import test from "node:test";
import assert from "node:assert/strict";
import { pickFallback, shouldFallback, fallbackChain } from "../src/quota-fallback.js";

const providers = [
  { id: "groq", priority: 2, cost: 1 },
  { id: "gemini", priority: 1, cost: 2 },
  { id: "openrouter", priority: 0, cost: 3 },
];

test("pickFallback kiest hoogste score", () => {
  const res = pickFallback({ current: null, providers });
  assert.ok(res.chosen);
  assert.equal(res.chosen.id, "groq");
});

test("pickFallback sluit huidige uit", () => {
  const res = pickFallback({ current: { id: "groq" }, providers });
  assert.ok(res.chosen);
  assert.notEqual(res.chosen.id, "groq");
});

test("pickFallback geen providers", () => {
  const res = pickFallback({ providers: [] });
  assert.equal(res.chosen, null);
  assert.equal(res.reason, "no_providers");
});

test("pickFallback beschikbare provider bij exhausted", () => {
  const quotas = {
    groq: { used: 10, limit: 10, windowStart: 0, windowMs: 1000000 },
    gemini: { used: 0, limit: 10, windowStart: 0, windowMs: 1000000 },
  };
  const res = pickFallback({ current: { id: "groq" }, providers, quotas, now: 500 });
  assert.ok(res.chosen);
  assert.equal(res.chosen.id, "gemini");
});

test("shouldFallback true bij near limit", () => {
  const q = { used: 9, limit: 10, windowStart: 0, windowMs: 1000000, nearLimit: 0.8 };
  assert.equal(shouldFallback(q, 500), true);
});

test("shouldFallback false na reset", () => {
  const q = { used: 9, limit: 10, windowStart: 0, windowMs: 100, nearLimit: 0.8 };
  assert.equal(shouldFallback(q, 500), false);
});

test("fallbackChain geen lus", () => {
  const quotas = {
    groq: { used: 10, limit: 10, windowStart: 0, windowMs: 1000000, nearLimit: 0.8 },
    gemini: { used: 10, limit: 10, windowStart: 0, windowMs: 1000000, nearLimit: 0.8 },
    openrouter: { used: 0, limit: 10, windowStart: 0, windowMs: 1000000, nearLimit: 0.8 },
  };
  const chain = fallbackChain({ start: { id: "groq" }, providers, quotas, now: 500, maxSteps: 5 });
  const ids = chain.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("fallbackChain stopt bij beschikbare", () => {
  const quotas = {
    groq: { used: 10, limit: 10, windowStart: 0, windowMs: 1000000, nearLimit: 0.8 },
    gemini: { used: 0, limit: 10, windowStart: 0, windowMs: 1000000, nearLimit: 0.8 },
  };
  const chain = fallbackChain({ start: { id: "groq" }, providers, quotas, now: 500, maxSteps: 5 });
  assert.ok(chain.length >= 1);
});
