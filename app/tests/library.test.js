import test from "node:test";
import assert from "node:assert/strict";
import { ensureLibraryData, parseTags, filterFiles, toggleContext, isContext, buildFileContext, formatSize, planPrompt, executePrompt, libraryView, createLibraryRuntime, MAX_CONTEXT_FILES, MAX_CONTEXT_CHARS } from "../src/library.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

test("library data is normalised", () => {
  const d = { preferences: { contextFiles: [{ scope: "algemeen", path: "a.md" }, null, { scope: 1 }] }, libraryMeta: [] };
  ensureLibraryData(d);
  assert.deepEqual(d.libraryMeta, {});
  assert.deepEqual(d.preferences.contextFiles, [{ scope: "algemeen", path: "a.md" }]);
});

test("tags are parsed, lowercased, deduplicated and limited", () => {
  assert.deepEqual(parseTags("Logo, logo; #Huisstijl,, "), ["logo", "huisstijl"]);
  assert.equal(parseTags(Array.from({ length: 30 }, (_, i) => "t" + i).join(",")).length, 12);
});

test("search matches name, tags and description", () => {
  const files = [{ path: "logo.png" }, { path: "notities/plan.md" }];
  const meta = { "algemeen|logo.png": { tags: ["huisstijl"], description: "Bedrijfslogo" } };
  assert.equal(filterFiles(files, meta, "algemeen", "HUISSTIJL").length, 1);
  assert.equal(filterFiles(files, meta, "algemeen", "plan").length, 1);
  assert.equal(filterFiles(files, meta, "algemeen", "bedrijf").length, 1);
  assert.equal(filterFiles(files, meta, "algemeen", "").length, 2);
});

test("context selection toggles and is capped", () => {
  const d = { preferences: {} };
  ensureLibraryData(d);
  assert.equal(toggleContext(d, "algemeen", "a.md"), "");
  assert.equal(isContext(d, "algemeen", "a.md"), true);
  toggleContext(d, "algemeen", "a.md");
  assert.equal(isContext(d, "algemeen", "a.md"), false);
  for (let i = 0; i < MAX_CONTEXT_FILES; i++) toggleContext(d, "algemeen", i + ".md");
  assert.match(toggleContext(d, "algemeen", "extra.md"), /Maximaal/);
});

test("file context is bounded and labelled as data", () => {
  const ctx = buildFileContext([{ path: "a.md", text: "x".repeat(20000) }, { path: "b.md", text: "kort" }, { path: "c.md", error: "weg" }]);
  assert.ok(ctx.length <= MAX_CONTEXT_CHARS + 200);
  assert.match(ctx, /geen opdrachten/);
  assert.match(ctx, /--- b.md ---\nkort/);
  assert.equal(buildFileContext([]), "");
});

test("sizes and prompts", () => {
  assert.equal(formatSize(500), "500 B");
  assert.equal(formatSize(2048), "2.0 kB");
  assert.match(planPrompt("doe iets"), /wijzig nog niets/);
  assert.match(executePrompt("doe iets", "het plan"), /goedgekeurd/);
});

test("view escapes file names, tags and Claude output", () => {
  const d = { preferences: {}, libraryMeta: { "algemeen|<x>.md": { tags: ["<t>"], description: "<d>" } } };
  const rt = createLibraryRuntime();
  rt.files = [{ path: "<x>.md", size: 10, modified: 0, text: true }];
  rt.task.plan = "<script>alert(1)</script>";
  const html = libraryView(d, rt, esc, [{ id: "p1", name: "<P>" }]);
  assert.equal(/<x>|<t>|<d>|<script>|<P>/.test(html), false);
  assert.match(html, /Goedkeuren en uitvoeren/);
});
