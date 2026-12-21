import test from "node:test";
import assert from "node:assert/strict";
import { buildReport, reportSummary } from "../src/completion-report.js";

test("buildReport verified", () => {
  const r = buildReport([{ taskId: 1, evidence: { files_changed: true, tests_green: true } }]);
  assert.equal(r.counts.verified, 1);
  assert.equal(r.counts.rejected, 0);
});

test("buildReport mixed", () => {
  const r = buildReport([
    { taskId: 1, evidence: { files_changed: true, tests_green: true } },
    { taskId: 2, evidence: {} },
  ]);
  assert.equal(r.counts.total, 2);
  assert.equal(r.counts.verified, 1);
  assert.equal(r.counts.rejected, 1);
});

test("reportSummary", () => {
  const r = buildReport([{ taskId: 1, evidence: { files_changed: true, tests_green: true } }]);
  const s = reportSummary(r);
  assert.ok(s.includes("1/1"));
});

test("topMissing", () => {
  const r = buildReport([{ taskId: 1, evidence: {} }]);
  assert.ok(Array.isArray(r.topMissing));
  assert.ok(r.topMissing.length > 0);
});
