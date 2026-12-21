import test from "node:test";
import assert from "node:assert/strict";
import {
  WATCH_LIMITS,
  createWatchState,
  setWatchEnabled,
  pruneWatchTimestamps,
  watchBudgetLeft,
  decideScreenWatch,
  watchStatusText,
} from "../src/screen-watch.js";

const NOW = 1_800_000_000_000;
const LIMITS = { intervalMs: 1000, diffThreshold: 0.02, maxPerWindow: 2, windowMs: 60_000 };

function enabledState() {
  return { enabled: true, timestamps: [] };
}

test("standaardwaarden zijn gratis-quota-vriendelijk", () => {
  assert.equal(WATCH_LIMITS.intervalMs, 8000);
  assert.equal(WATCH_LIMITS.diffThreshold, 0.02);
  assert.equal(WATCH_LIMITS.maxPerWindow, 6);
  assert.equal(WATCH_LIMITS.windowMs, 600000);
  assert.deepEqual(createWatchState(), { enabled: false, timestamps: [] });
});

test("uitgeschakeld doet niets en wacht", () => {
  const r = decideScreenWatch(createWatchState(), { now: NOW, diff: 1 });
  assert.equal(r.action, "wait");
  assert.equal(r.reason, "uit");
  assert.deepEqual(r.state, { enabled: false, timestamps: [] });
});

test("gepauzeerd, bezig of geen beeld wacht zonder budget te verbruiken", () => {
  const s = enabledState();
  for (const [extra, reason] of [[{ paused: true }, "gepauzeerd"], [{ busy: true }, "bezig"], [{ hasFrame: false }, "geen-beeld"]]) {
    const r = decideScreenWatch(s, { now: NOW, diff: 0.9, ...extra }, LIMITS);
    assert.equal(r.action, "wait");
    assert.equal(r.reason, reason);
    assert.deepEqual(r.state.timestamps, []);
  }
});

test("kleine verandering of ontbrekende diff wordt overgeslagen", () => {
  const r = decideScreenWatch(enabledState(), { now: NOW, diff: 0.01 }, LIMITS);
  assert.equal(r.action, "skip");
  assert.equal(r.reason, "geen-verandering");
  const nan = decideScreenWatch(enabledState(), { now: NOW, diff: NaN }, LIMITS);
  assert.equal(nan.action, "skip");
  assert.equal(nan.reason, "geen-verandering");
});

test("eerste echte verandering start een analyse en registreert het tijdstip", () => {
  const r = decideScreenWatch(enabledState(), { now: NOW, diff: 0.05 }, LIMITS);
  assert.equal(r.action, "analyze");
  assert.equal(r.reason, "verandering");
  assert.deepEqual(r.state.timestamps, [NOW]);
});

test("binnen het minimuminterval wordt niet nogmaals geanalyseerd", () => {
  const first = decideScreenWatch(enabledState(), { now: NOW, diff: 0.05 }, LIMITS);
  const tooSoon = decideScreenWatch(first.state, { now: NOW + 500, diff: 0.5 }, LIMITS);
  assert.equal(tooSoon.action, "skip");
  assert.equal(tooSoon.reason, "net-geanalyseerd");
  assert.deepEqual(tooSoon.state.timestamps, [NOW]);
});

test("na het minimuminterval mag een nieuwe verandering weer", () => {
  const first = decideScreenWatch(enabledState(), { now: NOW, diff: 0.05 }, LIMITS);
  const later = decideScreenWatch(first.state, { now: NOW + 1000, diff: 0.3 }, LIMITS);
  assert.equal(later.action, "analyze");
  assert.deepEqual(later.state.timestamps, [NOW, NOW + 1000]);
});

test("budget per venster stopt analyses en loopt daarna weer leeg", () => {
  let s = decideScreenWatch(enabledState(), { now: NOW, diff: 0.5 }, LIMITS).state;
  s = decideScreenWatch(s, { now: NOW + 2000, diff: 0.5 }, LIMITS).state;
  const vol = decideScreenWatch(s, { now: NOW + 4000, diff: 0.9 }, LIMITS);
  assert.equal(vol.action, "skip");
  assert.equal(vol.reason, "budget-op");
  assert.equal(watchBudgetLeft(vol.state, NOW + 4000, LIMITS), 0);
  const na = decideScreenWatch(vol.state, { now: NOW + 60_001, diff: 0.9 }, LIMITS);
  assert.equal(na.action, "analyze");
  assert.deepEqual(na.state.timestamps, [NOW + 2000, NOW + 60_001]);
});

test("aan- en uitzetten behoudt het gebruikte budget binnen het venster", () => {
  const s = { enabled: true, timestamps: [NOW] };
  const uit = setWatchEnabled(s, false, NOW + 1000);
  assert.equal(uit.enabled, false);
  assert.deepEqual(uit.timestamps, [NOW]);
  const weerAan = setWatchEnabled(uit, true, NOW + 2000);
  assert.equal(weerAan.enabled, true);
  assert.deepEqual(weerAan.timestamps, [NOW]);
  assert.deepEqual(setWatchEnabled(s, false, NOW + 600_001).timestamps, []);
});

test("prune en budget rekenen alleen met geldige tijdstippen binnen het venster", () => {
  const s = { enabled: true, timestamps: [NOW - 120_000, NOW - 10_000, NOW, NaN] };
  assert.deepEqual(pruneWatchTimestamps(s, NOW, 60_000), [NOW - 10_000, NOW]);
  assert.equal(watchBudgetLeft(s, NOW, LIMITS), 0);
  assert.equal(watchBudgetLeft(createWatchState(), NOW, LIMITS), 2);
});

test("statusregel toont aan/uit, tegoed en drempel", () => {
  const uit = watchStatusText(createWatchState(), NOW, LIMITS);
  assert.match(uit, /uit/);
  assert.match(uit, /max 2 analyses per 1 min/);
  const aan = watchStatusText({ enabled: true, timestamps: [NOW - 5000] }, NOW, LIMITS);
  assert.match(aan, /aan/);
  assert.match(aan, /1\/2 analyses/);
  assert.match(aan, /drempel 2%/);
  assert.match(aan, /elke 1 s/);
});
