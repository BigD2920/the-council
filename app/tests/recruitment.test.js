import test from "node:test";
import assert from "node:assert/strict";
import { filterCandidates, candidateStatus, recruitRows, recruitDetail, recruitmentConsole } from "../src/recruitment.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const candidates = [
  { id: "a", name: "Alpha", provider: "Groq", origin: "VS", bloc: "Amerika's", notes: "snel" },
  { id: "b", name: "Beta", provider: "Mistral", origin: "Frankrijk", bloc: "Europa", notes: "" },
  { id: "c", name: "Gamma", provider: "Qwen", origin: "China", bloc: "Azië", notes: "sterk in code" },
];
const data = { candidates, seats: [{ id: 1, candidateId: "a" }], benchmarks: {}, governance: { vetoedCandidateIds: ["c"] }, proposals: [], projects: [], logs: [], metrics: [], activity: [], memory: [], chat: [], preferences: {}, profile: {} };

test("filterCandidates zoekt in naam, provider, herkomst en notities", () => {
  assert.deepEqual(filterCandidates(candidates, { query: "gamma" }).map(c => c.id), ["c"]);
  assert.deepEqual(filterCandidates(candidates, { query: "frankrijk" }).map(c => c.id), ["b"]);
  assert.deepEqual(filterCandidates(candidates, { query: "code" }).map(c => c.id), ["c"]);
  assert.equal(filterCandidates(candidates, { query: "bestaat-niet" }).length, 0);
});

test("filterCandidates filtert op regio en status", () => {
  const isVetoed = c => c.id === "c";
  const isSeated = c => c.id === "a";
  assert.deepEqual(filterCandidates(candidates, { bloc: "Europa" }).map(c => c.id), ["b"]);
  assert.deepEqual(filterCandidates(candidates, { status: "in-raad" }, isVetoed, isSeated).map(c => c.id), ["a"]);
  assert.deepEqual(filterCandidates(candidates, { status: "veto" }, isVetoed, isSeated).map(c => c.id), ["c"]);
  assert.deepEqual(filterCandidates(candidates, { status: "beschikbaar" }, isVetoed, isSeated).map(c => c.id), ["b"]);
  assert.deepEqual(filterCandidates(candidates, { status: "", bloc: "Azië", query: "qwen" }, isVetoed, isSeated).map(c => c.id), ["c"]);
});

test("candidateStatus kiest veto boven in-raad boven beschikbaar", () => {
  const vetoed = candidateStatus({ id: "x" }, () => true, () => true);
  assert.equal(vetoed.id, "veto");
  assert.equal(candidateStatus({ id: "x" }, () => false, () => true).id, "in-raad");
  assert.equal(candidateStatus({ id: "x" }, () => false, () => false).id, "beschikbaar");
});

test("recruitRows toont elke AI met monogram, status en chevron", () => {
  const html = recruitRows(data, { query: "", bloc: "", status: "", selected: "b" }, esc);
  assert.match(html, /data-cand-select="a"/);
  assert.match(html, /in raad/);
  assert.match(html, /veto/);
  assert.match(html, /recruit-row sel/);
  assert.match(html, /AL/);
});

test("recruitRows zegt het eerlijk als niets past", () => {
  const html = recruitRows(data, { query: "zzz" }, esc);
  assert.match(html, /Geen AI's gevonden/);
});

test("recruitDetail toont de acties van de gekozen AI en een lege staat", () => {
  const detail = recruitDetail(data, { selected: "a" }, esc);
  assert.match(detail, /data-nominate="a"/);
  assert.match(detail, /data-veto="a"/);
  assert.match(detail, /data-remove="a"/);
  assert.match(recruitDetail(data, { selected: "bestaat-niet" }, esc), /Kies links een AI/);
});

test("recruitmentConsole bevat zoekveld, filters en het detailpaneel", () => {
  const html = recruitmentConsole(data, { query: "", bloc: "", status: "", selected: "" }, esc);
  assert.match(html, /id="search"/);
  assert.match(html, /id="recruit-bloc"/);
  assert.match(html, /id="recruit-status"/);
  assert.match(html, /id="candidates"/);
  assert.match(html, /id="recruit-detail"/);
});
