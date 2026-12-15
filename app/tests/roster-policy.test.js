import test from "node:test";
import assert from "node:assert/strict";
import { BLOCS, validateSeatLayout, findOpenSeat, canAssignCandidate } from "../src/roster-policy.js";
import { ensureGovernance, isCandidateVetoed, analyzeConcentration, checkCandidatePolicy, DEFAULT_GOVERNANCE } from "../src/roster-policy.js";

const roster = () => BLOCS.flatMap((bloc, group) =>
  Array.from({ length: 5 }, (_, i) => ({
    id: group * 5 + i + 1,
    bloc,
    candidateId: null,
    pinned: false,
  }))
);

test("accepts exactly five seats in each geographic bloc", () => {
  assert.equal(validateSeatLayout(roster()), true);
});

test("rejects a missing seat", () => {
  assert.equal(validateSeatLayout(roster().slice(1)), false);
});

test("rejects a cross-bloc seat substitution", () => {
  const seats = roster();
  seats[0].bloc = "Azië";
  assert.equal(validateSeatLayout(seats), false);
});

test("rejects duplicate or out-of-range seat identifiers", () => {
  const duplicate = roster();
  duplicate[1].id = duplicate[0].id;
  assert.equal(validateSeatLayout(duplicate), false);
  const outOfRange = roster();
  outOfRange[0].id = 21;
  assert.equal(validateSeatLayout(outOfRange), false);
});

test("rejects duplicate active candidate assignments in imported state", () => {
  const seats = roster();
  seats[0].candidateId = "m1";
  seats[1].candidateId = "m1";
  assert.equal(validateSeatLayout(seats), false);
});

test("rejects malformed pin state", () => {
  const seats = roster();
  seats[0].pinned = "false";
  assert.equal(validateSeatLayout(seats), false);
});

test("does not nominate into a pinned empty seat", () => {
  const seats = roster();
  seats[0].pinned = true;
  assert.notEqual(findOpenSeat(seats, "Europa")?.id, seats[0].id);
});

test("only allows assignment to an open seat in the same bloc", () => {
  const seats = roster();
  const candidate = { id: "m1", bloc: "Europa" };
  assert.equal(canAssignCandidate(seats, seats[0], candidate), true);
  assert.equal(canAssignCandidate(seats, seats[5], candidate), false);
});

test("uses canonical seat state instead of trusting a caller-supplied copy", () => {
  const seats = roster();
  assert.equal(canAssignCandidate(seats, { ...seats[0] }, { id: "m1", bloc: "Europa" }), true);
  seats[0].pinned = true;
  assert.equal(canAssignCandidate(seats, { ...seats[0], pinned: false }, { id: "m2", bloc: "Europa" }), false);
  assert.equal(canAssignCandidate(seats, { id: 21, bloc: "Europa", pinned: false }, { id: "m3", bloc: "Europa" }), false);
});

test("does not allow duplicate active candidate assignments", () => {
  const seats = roster();
  seats[0].candidateId = "m1";
  assert.equal(canAssignCandidate(seats, seats[1], { id: "m1", bloc: "Europa" }), false);
});

const cands = [
  { id: "m1", bloc: "Europa", provider: "Groq", origin: "Verenigde Staten" },
  { id: "m3", bloc: "Europa", provider: "Groq", origin: "Verenigde Staten" },
  { id: "m4", bloc: "Amerika's", provider: "Mistral", origin: "Israël" },
  { id: "m5", bloc: "Andere regio's", provider: "DeepSeek", origin: "Rusland" },
  { id: "m6", bloc: "Europa", provider: "Groq", origin: "Verenigde Staten" },
  { id: "m8", bloc: "Amerika's", provider: "DeepSeek", origin: "Israël" },
];

// Helper: roster met specifieke zetel-toekenningen.
function makeAssignedRoster(assigned) {
  const seats = BLOCS.flatMap((bloc, group) =>
    Array.from({ length: 5 }, (_, i) => ({ id: group * 5 + i + 1, bloc, candidateId: null, pinned: false }))
  );
  for (const { seatId, candidateId } of assigned) {
    const s = seats.find(x => x.id === seatId);
    if (s) s.candidateId = candidateId;
  }
  return seats;
}

