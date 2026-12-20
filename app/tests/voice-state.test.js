import test from "node:test";
import assert from "node:assert/strict";
import {
  VOICE_STATES, canTransition, transition, voiceStateLabel, isTerminal, isLive,
} from "../src/voice-state.js";

test("VOICE_STATES bevroren", () => {
  assert.ok(Object.isFrozen(VOICE_STATES));
});

test("canTransition geldig", () => {
  assert.equal(canTransition(VOICE_STATES.IDLE, VOICE_STATES.REQUESTING_PERMISSION), true);
  assert.equal(canTransition(VOICE_STATES.LISTENING, VOICE_STATES.THINKING), true);
});

test("canTransition ongeldig", () => {
  assert.equal(canTransition(VOICE_STATES.IDLE, VOICE_STATES.SPEAKING), false);
});

test("transition ok", () => {
  const r = transition(VOICE_STATES.IDLE, VOICE_STATES.REQUESTING_PERMISSION, { now: 100 });
  assert.equal(r.ok, true);
  assert.equal(r.state, VOICE_STATES.REQUESTING_PERMISSION);
  assert.equal(r.previous, VOICE_STATES.IDLE);
});

test("transition fail", () => {
  const r = transition(VOICE_STATES.IDLE, VOICE_STATES.SPEAKING);
  assert.equal(r.ok, false);
  assert.equal(r.state, VOICE_STATES.IDLE);
});

test("voiceStateLabel", () => {
  assert.equal(voiceStateLabel(VOICE_STATES.LISTENING), "Luisteren");
  assert.equal(voiceStateLabel("x"), "Onbekend");
});

test("isTerminal / isLive", () => {
  assert.equal(isTerminal(VOICE_STATES.IDLE), true);
  assert.equal(isTerminal(VOICE_STATES.LISTENING), false);
  assert.equal(isLive(VOICE_STATES.SPEAKING), true);
  assert.equal(isLive(VOICE_STATES.IDLE), false);
});

test("volledige flow", () => {
  let s = VOICE_STATES.IDLE;
  s = transition(s, VOICE_STATES.REQUESTING_PERMISSION).state;
  s = transition(s, VOICE_STATES.CONNECTING).state;
  s = transition(s, VOICE_STATES.LISTENING).state;
  s = transition(s, VOICE_STATES.THINKING).state;
  s = transition(s, VOICE_STATES.SPEAKING).state;
  s = transition(s, VOICE_STATES.LISTENING).state;
  assert.equal(s, VOICE_STATES.LISTENING);
});