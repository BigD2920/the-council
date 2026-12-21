import test from "node:test";
import assert from "node:assert/strict";
import { searchMemories, matchesTags, searchSummary, normalizeQuery } from "../src/memory-search.js";

test("normalizeQuery", () => {
  assert.equal(normalizeQuery("  Foo  "), "foo");
});

test("searchMemories substring", () => {
  const mems = [{ text: "prefereert donker thema" }, { text: "gebruikt lichte achtergrond" }];
  const r = searchMemories(mems, { query: "donker" });
  assert.equal(r.length, 1);
  assert.equal(r[0].text, "prefereert donker thema");
});

test("searchMemories lege query geeft alles", () => {
  const mems = [{ text: "a" }, { text: "b" }];
  const r = searchMemories(mems, { query: "" });
  assert.equal(r.length, 2);
});

test("matchesTags", () => {
  const m = { text: "x", tags: ["ui", "theme"] };
  assert.equal(matchesTags(m, ["ui"]), true);
  assert.equal(matchesTags(m, ["ui", "theme"]), true);
  assert.equal(matchesTags(m, ["backend"]), false);
});

test("searchMemories met tags", () => {
  const mems = [{ text: "a", tags: ["ui"] }, { text: "b", tags: ["backend"] }];
  const r = searchMemories(mems, { tags: ["ui"] });
  assert.equal(r.length, 1);
});

test("searchMemories limit", () => {
  const mems = Array.from({ length: 10 }, (_, i) => ({ text: `item ${i}` }));
  const r = searchMemories(mems, { limit: 3 });
  assert.equal(r.length, 3);
});

test("searchSummary", () => {
  const mems = [{ text: "a" }, { text: "b" }];
  const s = searchSummary(mems, { query: "a" });
  assert.equal(s.total, 2);
  assert.equal(s.matched, 1);
});
