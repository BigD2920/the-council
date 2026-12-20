import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_OK_LABEL, MAX_BUTTONS,
  buildInputCard, answerInputCard, confirmInputCard, canProceed,
  resetInputCard, inputCardSummary, safeFallback,
} from "../src/input-card.js";

test("buildInputCard basis", () => {
  const c = buildInputCard({ question: "Mag ik doorgaan?", buttons: ["Ja", "Nee"], preview: "Ik maak een PR" });
  assert.equal(c.question, "Mag ik doorgaan?");
  assert.equal(c.buttons.length, 2);
  assert.equal(c.okLabel, DEFAULT_OK_LABEL);
  assert.equal(c.preview, "Ik maak een PR");
  assert.equal(c.answered, false);
  assert.equal(canProceed(c), false);
});

test("max 3 knoppen", () => {
  const c = buildInputCard({ question: "Kies", buttons: ["a", "b", "c", "d", "e"] });
  assert.equal(c.buttons.length, MAX_BUTTONS);
});

test("0 knoppen toegestaan", () => {
  const c = buildInputCard({ question: "Ok?", buttons: [] });
  assert.equal(c.buttons.length, 0);
});

test("lege vraag valt terug", () => {
  const c = buildInputCard({ question: "", buttons: ["Ja"] });
  assert.equal(c.question, "Mag ik verder gaan?");
});

test("te lange vraag valt terug", () => {
  const c = buildInputCard({ question: "a".repeat(300), buttons: ["Ja"] });
  assert.equal(c.question, "Mag ik verder gaan?");
});

test("meer dan één zin -> eerste zin", () => {
  const c = buildInputCard({ question: "Mag ik dit doen? Het is veilig. Echt.", buttons: ["Ja"] });
  assert.equal(c.question, "Mag ik dit doen?");
});

test("answerInputCard: geldige keuze", () => {
  const c = buildInputCard({ question: "Kies", buttons: ["Ja", "Nee"] });
  const r = answerInputCard(c, "Ja");
  assert.equal(r.ok, true);
  assert.equal(c.answer, "Ja");
  assert.equal(c.answered, true);
  assert.equal(canProceed(c), true);
});

test("answerInputCard: ongeldige keuze", () => {
  const c = buildInputCard({ question: "Kies", buttons: ["Ja", "Nee"] });
  const r = answerInputCard(c, "Misschien");
  assert.equal(r.ok, false);
  assert.equal(c.answered, false);
});

test("answerInputCard: tweede antwoord geweigerd", () => {
  const c = buildInputCard({ question: "Kies", buttons: ["Ja", "Nee"] });
  answerInputCard(c, "Ja");
  const r2 = answerInputCard(c, "Nee");
  assert.equal(r2.ok, false);
});

test("confirmInputCard: één knop automatisch", () => {
  const c = buildInputCard({ question: "Ok?", buttons: ["Ja"] });
  const r = confirmInputCard(c);
  assert.equal(r.ok, true);
  assert.equal(c.answer, "Ja");
});

test("confirmInputCard: meerdere knoppen vereist keuze", () => {
  const c = buildInputCard({ question: "Kies", buttons: ["Ja", "Nee"] });
  const r = confirmInputCard(c);
  assert.equal(r.ok, false);
});

test("confirmInputCard: nul knoppen -> ok", () => {
  const c = buildInputCard({ question: "Ok?", buttons: [] });
  const r = confirmInputCard(c);
  assert.equal(r.ok, true);
});

test("resetInputCard", () => {
  const c = buildInputCard({ question: "Kies", buttons: ["Ja", "Nee"] });
  answerInputCard(c, "Ja");
  resetInputCard(c);
  assert.equal(c.answered, false);
  assert.equal(c.answer, null);
  assert.equal(canProceed(c), false);
});

test("inputCardSummary", () => {
  const c = buildInputCard({ question: "Kies", buttons: ["Ja", "Nee"], preview: "preview" });
  const s = inputCardSummary(c);
  assert.equal(s.buttonCount, 2);
  assert.equal(s.hasPreview, true);
  assert.equal(s.answered, false);
});

test("safeFallback", () => {
  const c = safeFallback(null);
  assert.ok(c);
  assert.equal(c.question, "Mag ik verder gaan?");
  const c2 = safeFallback({ foo: 1 });
  assert.ok(c2);
});