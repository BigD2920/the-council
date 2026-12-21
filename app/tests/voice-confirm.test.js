import test from "node:test";
import assert from "node:assert/strict";
import { plannedVoiceAction } from "../src/voice.js";

test("plannedVoiceAction zegt wat er met de verstane tekst gebeurt", () => {
  assert.equal(plannedVoiceAction("/bouw de tabbalk"), "een zelfwerk-taak starten");
  assert.equal(plannedVoiceAction("/taak testdekking"), "een zelfwerk-taak starten");
  assert.equal(plannedVoiceAction("maak een backup"), "dit uitvoeren via The Council");
  assert.equal(plannedVoiceAction("Verwijder de oude map"), "dit uitvoeren via The Council");
  assert.equal(plannedVoiceAction("wat is de hoofdstad van België?"), "dit als vraag aan het Voice-team sturen");
  assert.equal(plannedVoiceAction(""), "dit als vraag aan het Voice-team sturen");
});
