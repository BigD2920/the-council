import test from "node:test";
import assert from "node:assert/strict";
import {
  activeProjectScope,
  contextFilesForScope,
  ensureLibraryData,
  toggleContext,
  readContextFiles,
  libraryView,
  createLibraryRuntime,
  MAX_CONTEXT_FILES,
} from "../src/library.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const dataAB = () => ({
  projects: [{ id: "A", name: "Project A" }, { id: "B", name: "Project B" }],
  activeProjectId: "A",
  preferences: {
    contextFiles: [
      { scope: "algemeen", path: "x.md" },
      { scope: "project:A", path: "a.md" },
      { scope: "project:B", path: "b.md" },
    ],
  },
  libraryMeta: {},
});

test("activeProjectScope volgt het actieve project en valt terug op het eerste project", () => {
  assert.equal(activeProjectScope({ projects: [{ id: "A" }, { id: "B" }], activeProjectId: "B" }), "project:B");
  assert.equal(activeProjectScope({ projects: [{ id: "A" }, { id: "B" }], activeProjectId: "onbekend" }), "project:A");
  assert.equal(activeProjectScope({ projects: [{ id: "A" }] }), "project:A");
  assert.equal(activeProjectScope({ projects: [] }), null);
  assert.equal(activeProjectScope({ projects: [{ id: "" }] }), null);
  assert.equal(activeProjectScope({}), null);
  assert.equal(activeProjectScope(null), null);
});

test("contextFilesForScope geeft algemene bestanden plus die van het actieve project", () => {
  const gekozen = contextFilesForScope(dataAB().preferences.contextFiles, dataAB());
  assert.deepEqual(gekozen, [
    { scope: "algemeen", path: "x.md" },
    { scope: "project:A", path: "a.md" },
  ]);
  const zonderProject = contextFilesForScope(dataAB().preferences.contextFiles, { preferences: {} });
  assert.deepEqual(zonderProject, [{ scope: "algemeen", path: "x.md" }]);
  assert.deepEqual(contextFilesForScope(null, dataAB()), []);
  assert.deepEqual(contextFilesForScope([{ scope: "project:B", path: "b.md" }, null, { scope: 1, path: "x" }], dataAB()), []);
});

test("de contextlimiet van 5 geldt per map, niet over alle projecten samen", () => {
  const d = { preferences: {} };
  ensureLibraryData(d);
  for (let i = 0; i < MAX_CONTEXT_FILES; i++) assert.equal(toggleContext(d, "project:A", `a${i}.md`), "");
  assert.match(toggleContext(d, "project:A", "extra.md"), /Maximaal/);
  assert.equal(toggleContext(d, "project:B", "b.md"), "", "project B heeft een eigen limiet");
  assert.equal(toggleContext(d, "algemeen", "g.md"), "", "algemeen heeft een eigen limiet");
  assert.equal(d.preferences.contextFiles.filter(f => f.scope === "project:A").length, MAX_CONTEXT_FILES);
  assert.equal(d.preferences.contextFiles.filter(f => f.scope === "project:B").length, 1);
  assert.equal(d.preferences.contextFiles.filter(f => f.scope === "algemeen").length, 1);
});

test("ensureLibraryData bewaart maximaal 5 contextbestanden per scope", () => {
  const d = {
    preferences: {
      contextFiles: [
        ...Array.from({ length: 7 }, (_, i) => ({ scope: "project:A", path: `a${i}.md` })),
        { scope: "project:B", path: "b1.md" },
        { scope: "project:B", path: "b2.md" },
      ],
    },
  };
  ensureLibraryData(d);
  assert.equal(d.preferences.contextFiles.filter(f => f.scope === "project:A").length, 5);
  assert.equal(d.preferences.contextFiles.filter(f => f.scope === "project:A").at(-1).path, "a4.md");
  assert.equal(d.preferences.contextFiles.filter(f => f.scope === "project:B").length, 2);
});

test("readContextFiles leest alleen algemene en actieve-projectbestanden", async () => {
  const read = [];
  const invoke = async (cmd, args) => {
    assert.equal(cmd, "library_read_text");
    read.push(`${args.scope}|${args.path}`);
    return `tekst van ${args.path}`;
  };
  const data = dataAB();
  const results = await readContextFiles(data, invoke);
  assert.deepEqual(read, ["algemeen|x.md", "project:A|a.md"]);
  assert.deepEqual(results.map(r => r.path), ["x.md", "a.md"]);
  assert.equal(results.some(r => r.path === "b.md"), false, "bestanden van een ander project blijven buiten de raad");

  read.length = 0;
  await readContextFiles(data, invoke, { allScopes: true });
  assert.deepEqual(read, ["algemeen|x.md", "project:A|a.md", "project:B|b.md"]);

  read.length = 0;
  await readContextFiles({ preferences: { contextFiles: [{ scope: "algemeen", path: "x.md" }, { scope: "project:A", path: "a.md" }] } }, invoke);
  assert.deepEqual(read, ["algemeen|x.md"]);
});

test("de bibliotheekweergave telt context per map en legt de projectregel uit", () => {
  const data = dataAB();
  const rt = createLibraryRuntime();
  rt.scope = "project:A";
  rt.files = [];
  const html = libraryView(data, rt, esc, data.projects);
  assert.match(html, /1\/5 bestanden in deze map staan als context klaar voor de raad/);
  assert.match(html, /Algemene bestanden gelden in elk project; bestanden van een project alleen als dat project actief is/);
  assert.match(html, /Wis context van deze map/);

  rt.scope = "algemeen";
  const algemeen = libraryView(data, rt, esc, data.projects);
  assert.match(algemeen, /1\/5 bestanden in deze map staan als context klaar voor de raad/);

  rt.scope = "project:B";
  rt.files = [];
  const b = libraryView({ ...data, preferences: { contextFiles: [{ scope: "algemeen", path: "x.md" }] } }, rt, esc, data.projects);
  assert.match(b, /0\/5 bestanden in deze map staan als context klaar voor de raad/);
  assert.doesNotMatch(b, /Wis context van deze map/);
});
