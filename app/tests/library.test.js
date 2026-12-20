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

import { tokenizeQuery, rankLibrarySnippets, buildCitedFileContext, searchLibraryContent } from "../src/library.js";

test("lokale BM25 snippet-ranking en bronvermelding met regelnummers (Hybride RAG, €0)", async () => {
  assert.deepEqual(tokenizeQuery("Café, Whisper AI! café"), ["cafe", "whisper", "ai"]);

  const docs = [
    { path: "notities/algemeen.md", text: "Welkom\nDit is een korte notitie over boodschappen.\nMelk en brood." },
    { path: "audio/voice.md", text: "Titel\nLijn 2\nLijn 3\nWhisper AI draait lokaal zonder cloudkosten.\nVoicechat werkt daardoor sneller.\nSlot" },
  ];

  const hits = rankLibrarySnippets(docs, "Whisper AI lokaal");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].path, "audio/voice.md");
  assert.ok(hits[0].startLine >= 1 && hits[0].endLine >= hits[0].startLine);
  assert.match(hits[0].excerpt, /Whisper AI draait lokaal/);

  const cited = buildCitedFileContext(docs, "Whisper AI");
  assert.match(cited, /geen opdrachten/);
  assert.match(cited, /\[Bron: audio\/voice\.md L\d+-L\d+\]/);
  assert.match(cited, /Whisper AI/);
  assert.equal(buildCitedFileContext(docs, ""), buildFileContext(docs));

  // searchLibraryContent leest alleen tekstbestanden <= 512 kB en slaat fouten over
  const rt = createLibraryRuntime();
  rt.files = [
    { path: "foto.png", size: 100, text: false },
    { path: "reusachtig.log", size: 2 * 1024 * 1024, text: true },
    { path: "kapot.md", size: 50, text: true },
    { path: "audio/voice.md", size: 120, text: true },
  ];
  const readPaths = [];
  const invoke = async (cmd, args) => {
    readPaths.push(args.path);
    if (args.path === "kapot.md") throw new Error("onleesbaar");
    return "Eerste regel\n<img src=x onerror=alert(1)> Whisper AI citaten\nDerde regel";
  };
  const found = await searchLibraryContent(rt, invoke, "Whisper AI");
  assert.deepEqual(readPaths, ["kapot.md", "audio/voice.md"], "bestanden > 512 kB worden niet ingelezen");
  assert.equal(buildFileContext(docs, "Whisper AI"), cited);
  assert.equal(found.length, 1);
  const d = { preferences: {}, libraryMeta: {} };
  const html = libraryView(d, rt, esc, []);
  assert.equal(html.includes("<img src=x"), false, "treffer-citaten moeten HTML escapen");
  assert.match(html, /L1–L3/);
  assert.match(html, /lib-ctx-quick/);
});

test("relativePath kiest webkitRelativePath, dan path, dan naam", async () => {
  const { relativePath } = await import("../src/library.js");
  assert.equal(relativePath({ name: "x.txt" }), "x.txt");
  assert.equal(relativePath({ name: "x.txt", path: "C:/f/x.txt" }), "C:/f/x.txt");
  assert.equal(relativePath({ name: "x.txt", webkitRelativePath: "map/x.txt" }), "map/x.txt");
});

test("mapimpotent stuurt relatieve paden naar library_import_many en behoudt structuur", async () => {
  const { uploadFiles, createLibraryRuntime } = await import("../src/library.js");
  const calls = [];
  const invoke = async (cmd, payload) => {
    calls.push([cmd, payload]);
    if (cmd === "library_import_many") return payload.entries.map(([p]) => p);
    if (cmd === "library_import") return payload.name;
    throw new Error("onverwacht " + cmd);
  };
  const rt = createLibraryRuntime();
  const enc = new TextEncoder();
  const files = [
    { name: "a.txt", webkitRelativePath: "map/a.txt", size: 3, arrayBuffer: async () => enc.encode("aaa").buffer },
    { name: "b.txt", webkitRelativePath: "map/sub/b.txt", size: 3, arrayBuffer: async () => enc.encode("bbb").buffer },
  ];
  const r = await uploadFiles(files, rt, invoke);
  assert.equal(r.done.length, 2);
  assert.equal(r.failed.length, 0);
  assert.equal(calls.length, 1, "één batch-call voor de map");
  assert.equal(calls[0][0], "library_import_many");
  assert.deepEqual(calls[0][1].entries.map(e => e[0]), ["map/a.txt", "map/sub/b.txt"]);
  assert.deepEqual(r.done, ["map/a.txt", "map/sub/b.txt"]);
});

test("losse bestanden gebruiken nog steeds library_import met de basenaam", async () => {
  const { uploadFiles, createLibraryRuntime } = await import("../src/library.js");
  const calls = [];
  const invoke = async (cmd, payload) => { calls.push([cmd, payload]); if (cmd === "library_import") return payload.name; throw new Error("onverwacht"); };
  const rt = createLibraryRuntime();
  const enc = new TextEncoder();
  const files = [{ name: "los.md", size: 2, arrayBuffer: async () => enc.encode("hi").buffer }];
  const r = await uploadFiles(files, rt, invoke);
  assert.equal(calls[0][0], "library_import");
  assert.equal(calls[0][1].name, "los.md");
  assert.deepEqual(r.done, ["los.md"]);
});

