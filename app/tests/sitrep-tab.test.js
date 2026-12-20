import test from "node:test";
import assert from "node:assert/strict";
import { createSitrepRuntime, loadSitrep, readSitrepCache, writeSitrepCache, sitrepSummary, sitrepView, avatarColor, SITREP_CACHE_KEY } from "../src/sitrep-tab.js";

const memoryStorage = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m }; };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const sample = {
  generatedAt: "2026-12-20", updatedBy: "voorbeeld-ai",
  fair: { rows: [
    { name: "alfa", score: 91.2, status: "actief", merged: 9, closed: 1, open: 2, reviews: 3, feiten: 95, peer: 80, eigenaar: null },
    { name: "beta", score: 70, status: "rust", merged: 3, closed: 2, open: 0, reviews: 1 },
  ] },
  denktank: { summary: { ideasToday: 1, goalToday: 2, waiting: [{ title: "Idee X", author: "alfa" }] } },
  instructions: [{ title: "Bouw de sitrep-tab", status: "open" }],
};

test("summary: kerncijfers, ranglijst en instructies", () => {
  const s = sitrepSummary(sample);
  assert.equal(s.agents, 2); assert.equal(s.active, 1);
  assert.deepEqual(s.top, { name: "alfa", score: 91.2 });
  assert.equal(s.ranking[0].done, 10); assert.equal(s.ranking[1].rank, 2);
  assert.equal(s.waiting[0].title, "Idee X"); assert.equal(s.instructions[0].title, "Bouw de sitrep-tab");
});

test("summary: lege of vreemde invoer geeft geen fout", () => {
  const s = sitrepSummary({});
  assert.equal(s.agents, 0); assert.equal(s.top, null); assert.deepEqual(s.ranking, []);
  assert.equal(sitrepSummary(null).agents, 0);
});

test("live ophalen lukt: data + cache bewaard", async () => {
  const storage = memoryStorage(); const rt = createSitrepRuntime();
  await loadSitrep(rt, { invoke: async cmd => { assert.equal(cmd, "sitrep_fetch"); return JSON.stringify(sample); }, storage, now: () => "2026-12-20T18:00:00Z" });
  assert.equal(rt.state, "ok"); assert.equal(rt.fromCache, false);
  assert.equal(readSitrepCache(storage).fetchedAt, "2026-12-20T18:00:00Z");
});

test("offline: valt terug op de bewaarde kopie met foutmelding", async () => {
  const storage = memoryStorage(); writeSitrepCache(storage, sample, "2026-12-19T08:00:00Z");
  const rt = createSitrepRuntime();
  await loadSitrep(rt, { invoke: async () => { throw new Error("geen internet"); }, storage });
  assert.equal(rt.state, "cache"); assert.equal(rt.fromCache, true); assert.match(rt.error, /geen internet/);
  assert.match(sitrepView(rt, esc), /Offline/);
});

test("offline zonder kopie: duidelijke fout, geen crash", async () => {
  const rt = createSitrepRuntime();
  await loadSitrep(rt, { invoke: async () => { throw new Error("HTTP 404"); }, storage: memoryStorage() });
  assert.equal(rt.state, "error"); assert.match(sitrepView(rt, esc), /kon niet geladen worden/);
});

test("kapotte cache en ongeldige JSON worden genegeerd", async () => {
  const storage = memoryStorage(); storage.setItem(SITREP_CACHE_KEY, "{kapot");
  assert.equal(readSitrepCache(storage), null);
  const rt = createSitrepRuntime();
  await loadSitrep(rt, { invoke: async () => "<html>", storage });
  assert.equal(rt.state, "error");
});

test("view escapet namen en titels (geen HTML-injectie)", () => {
  const rt = createSitrepRuntime();
  rt.data = { ...sample, fair: { rows: [{ name: "<img src=x onerror=1>", score: 50, status: "actief" }] }, instructions: [{ title: "<script>x</script>" }] };
  rt.state = "ok";
  const html = sitrepView(rt, esc);
  assert.ok(!html.includes("<img src=x")); assert.ok(!html.includes("<script>x"));
  assert.match(avatarColor("alfa"), /^#[0-9a-f]{6}$/);
});
