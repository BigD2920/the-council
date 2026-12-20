#!/usr/bin/env node
// Meetlat voor The Council (stap 2 van docs/specs/PRO_ROADMAP.md).
// Een vaste set van 20 kleine taken met een automatische controle. Werkt zonder
// betaalde diensten en zonder netwerk: alles draait lokaal met Node.
//
// Gebruik:
//   node scripts/bench.mjs verify
//       Controleert de meetlat zelf: elke taak moet falen op de startcode en slagen
//       met de meegeleverde oplossing.
//   node scripts/bench.mjs list
//       Toont alle taken.
//   node scripts/bench.mjs score --passed 15 --calls 30 --seconds 300 [--total 20]
//       Berekent de score: 0,5 x kwaliteit + 0,25 x kosten + 0,25 x tijd.
//   node scripts/bench.mjs record --version v0.2.84 --passed 15 --calls 30 --seconds 300
//       Bewaart de run in bench/results/ en waarschuwt als de score lager is dan de vorige run.
//   node scripts/bench.mjs history
//       Toont alle bewaarde runs.
import { readdirSync, readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const TASKS_DIR = resolve(here, "..", "bench", "tasks");
export const RESULTS_DIR = resolve(here, "..", "bench", "results");
export const EXPECTED_TASKS = 20;
/** Budget voor de kosten- en tijdfactor: 2 modelaanroepen en 60 seconden per taak. */
export const CALLS_BUDGET_PER_TASK = 2;
export const SECONDS_BUDGET_PER_TASK = 60;

/** Leest alle taakbestanden (bench/tasks/*.json) op volgorde van bestandsnaam. */
export function loadTasks(dir = TASKS_DIR) {
  const tasks = [];
  for (const file of readdirSync(dir).filter(name => name.endsWith(".json")).sort()) {
    const list = JSON.parse(readFileSync(join(dir, file), "utf8"));
    if (!Array.isArray(list)) throw new Error(`${file}: verwacht een lijst taken`);
    tasks.push(...list);
  }
  return tasks;
}

/** Controleert of een taak alle velden heeft die de meetlat nodig heeft. */
export function validateTask(task) {
  const issues = [];
  for (const key of ["id", "title", "prompt", "files", "test", "solution"]) {
    if (!task[key] || (typeof task[key] === "object" && Object.keys(task[key]).length === 0)) {
      issues.push(`${task.id || "?"}: veld '${key}' ontbreekt`);
    }
  }
  if (task.files && !task.files["index.mjs"]) issues.push(`${task.id}: startbestand 'index.mjs' ontbreekt`);
  if (task.solution && !task.solution["index.mjs"]) issues.push(`${task.id}: oplossing 'index.mjs' ontbreekt`);
  return issues;
}

/** Schrijft de bestanden en de test naar een tijdelijke map en draait `node --test`. */
export function runTask(task, files, { timeoutMs = 20_000 } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "council-bench-"));
  const started = Date.now();
  try {
    for (const [name, content] of Object.entries(files)) {
      const target = join(dir, name);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content);
    }
    writeFileSync(join(dir, "test.mjs"), task.test);
    // Geen geneste `node --test`: als de meetlat zelf vanuit `node --test` draait, geven we de
    // testrunner-context niet door; `node test.mjs` eindigt met status 1 zodra een test faalt.
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(process.execPath, ["test.mjs"], { cwd: dir, encoding: "utf8", timeout: timeoutMs, env });
    return { passed: result.status === 0, ms: Date.now() - started };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Controleert de hele meetlat. Geeft een lijst met problemen terug (leeg = in orde). */
export function verifyBench(tasks = loadTasks()) {
  const issues = [];
  if (tasks.length !== EXPECTED_TASKS) issues.push(`verwacht ${EXPECTED_TASKS} taken, gevonden ${tasks.length}`);
  const seen = new Set();
  for (const task of tasks) {
    if (seen.has(task.id)) issues.push(`dubbele id '${task.id}'`);
    seen.add(task.id);
    if (validateTask(task).length) {
      issues.push(...validateTask(task));
      continue;
    }
    if (runTask(task, task.files).passed) issues.push(`${task.id}: de startcode slaagt al; dit is geen echte opgave`);
    const solved = { ...task.files, ...task.solution };
    if (!runTask(task, solved).passed) issues.push(`${task.id}: de oplossing slaagt niet`);
  }
  return issues;
}

/**
 * Score = 0,5 x kwaliteit + 0,25 x kosten + 0,25 x tijd (zoals arXiv 2504.15228).
 * kwaliteit = geslaagd / totaal; kosten en tijd zijn 1 bij 0 aanroepen/0 seconden en
 * zakken lineair naar 0 zodra het budget (2 aanroepen en 60 seconden per taak) op is.
 */
