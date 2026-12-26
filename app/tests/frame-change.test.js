import test from "node:test";
import assert from "node:assert/strict";
import {
  frameSignature, diffRatio, changedRegions, shouldSendFrame,
  DEFAULT_THRESHOLD, DEFAULT_MIN_INTERVAL_MS,
} from "../src/frame-change.js";

test("frameSignature", () => {
  assert.equal(frameSignature([1,2,3]), "3:6");
  assert.equal(frameSignature([]), "0:0");
});

test("diffRatio identiek -> 0", () => {
  assert.equal(diffRatio([1,2,3], [1,2,3]), 0);
});

test("diffRatio volledig anders -> 1", () => {
  assert.equal(diffRatio([1,2,3], [4,5,6]), 1);
});

test("diffRatio gedeeltelijk", () => {
  const r = diffRatio([1,2,3,4], [1,9,3,9]);
  assert.equal(r, 0.5);
});

test("changedRegions", () => {
  const r = changedRegions([1,1,1,1], [2,1,1,1], { gridSize: 2 });
  assert.ok(Array.isArray(r));
  assert.ok(r.length >= 1);
});

test("shouldSendFrame eerste frame -> send", () => {
  const r = shouldSendFrame(null, [1,2,3], { now: 1000 });
  assert.equal(r.send, true);
  assert.equal(r.reason, "eerste frame");
});

test("shouldSendFrame te snel -> niet send", () => {
  const r = shouldSendFrame([1,2,3], [4,5,6], { lastSentAt: 990, now: 1000, minIntervalMs: 250 });
  assert.equal(r.send, false);
  assert.equal(r.reason, "te snel");
});

test("shouldSendFrame significante wijziging -> send", () => {
  const r = shouldSendFrame([1,2,3,4], [9,9,9,9], { lastSentAt: 0, now: 1000, threshold: 0.5 });
  assert.equal(r.send, true);
});

test("shouldSendFrame geen wijziging -> niet send", () => {
  const r = shouldSendFrame([1,2,3,4], [1,2,3,4], { lastSentAt: 0, now: 1000, threshold: 0.5 });
  assert.equal(r.send, false);
});

test("constants", () => {
  assert.equal(DEFAULT_THRESHOLD, 0.05);
  assert.equal(DEFAULT_MIN_INTERVAL_MS, 250);
});