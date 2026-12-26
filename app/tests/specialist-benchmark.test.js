import test from "node:test";
import assert from "node:assert/strict";
import {
  scoreDelta, improvementPercent, compareResults, benchmarkSummary, formatBenchmark,
  DEFAULT_IMPROVEMENT_THRESHOLD,
} from "../src/specialist-benchmark.js";

test("scoreDelta", () => {
  assert.equal(scoreDelta(80, 60), 20);
  assert.equal(scoreDelta(50, 60), -10);
});

test("improvementPercent", () => {
  assert.equal(improvementPercent(80, 60), (20/60)*100);
  assert.equal(improvementPercent(80, 0), null);
});

test("compareResults multi wint", () => {
  const r = compareResults({ multiScore: 80, singleScore: 60, threshold: 5 });
  assert.equal(r.winner, "multi");
  assert.equal(r.significant, true);
});

test("compareResults single wint", () => {
  const r = compareResults({ multiScore: 50, singleScore: 70, threshold: 5 });
  assert.equal(r.winner, "single");
});

test("compareResults tie", () => {
  const r = compareResults({ multiScore: 60, singleScore: 62, threshold: 5 });
  assert.equal(r.winner, "tie");
});

test("benchmarkSummary", () => {
  const runs = [
    { multiScore: 80, singleScore: 60 },
    { multiScore: 50, singleScore: 70 },
    { multiScore: 61, singleScore: 60 },
  ];
  const s = benchmarkSummary(runs);
  assert.equal(s.total, 3);
  assert.equal(s.multiWins, 1);
  assert.equal(s.singleWins, 1);
  assert.equal(s.ties, 1);
});

test("formatBenchmark", () => {
  const s = formatBenchmark({ multiScore: 80, singleScore: 60 });
  assert.match(s, /winner=multi/);
});

test("DEFAULT_IMPROVEMENT_THRESHOLD", () => {
  assert.equal(DEFAULT_IMPROVEMENT_THRESHOLD, 5);
});