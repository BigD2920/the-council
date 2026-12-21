import test from "node:test";
import assert from "node:assert/strict";
import {
  shouldShowGhost,
  ghostSuffix,
  fullSuggestion,
  acceptGhost,
  dismissGhost,
  transitionGhost,
  ghostHint,
  GHOST_STATES,
} from "../src/ghost-text.js";

test("shouldShowGhost: toont alleen als suggestie verder gaat", () => {
  assert.equal(shouldShowGhost("hal", "hallo wereld", false), true);
  assert.equal(shouldShowGhost("", "hallo", false), false);
  assert.equal(shouldShowGhost("hal", "", false), false);
  assert.equal(shouldShowGhost("hal", "hal", false), false);
  assert.equal(shouldShowGhost("hal", "hallo", true), false);
});

test("ghostSuffix: geeft het niet-getypte deel terug", () => {
  assert.equal(ghostSuffix("hal", "hallo"), "lo");
  assert.equal(ghostSuffix("hal", "hal"), "");
  assert.equal(ghostSuffix("", "hallo"), "");
});

test("fullSuggestion: input + suffix", () => {
  assert.equal(fullSuggestion("hal", "hallo wereld"), "hallo wereld");
  assert.equal(fullSuggestion("hal", "hal"), "hal");
});

test("acceptGhost: Tab maakt ghost de invoer", () => {
  assert.equal(acceptGhost("hal", "hallo"), "hallo");
  assert.equal(acceptGhost("hal", "hal"), "hal");
});

test("dismissGhost: houdt invoer zoals hij is", () => {
  assert.equal(dismissGhost("hal"), "hal");
  assert.equal(dismissGhost(123), "");
});

test("transitionGhost: state machine", () => {
  assert.equal(transitionGhost("idle", "suggest"), "suggesting");
  assert.equal(transitionGhost("suggesting", "accept"), "accepted");
  assert.equal(transitionGhost("suggesting", "dismiss"), "dismissed");
  assert.equal(transitionGhost("suggesting", "reset"), "idle");
  assert.equal(transitionGhost("idle", "accept"), "idle");
});

test("ghostHint: hint alleen bij suggestie", () => {
  assert.ok(ghostHint("suggesting").includes("Tab"));
  assert.equal(ghostHint("idle"), "");
});

test("GHOST_STATES: bevat de vier staten", () => {
  assert.deepEqual(GHOST_STATES, ["idle", "suggesting", "accepted", "dismissed"]);
});
