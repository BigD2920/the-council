import test from "node:test";
import assert from "node:assert/strict";
import { scopeKey, filterByScope, groupByScope, hasLeak, normalizeScope } from "../src/memory-scope.js";

test("normalizeScope null", () => {
  assert.equal(normalizeScope(null), null);
  assert.equal(normalizeScope("  "), null);
  assert.equal(normalizeScope("proj1"), "proj1");
});

test("scopeKey", () => {
  assert.equal(scopeKey({ scope: "p1" }), "p1");
  assert.equal(scopeKey({ project: "p2" }), "p2");
  assert.equal(scopeKey({}), null);
});

test("filterByScope isoleert", () => {
  const mems = [
    { text: "a", scope: "p1" },
    { text: "b", scope: "p2" },
    { text: "c" },
  ];
  const r = filterByScope(mems, "p1");
  assert.equal(r.length, 2);
  assert.ok(r.some((m) => m.text === "a"));
  assert.ok(r.some((m) => m.text === "c"));
});

test("groupByScope", () => {
  const mems = [{ text: "a", scope: "p1" }, { text: "b", scope: "p1" }, { text: "c" }];
  const g = groupByScope(mems);
  assert.equal(g.p1.length, 2);
  assert.equal(g.__global__.length, 1);
});

test("hasLeak detecteert lek", () => {
  const mems = [{ text: "a", scope: "p1" }, { text: "b", scope: "p2" }];
  assert.equal(hasLeak(mems, "p1"), true);
  const mems2 = [{ text: "a", scope: "p1" }, { text: "c" }];
  assert.equal(hasLeak(mems2, "p1"), false);
});
