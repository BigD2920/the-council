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


import { planAutoFill, seatBalance } from "../src/recruitment.js";

const seats20 = () => ["Europa", "Azië", "Amerika's", "Andere regio's"].flatMap((bloc, b) =>
  Array.from({ length: 5 }, (_, i) => ({ id: b * 5 + i + 1, bloc, label: bloc + " · " + String(i + 1).padStart(2, "0"), pinned: false, candidateId: null })));

const seatData = () => {
  const seats = seats20();
  seats[0].pinned = true;          // Europa · 01 is vastgezet
  seats[5].candidateId = "x1";     // Azië · 01 is bezet
  return {
    seats,
    candidates: [
      { id: "e1", name: "Euro A", provider: "Mistral", origin: "Frankrijk", bloc: "Europa", benchmarkKey: "b1" },
      { id: "e2", name: "Euro B", provider: "Mistral", origin: "Frankrijk", bloc: "Europa", benchmarkKey: "b2" },
      { id: "a1", name: "Asia A", provider: "Qwen", origin: "China", bloc: "Azië", benchmarkKey: "b1" },
      { id: "v1", name: "Veto AI", provider: "X", origin: "VS", bloc: "Europa", benchmarkKey: "b3" },
      { id: "x1", name: "Bezet", provider: "Groq", origin: "VS", bloc: "Azië", benchmarkKey: "b1" },
    ],
    benchmarks: { b1: { score: 70, safetyPassed: true }, b2: { score: 90, safetyPassed: true }, b3: { score: 99, safetyPassed: true } },
    governance: { vetoedCandidateIds: ["v1"] },
    proposals: [{ id: "p", title: "Zetelvoorstel: Asia A → Azië · 02", status: "Nieuw" }],
    preferences: {}, profile: {}, projects: [], logs: [], metrics: [], activity: [], memory: [], chat: [],
  };
};

test("planAutoFill kiest de best scorende AI per regio en respecteert veto, pin en open voorstel", () => {
  const r = planAutoFill(seatData());
  const bySeat = Object.fromEntries(r.planned.map(x => [x.seat.label, x.candidate.id]));
  assert.equal(bySeat["Europa · 02"], "e2", "hoogste benchmark eerst");
  assert.equal(bySeat["Europa · 03"], "e1");
  assert.equal(bySeat["Azië · 03"], "a1", "Azië · 01 is bezet en Azië · 02 heeft al een voorstel");
  assert.equal(r.planned.length, 3);
  assert.notEqual(bySeat["Europa · 01"], "e2", "een vastgezette zetel wordt niet gevuld");
  assert.ok(r.skipped.some(x => /vastgezet/.test(x.reason)));
  assert.ok(r.skipped.some(x => /voorstel staat al open/.test(x.reason)));
  assert.ok(r.planned.every(x => x.proposal.status === "Nieuw" && x.proposal.source === "Roster Manager"));
});

test("planAutoFill gebruikt een kandidaat nooit twee keer", () => {
  const data = seatData();
  data.candidates = data.candidates.filter(c => c.id === "e2");
  const r = planAutoFill(data);
  assert.equal(r.planned.length, 1, "één kandidaat voor één zetel");
});

test("seatBalance toont de teller, geplande zetels en de aanvulknop", () => {
  const html = seatBalance(seatData(), esc);
  assert.match(html, /Zetelbezetting/);
  assert.match(html, /1\/20/, "één bezette zetel van twintig");
  assert.match(html, /class="on"/);
  assert.match(html, /class="planned"/);
  assert.match(html, /data-autofill-seats/);
});