test("ensureGovernance: past sane defaults en sanitiseert ongeldige limieten", () => {
  const g = ensureGovernance({});
  assert.equal(g.enforceCaps, false);
  assert.equal(g.maxPerProviderGroup, 2);
  assert.equal(g.maxUsOrigin, 2);
  assert.equal(g.maxIsraelOrigin, 1);
  assert.deepEqual(g.vetoedCandidateIds, []);
  assert.deepEqual(g.vetoedProviders, []);

  const g2 = ensureGovernance({
    governance: {
      maxPerProviderGroup: 0,
      maxUsOrigin: -5,
      maxIsraelOrigin: "x",
      vetoedCandidateIds: ["a", "a"],
      vetoedProviders: ["Groq", "groq"],
    },
  });
  assert.equal(g2.maxPerProviderGroup, 2);
  assert.equal(g2.maxUsOrigin, 2);
  assert.equal(g2.maxIsraelOrigin, 1);
  assert.deepEqual(g2.vetoedCandidateIds, ["a"]);
  assert.deepEqual(g2.vetoedProviders, ["groq"]);
});

test("ensureGovernance: preserveert expliciete eigenaar-instellingen", () => {
  const g = ensureGovernance({
    governance: { enforceCaps: true, maxPerProviderGroup: 3, vetoedCandidateIds: ["x"], vetoedProviders: ["Groq"] },
  });
  assert.equal(g.enforceCaps, true);
  assert.equal(g.maxPerProviderGroup, 3);
  assert.deepEqual(g.vetoedCandidateIds, ["x"]);
  assert.deepEqual(g.vetoedProviders, ["groq"]);
});

test("isCandidateVetoed: blokkeert op kandidaat-id en leverancier (hoofdletterongevoelig)", () => {
  const gov = { vetoedCandidateIds: ["bad-model"], vetoedProviders: ["groq"] };
  assert.equal(isCandidateVetoed(gov, { id: "bad-model", provider: "Gemini" }), true);
  assert.equal(isCandidateVetoed(gov, { id: "good-model", provider: "Groq" }), true);
  assert.equal(isCandidateVetoed(gov, { id: "good-model", provider: "Mistral" }), false);
  assert.equal(isCandidateVetoed({}, { id: "x", provider: "y" }), false);
});

test("analyzeConcentration: telt actieve zetels per blok, leverancier en herkomst", () => {
  const seats = makeAssignedRoster([
    { seatId: 2, candidateId: "m1" },
    { seatId: 3, candidateId: "m3" },
    { seatId: 11, candidateId: "m4" },
    { seatId: 16, candidateId: "m5" },
  ]);
  const s = analyzeConcentration(seats, cands);
  assert.equal(s.totalAssigned, 4);
  assert.deepEqual(s.byBloc, { Europa: 2, Azië: 0, "Amerika's": 1, "Andere regio's": 1 });
  assert.equal(s.providerCounts.Groq, 2);
  assert.equal(s.usCount, 2);
  assert.equal(s.israelCount, 1);
  assert.equal(s.russiaCount, 1);
});

test("analyzeConcentration: niet-toegewezen zetels tellen niet mee; onbekende leverancier genoteerd", () => {
  const s = analyzeConcentration(makeAssignedRoster([]), cands);
  assert.equal(s.totalAssigned, 0);
  assert.deepEqual(s.byBloc, { Europa: 0, Azië: 0, "Amerika's": 0, "Andere regio's": 0 });

  const seats = makeAssignedRoster([{ seatId: 1, candidateId: "m9" }]);
  const s2 = analyzeConcentration(seats, [...cands, { id: "m9", provider: "Acme Corp", origin: "Canada" }]);
  assert.equal(s2.totalAssigned, 1);
  assert.equal(s2.providerCounts["Acme Corp"], 1);
  assert.equal(s2.usCount, 0);
  assert.equal(s2.israelCount, 0);
  assert.equal(s2.russiaCount, 0);
});

