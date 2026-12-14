import test from "node:test";
import assert from "node:assert/strict";
import { BLOCS, validateSeatLayout, findOpenSeat, canAssignCandidate } from "../src/roster-policy.js";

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

test("does not allow duplicate active candidate assignments", () => {
  const seats = roster();
  seats[0].candidateId = "m1";
  assert.equal(canAssignCandidate(seats, seats[1], { id: "m1", bloc: "Europa" }), false);
});
