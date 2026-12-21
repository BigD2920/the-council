import test from "node:test";
import assert from "node:assert/strict";
import { verifyCompletion, isArtifactPresent, STATUS_VERIFIED, STATUS_REJECTED, STATUS_PARTIAL } from "../src/completion-verify.js";

test("isArtifactPresent boolean", () => {
  assert.equal(isArtifactPresent({ a: true }, "a"), true);
  assert.equal(isArtifactPresent({ a: false }, "a"), false);
});

test("isArtifactPresent string/array", () => {
  assert.equal(isArtifactPresent({ a: "x" }, "a"), true);
  assert.equal(isArtifactPresent({ a: "" }, "a"), false);
  assert.equal(isArtifactPresent({ a: [1] }, "a"), true);
  assert.equal(isArtifactPresent({ a: [] }, "a"), false);
});

test("verifyCompletion verified", () => {
  const r = verifyCompletion({ evidence: { files_changed: true, tests_green: true } });
  assert.equal(r.status, STATUS_VERIFIED);
  assert.equal(r.missing.length, 0);
});

test("verifyCompletion rejected", () => {
  const r = verifyCompletion({ evidence: {} });
  assert.equal(r.status, STATUS_REJECTED);
  assert.equal(r.present.length, 0);
});

test("verifyCompletion partial", () => {
  const r = verifyCompletion({ evidence: { files_changed: true } });
  assert.equal(r.status, STATUS_PARTIAL);
  assert.ok(r.missing.includes("tests_green"));
});

test("verifyCompletion custom required", () => {
  const r = verifyCompletion({ evidence: { pr_link: "http://x" }, required: ["pr_link"] });
  assert.equal(r.status, STATUS_VERIFIED);
});
