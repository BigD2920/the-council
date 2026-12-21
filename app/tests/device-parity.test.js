import test from "node:test";
import assert from "node:assert/strict";
import { buildMatrix, parityGaps, parityScore, normalizeState, FEATURE_STATES } from "../src/device-parity.js";

test("buildMatrix", () => {
  const m = buildMatrix({ features: [{ name: "login", platforms: { windows: true, mac: false } }], platforms: ["windows", "mac"] });
  assert.equal(m.features.length, 1);
  assert.equal(m.features[0].states.windows, FEATURE_STATES.IMPLEMENTED);
  assert.equal(m.features[0].states.mac, FEATURE_STATES.MISSING);
});

test("parityGaps", () => {
  const m = buildMatrix({ features: [{ name: "login", platforms: { windows: true, mac: false } }], platforms: ["windows", "mac"] });
  const gaps = parityGaps(m);
  assert.equal(gaps.length, 1);
  assert.ok(gaps[0].missingOn.includes("mac"));
});

test("parityScore", () => {
  const m = buildMatrix({ features: [{ name: "login", platforms: { windows: true, mac: true } }], platforms: ["windows", "mac"] });
  assert.equal(parityScore(m), 1);
});

test("normalizeState partial", () => {
  assert.equal(normalizeState("wip"), FEATURE_STATES.PARTIAL);
  assert.equal(normalizeState(true), FEATURE_STATES.IMPLEMENTED);
});
