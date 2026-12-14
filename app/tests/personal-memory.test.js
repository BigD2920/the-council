import test from "node:test";
import assert from "node:assert/strict";
import { parseFacts, looksSecret, knowledgeContext, rememberFromMessage } from "../src/personal-memory.js";
import { personalContext } from "../src/council-chat.js";

test("parseFacts haalt max 3 feiten, zonder dubbels en geheimen", () => {
  const facts = parseFacts("- Woont in Kalmthout\n- Heeft een hond Lola\n- wachtwoord: abc123\n- woont in kalmthout\n- Werkt in ploegen\n- Studeert graduaat programmeren", [{ text: "Werkt in ploegen" }]);
  assert.deepEqual(facts, ["Woont in Kalmthout", "Heeft een hond Lola", "Studeert graduaat programmeren"]);
  assert.deepEqual(parseFacts("GEEN"), []);
});

test("looksSecret herkent sleutels en nummers", () => {
  assert.ok(looksSecret("mijn key is gsk_abcdefghijklmnop123"));
  assert.ok(looksSecret("BE68 5390 0754 7034"));
  assert.ok(!looksSecret("Ik wil 2200 euro netto verdienen"));
});

test("kennisbestanden komen mee in de persoonlijke context", () => {
  const data = { profile: { sharing: "relevant" }, memory: [], knowledge: [{ name: "over-mij.md", text: "Hond: Lola" }] };
  assert.match(knowledgeContext(data), /over-mij\.md[\s\S]*Lola/);
  assert.match(personalContext(data), /Kennisbestanden[\s\S]*Lola/);
  assert.equal(personalContext({ ...data, profile: { sharing: "none" } }), "");
});

test("rememberFromMessage bewaart feiten en respecteert uitzetten", async () => {
  const data = { profile: { sharing: "relevant" }, preferences: {}, memory: [] };
  let saved = 0;
  const ask = async () => "- Wil snel extra geld verdienen";
  const f = await rememberFromMessage({ data, question: "Ik wil snel wat geld bijverdienen naast mijn werk", members: [{ provider: "groq", model: "x" }], ask, save: () => saved++ });
  assert.deepEqual(f, ["Wil snel extra geld verdienen"]);
  assert.equal(data.memory[0].category, "Automatisch");
  assert.equal(saved, 1);
  data.preferences.autoRemember = false;
  assert.deepEqual(await rememberFromMessage({ data, question: "Ik verhuis volgende maand naar Antwerpen", members: [{ provider: "groq", model: "x" }], ask, save() {} }), []);
});
