import test from "node:test";
import assert from "node:assert/strict";
import { buildQuotaCard, quotaStatus, quotaCardText, STATUS_OK, STATUS_NEAR, STATUS_EXHAUSTED } from "../src/quota-card.js";

test("quotaStatus ok", () => {
  assert.equal(quotaStatus({ exhausted: false, nearLimit: false }), STATUS_OK);
});

test("quotaStatus near", () => {
  assert.equal(quotaStatus({ exhausted: false, nearLimit: true }), STATUS_NEAR);
});

test("quotaStatus exhausted", () => {
  assert.equal(quotaStatus({ exhausted: true, nearLimit: true }), STATUS_EXHAUSTED);
});

test("buildQuotaCard basis", () => {
  const card = buildQuotaCard({
    title: "Gebruik",
    summaries: [
      { provider: "groq", used: 5, limit: 10, remaining: 5, percentage: 0.5, nearLimit: false, exhausted: false, msUntilReset: 60000 },
    ],
  });
  assert.equal(card.title, "Gebruik");
  assert.equal(card.items.length, 1);
  assert.equal(card.items[0].provider, "groq");
  assert.equal(card.items[0].remaining, 5);
  assert.equal(card.overallStatus, STATUS_OK);
});

test("buildQuotaCard overall exhausted", () => {
  const card = buildQuotaCard({
    summaries: [
      { provider: "groq", used: 10, limit: 10, remaining: 0, percentage: 1, nearLimit: true, exhausted: true, msUntilReset: 60000 },
      { provider: "gemini", used: 1, limit: 10, remaining: 9, percentage: 0.1, nearLimit: false, exhausted: false, msUntilReset: 60000 },
    ],
  });
  assert.equal(card.overallStatus, STATUS_EXHAUSTED);
  assert.equal(card.hasExhausted, true);
  assert.equal(card.totalProviders, 2);
});

test("buildQuotaCard leeg", () => {
  const card = buildQuotaCard({ summaries: [] });
  assert.equal(card.items.length, 0);
  assert.equal(card.totalProviders, 0);
});

test("quotaCardText", () => {
  const card = buildQuotaCard({
    summaries: [{ provider: "groq", used: 5, limit: 10, remaining: 5, percentage: 0.5, nearLimit: false, exhausted: false, msUntilReset: 60000 }],
  });
  const t = quotaCardText(card);
  assert.ok(t.includes("groq"));
  assert.ok(t.includes("5/10"));
});