export function score({ passed, total = EXPECTED_TASKS, modelCalls = 0, seconds = 0 }) {
  if (!(total > 0)) throw new Error("total moet groter zijn dan 0");
  const quality = Math.min(1, Math.max(0, passed / total));
  const cost = Math.max(0, 1 - modelCalls / (CALLS_BUDGET_PER_TASK * total));
  const time = Math.max(0, 1 - seconds / (SECONDS_BUDGET_PER_TASK * total));
  return { quality, cost, time, total: 0.5 * quality + 0.25 * cost + 0.25 * time };
}

/** Bestandsnaam voor een bewaarde run, bv. 2026-12-20T18-00-00Z-v0.2.84.json. */
export function runFileName(entry) {
  const stamp = String(entry.date).replace(/[:.]/g, "-");
  const version = String(entry.version || "onbekend").replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${stamp}-${version}.json`;
}

/** Bewaart een run (geslaagd, totaal, aanroepen, seconden, score) als JSON in bench/results/. */
export function recordRun(input, dir = RESULTS_DIR) {
  const total = input.total ?? EXPECTED_TASKS;
  const s = score({ passed: input.passed, total, modelCalls: input.modelCalls ?? 0, seconds: input.seconds ?? 0 });
  const entry = {
    date: input.date || new Date().toISOString(),
    version: input.version || "onbekend",
    passed: input.passed,
    total,
    quality: Number(s.quality.toFixed(4)),
    modelCalls: input.modelCalls ?? 0,
    seconds: input.seconds ?? 0,
    score: Number(s.total.toFixed(4)),
  };
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, runFileName(entry)), JSON.stringify(entry, null, 2) + "\n");
  return entry;
}

/** Leest alle bewaarde runs, oudste eerst. */
export function listRuns(dir = RESULTS_DIR) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter(name => name.endsWith(".json"))
    .sort()
    .map(name => JSON.parse(readFileSync(join(dir, name), "utf8")))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

/** Vergelijkt twee runs: is de score gedaald? */
export function compareRuns(previous, current) {
  const delta = Number((current.score - previous.score).toFixed(4));
  return { delta, dropped: delta < 0 };
}

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index > 0 && process.argv[index + 1] !== undefined ? process.argv[index + 1] : fallback;
}

function main() {
  const command = process.argv[2] || "verify";
  if (command === "list") {
    for (const task of loadTasks()) console.log(`${task.id}\t${task.title}`);
    return 0;
  }
  if (command === "score") {
    const total = Number(arg("total", EXPECTED_TASKS));
    const result = score({
      passed: Number(arg("passed", 0)),
      total,
      modelCalls: Number(arg("calls", 0)),
      seconds: Number(arg("seconds", 0)),
    });
    console.log(JSON.stringify({
      kwaliteit: Number(result.quality.toFixed(4)),
      kosten: Number(result.cost.toFixed(4)),
      tijd: Number(result.time.toFixed(4)),
      score: Number(result.total.toFixed(4)),
    }, null, 2));
    return 0;
  }
  if (command === "record") {
    const runs = listRuns();
    const previous = runs.length ? runs[runs.length - 1] : null;
    const entry = recordRun({
      version: arg("version", "onbekend"),
      passed: Number(arg("passed", 0)),
      total: Number(arg("total", EXPECTED_TASKS)),
      modelCalls: Number(arg("calls", 0)),
      seconds: Number(arg("seconds", 0)),
    });
    console.log(JSON.stringify(entry, null, 2));
    if (previous) {
      const cmp = compareRuns(previous, entry);
      if (cmp.dropped) console.error(`::warning::Bench-score gedaald: ${previous.score} (${previous.version}) → ${entry.score} (${entry.version}), verschil ${cmp.delta}`);
      else console.log(`Bench-score niet gedaald (vorige ${previous.score}, nu ${entry.score}).`);
    }
    return 0;
  }
  if (command === "history") {
    for (const run of listRuns()) console.log(`${run.date}\t${run.version}\t${run.passed}/${run.total}\t${run.score}`);
    return 0;
  }
  if (command === "verify") {
    const tasks = loadTasks();
    const issues = verifyBench(tasks);
    if (issues.length) {
      for (const issue of issues) console.error(`::error::${issue}`);
      return 1;
    }
    console.log(`Meetlat in orde: ${tasks.length} taken, elke startcode faalt en elke oplossing slaagt.`);
    return 0;
  }
  console.error(`Onbekende opdracht '${command}'. Gebruik: verify, list, score, record of history.`);
  return 2;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main());
}
