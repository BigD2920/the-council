import test from "node:test";
import assert from "node:assert/strict";
import {
  SCREEN_STATES, canTransition, transition, screenStateLabel, isCapturing, isActive,
} from "../src/screen-state.js";

test("SCREEN_STATES bevroren", () => {
  assert.ok(Object.isFrozen(SCREEN_STATES));
});

test("canTransition geldig", () => {
  assert.equal(canTransition(SCREEN_STATES.IDLE, SCREEN_STATES.CHOOSING), true);
  assert.equal(canTransition(SCREEN_STATES.CAPTURING, SCREEN_STATES.PAUSED), true);
});

test("canTransition ongeldig", () => {
  assert.equal(canTransition(SCREEN_STATES.IDLE, SCREEN_STATES.CAPTURING), false);
});

test("transition ok", () => {
  const r = transition(SCREEN_STATES.IDLE, SCREEN_STATES.CHOOSING, { now: 10 });
  assert.equal(r.ok, true);
  assert.equal(r.state, SCREEN_STATES.CHOOSING);
});

test("transition fail", () => {
  const r = transition(SCREEN_STATES.IDLE, SCREEN_STATES.CAPTURING);
  assert.equal(r.ok, false);
});

test("screenStateLabel", () => {
  assert.equal(screenStateLabel(SCREEN_STATES.CAPTURING), "Opnemen");
  assert.equal(screenStateLabel("x"), "Onbekend");
});

test("isCapturing / isActive", () => {
  assert.equal(isCapturing(SCREEN_STATES.CAPTURING), true);
  assert.equal(isCapturing(SCREEN_STATES.PAUSED), false);
  assert.equal(isActive(SCREEN_STATES.PAUSED), true);
  assert.equal(isActive(SCREEN_STATES.IDLE), false);
});