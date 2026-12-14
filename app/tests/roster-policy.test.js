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
