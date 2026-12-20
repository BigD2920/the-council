import test from "node:test";
import assert from "node:assert/strict";
import {
  INPUT_CARD_MAX_OPTIONS,
  INPUT_CARD_MAX_QUESTION,
  buildInputCard,
  inputCardChoices,
  inputCardHtml,
  parseInputAnswer,
} from "../src/input-card.js";

test("kaart met 0–3 knoppen", () => {
  const card = buildInputCard({ question: "Ga je door?", options: [{ id: "ja", label: "Ja" }, { id: "nee", label: "Nee" }] });
  assert.equal(card.options.length, 2);
  assert.equal(card.choices.length, 3); // 2 opties + accept
});

test("maximaal 3 opties", () => {
  const card = buildInputCard({
    question: "Kies",
    options: [
      { id: "a", label: "A" },
      { id: "b", label: "B" },
      { id: "c", label: "C" },
      { id: "d", label: "D" },
    ],
  });
  assert.equal(card.options.length, INPUT_CARD_MAX_OPTIONS);
});

test("lege vraag valt veilig terug", () => {
  const card = buildInputCard({ question: "" });
  assert.ok(card.question.length > 0);
  assert.ok(/niet goed doorgekomen/i.test(card.question));
});

test("te lange vraag wordt afgekapt", () => {
  const long = "x".repeat(INPUT_CARD_MAX_QUESTION + 50);
  const card = buildInputCard({ question: long });
  assert.ok(card.question.length <= INPUT_CARD_MAX_QUESTION + 1);
});

test("antwoord is altijd één van de getoonde keuzes", () => {
  const card = buildInputCard({ question: "Kies", options: [{ id: "ja", label: "Ja" }] });
  assert.ok(parseInputAnswer(card, "ja"));
  assert.ok(parseInputAnswer(card, "accept"));
  assert.equal(parseInputAnswer(card, "nee"), null);
  assert.equal(parseInputAnswer(card, ""), null);
});

test("parseInputAnswer geeft object terug met label", () => {
  const card = buildInputCard({ question: "Kies", options: [{ id: "ja", label: "Ja", preview: "doe het" }] });
  const a = parseInputAnswer(card, "ja");
  assert.equal(a.choice, "ja");
  assert.equal(a.label, "Ja");
  assert.equal(a.preview, "doe het");
});

test("parseInputAnswer accept geeft accept-label", () => {
  const card = buildInputCard({ question: "Kies", acceptLabel: "Prima" });
  const a = parseInputAnswer(card, "accept");
  assert.equal(a.choice, "accept");
  assert.equal(a.label, "Prima");
});

test("ongeldige vraag (null) valt veilig terug", () => {
  const card = buildInputCard(null);
  assert.ok(card.question.length > 0);
});

test("dubbele optie-ids worden gefilterd", () => {
  const card = buildInputCard({
    question: "Kies",
    options: [{ id: "a", label: "A" }, { id: "a", label: "A2" }],
  });
  assert.equal(card.options.length, 1);
});

test("ongeldige opties (zonder label) worden weggefilterd", () => {
  const card = buildInputCard({
    question: "Kies",
    options: [{ id: "a" }, { label: "B" }],
  });
  assert.equal(card.options.length, 1);
  assert.equal(card.options[0].label, "B");
});

test("inputCardHtml bevat de vraag", () => {
  const card = buildInputCard({ question: "Ga je door?", preview: "Ik maak een PR" });
  const html = inputCardHtml(card);
  assert.ok(html.includes("Ga je door?"));
  assert.ok(html.includes("Ik maak een PR"));
});

test("inputCardHtml leeg bij geen vraag", () => {
  assert.equal(inputCardHtml(null), "");
  assert.equal(inputCardHtml({ question: "" }), "");
});

test("inputCardChoices geeft de keuzes terug", () => {
  const card = buildInputCard({ question: "Kies", options: [{ id: "ja", label: "Ja" }] });
  const choices = inputCardChoices(card);
  assert.deepEqual(choices, ["ja", "accept"]);
});

test("preview wordt afgekapt", () => {
  const card = buildInputCard({ question: "Kies", preview: "x".repeat(300) });
  assert.ok(card.preview.length <= 201);
});
