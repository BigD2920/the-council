// Tests voor de meetlat (scripts/bench.mjs + bench/tasks/*.json, roadmap stap 2).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadTasks, validateTask, verifyBench, runTask, score, recordRun, listRuns, compareRuns, EXPECTED_TASKS } from "./bench.mjs";

const tasks = loadTasks();

test("de meetlat heeft 20 vaste taken met unieke id's en alle velden", () => {
  assert.equal(tasks.length, EXPECTED_TASKS);
  assert.equal(new Set(tasks.map(t => t.id)).size, EXPECTED_TASKS);
  for (const task of tasks) assert.deepEqual(validateTask(task), [], task.id);
});

test("elke taak is een echte opgave: startcode faalt en oplossing slaagt", () => {
  const first = tasks[0];
  assert.equal(runTask(first, first.files).passed, false, "startcode moet falen");
  assert.equal(runTask(first, { ...first.files, ...first.solution }).passed, true, "oplossing moet slagen");
  assert.deepEqual(verifyBench(tasks), []);
});

test("de score weegt kwaliteit 50%, kosten 25% en tijd 25%", () => {
  assert.equal(score({ passed: 20, total: 20, modelCalls: 0, seconds: 0 }).total, 1);
  assert.equal(score({ passed: 0, total: 20, modelCalls: 40, seconds: 1200 }).total, 0);
  // 10 van 20 goed, 20 aanroepen (de helft van het budget), 600 seconden (de helft): 0,5 x 0,5 + 0,25 x 0,5 + 0,25 x 0,5 = 0,5
  const half = score({ passed: 10, total: 20, modelCalls: 20, seconds: 600 });
  assert.equal(half.quality, 0.5);
  assert.equal(half.cost, 0.5);
  assert.equal(half.time, 0.5);
  assert.equal(half.total, 0.5);
});

test("de score zakt niet onder 0 bij meer aanroepen of tijd dan het budget", () => {
  const slow = score({ passed: 20, total: 20, modelCalls: 999, seconds: 99999 });
  assert.equal(slow.cost, 0);
  assert.equal(slow.time, 0);
  assert.equal(slow.total, 0.5);
});

test("een kapotte taak wordt gemeld door verifyBench", () => {
  const kapot = { id: "kapot", title: "x", prompt: "x", files: { "index.mjs": "export const a = 1;\n" }, test: "import test from \"node:test\";\nimport assert from \"node:assert/strict\";\nimport { a } from \"./index.mjs\";\ntest(\"a\", () => assert.equal(a, 1));\n", solution: { "index.mjs": "export const a = 2;\n" } };
  const issues = verifyBench([kapot]);
  assert.ok(issues.some(i => i.includes("startcode slaagt al")));
  assert.ok(issues.some(i => i.includes("oplossing slaagt niet")));
  assert.ok(issues.some(i => i.includes("verwacht 20 taken")));
});

test("een run wordt bewaard met geslaagd, totaal, aanroepen, seconden en score", () => {
  const dir = mkdtempSync(join(tmpdir(), "council-bench-results-"));
  try {
    const entry = recordRun({ version: "v0.2.84", date: "2026-12-20T18:00:00.000Z", passed: 10, modelCalls: 20, seconds: 600 }, dir);
    assert.equal(entry.passed, 10);
    assert.equal(entry.total, 20);
    assert.equal(entry.modelCalls, 20);
    assert.equal(entry.seconds, 600);
    assert.equal(entry.score, 0.5);
    const runs = listRuns(dir);
    assert.equal(runs.length, 1);
    assert.deepEqual(runs[0], entry);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("listRuns geeft de runs oudste eerst en compareRuns meldt een daling", () => {
  const dir = mkdtempSync(join(tmpdir(), "council-bench-results-"));
  try {
    recordRun({ version: "nieuw", date: "2026-12-20T19:00:00.000Z", passed: 15, modelCalls: 0, seconds: 0 }, dir);
    recordRun({ version: "oud", date: "2026-12-20T18:00:00.000Z", passed: 20, modelCalls: 0, seconds: 0 }, dir);
    const runs = listRuns(dir);
    assert.deepEqual(runs.map(r => r.version), ["oud", "nieuw"]);
    const cmp = compareRuns(runs[0], runs[1]);
    assert.equal(cmp.dropped, true);
    assert.ok(cmp.delta < 0);
    assert.equal(compareRuns(runs[1], runs[1]).dropped, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