const assignedSeats = [
  { seatId: 2, candidateId: "m1" },
  { seatId: 3, candidateId: "m3" },
  { seatId: 11, candidateId: "m4" },
  { seatId: 16, candidateId: "m5" },
];

test("checkCandidatePolicy: geldige toekenning op open zetel in hetzelfde blok (caps uit)", () => {
  const seats = makeAssignedRoster([{ seatId: 2, candidateId: "m1" }]);
  const open = seats.find(s => s.id === 1); // Europa, leeg en niet vastgezet
  const res = checkCandidatePolicy(seats, open, cands[4], cands, { ...DEFAULT_GOVERNANCE, enforceCaps: false });
  assert.equal(res.ok, true);
});

test("checkCandidatePolicy: concentratielimiet leverancier blokkeert bij enforceCaps", () => {
  const seats = makeAssignedRoster(assignedSeats);
  const open = seats.find(s => s.id === 1); // Europa, leeg
  const res = checkCandidatePolicy(seats, open, cands[4], cands, { ...DEFAULT_GOVERNANCE, enforceCaps: true });
  assert.equal(res.ok, false);
  assert.match(res.reason, /Concentratielimiet/);
});

test("checkCandidatePolicy: herkomstlimiet VS en Israël blokkeert bij enforceCaps", () => {
  const seats = makeAssignedRoster(assignedSeats);
  const openAmerikas = seats.find(s => s.id === 12); // Amerika's, leeg
  assert.equal(
    checkCandidatePolicy(seats, openAmerikas, cands[5], cands, { ...DEFAULT_GOVERNANCE, enforceCaps: true }).ok,
    false,
    "tweede Israël-kandidaat mag niet bij max 1"
  );
});

test("checkCandidatePolicy: veto blokkeert ook als concentratiecaps uit staan", () => {
  const seats = makeAssignedRoster([{ seatId: 2, candidateId: "m1" }]);
  const open = seats.find(s => s.id === 1);
  const govCand = { ...DEFAULT_GOVERNANCE, vetoedCandidateIds: ["m6"], enforceCaps: false };
  assert.equal(checkCandidatePolicy(seats, open, cands[4], cands, govCand).ok, false);
  const govProv = { ...DEFAULT_GOVERNANCE, vetoedProviders: ["groq"], enforceCaps: false };
  assert.equal(checkCandidatePolicy(seats, open, cands[4], cands, govProv).ok, false);
});

test("checkCandidatePolicy: blokkeert verkeerd blok, vaste of bezette zetel en dubbele kandidaat", () => {
  const seats = makeAssignedRoster(assignedSeats);
  const openEuropa = seats.find(s => s.id === 1);
  const asieZetel = seats.find(s => s.id === 6); // Azië

  // verkeerd blok
  assert.equal(checkCandidatePolicy(seats, asieZetel, cands[4], cands, { ...DEFAULT_GOVERNANCE, enforceCaps: false }).ok, false);
  // bezet zetel (m1 zit al op zetel 2)
  assert.equal(checkCandidatePolicy(seats, seats.find(s => s.id === 2), cands[4], cands, { ...DEFAULT_GOVERNANCE, enforceCaps: false }).ok, false);
  // dubbele kandidaat (m1 al toegewezen)
  assert.equal(checkCandidatePolicy(seats, openEuropa, cands[0], cands, { ...DEFAULT_GOVERNANCE, enforceCaps: false }).ok, false);
  // vastgezette lege zetel mag niet worden ingevuld
  const pinned = structuredClone(seats);
  pinned[0].pinned = true;
  assert.equal(
    checkCandidatePolicy(pinned, pinned.find(s => s.id === 1), cands[4], cands, { ...DEFAULT_GOVERNANCE, enforceCaps: false }).ok,
    false
  );
});
