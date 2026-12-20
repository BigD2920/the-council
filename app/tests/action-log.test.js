import test from "node:test";
import assert from "node:assert/strict";
import {
  appendEntry, verifyChain, lastHash, logSummary, formatEntry, hashEntry, GENESIS_HASH,
} from "../src/action-log.js";

test("appendEntry eerste entry prevHash genesis", () => {
  const r = appendEntry([], { action: "open_url", token: "t1", result: "ok", time: 100 });
  assert.equal(r.ok, true);
  assert.equal(r.entry.prevHash, GENESIS_HASH);
  assert.equal(r.entry.hash.length, 64);
});

test("appendEntry keten", () => {
  let entries = [];
  let r = appendEntry(entries, { action: "a", token: "t1", result: "ok", time: 100 });
  entries = r.entries;
  r = appendEntry(entries, { action: "b", token: "t2", result: "ok", time: 200 });
  entries = r.entries;
  assert.equal(entries.length, 2);
  assert.equal(entries[1].prevHash, entries[0].hash);
});

test("verifyChain geldig", () => {
  let entries = [];
  entries = appendEntry(entries, { action: "a", token: "t1", result: "ok", time: 100 }).entries;
  entries = appendEntry(entries, { action: "b", token: "t2", result: "ok", time: 200 }).entries;
  const v = verifyChain(entries);
  assert.equal(v.ok, true);
  assert.equal(v.length, 2);
});

test("verifyChain tampered hash -> fail", () => {
  let entries = [];
  entries = appendEntry(entries, { action: "a", token: "t1", result: "ok", time: 100 }).entries;
  entries = appendEntry(entries, { action: "b", token: "t2", result: "ok", time: 200 }).entries;
  entries[1].hash = "a".repeat(64);
  const v = verifyChain(entries);
  assert.equal(v.ok, false);
});

test("verifyChain tampered prevHash -> fail", () => {
  let entries = [];
  entries = appendEntry(entries, { action: "a", token: "t1", result: "ok", time: 100 }).entries;
  entries = appendEntry(entries, { action: "b", token: "t2", result: "ok", time: 200 }).entries;
  entries[1].prevHash = "b".repeat(64);
  const v = verifyChain(entries);
  assert.equal(v.ok, false);
});

test("verifyChain leeg -> ok", () => {
  assert.equal(verifyChain([]).ok, true);
});

test("lastHash", () => {
  let entries = [];
  entries = appendEntry(entries, { action: "a", token: "t1", result: "ok", time: 100 }).entries;
  assert.equal(lastHash(entries), entries[0].hash);
  assert.equal(lastHash([]), GENESIS_HASH);
});

test("logSummary", () => {
  let entries = [];
  entries = appendEntry(entries, { action: "open_url", token: "t1", result: "ok", time: 100 }).entries;
  entries = appendEntry(entries, { action: "open_url", token: "t2", result: "fail", time: 200 }).entries;
  const s = logSummary(entries);
  assert.equal(s.total, 2);
  assert.equal(s.byAction.open_url, 2);
  assert.equal(s.firstTime, 100);
  assert.equal(s.lastTime, 200);
});

test("formatEntry", () => {
  const e = appendEntry([], { action: "copy_text", token: "t", result: "ok", time: 100 }).entry;
  const s = formatEntry(e);
  assert.match(s, /copy_text/);
  assert.match(s, /token=t/);
});

test("hashEntry deterministic", () => {
  const e = { action: "a", token: "t", result: "ok", time: 100 };
  const h1 = hashEntry(e, GENESIS_HASH);
  const h2 = hashEntry(e, GENESIS_HASH);
  assert.equal(h1, h2);
});