import test from "node:test";
import assert from "node:assert/strict";
import { parseFacts, looksSecret, knowledgeContext, rememberFromMessage, memoryConsentFor, deduplicateMemories, searchMemories, rankRelevantMemories } from "../src/personal-memory.js";
import { personalContext } from "../src/council-chat.js";

test("parseFacts haalt max 3 feiten, zonder dubbels en geheimen", () => {
  const facts = parseFacts("- Woont in Voorbeeldstad\n- Heeft een huisdier Rex\n- wachtwoord: abc123\n- woont in voorbeeldstad\n- Werkt op afstand\n- Studeert informatica", [{ text: "Werkt op afstand" }]);
  assert.deepEqual(facts, ["Woont in Voorbeeldstad", "Heeft een huisdier Rex", "Studeert informatica"]);
  assert.deepEqual(parseFacts("GEEN"), []);
});

test("looksSecret herkent sleutels, IBANs, JWTs en private keys", () => {
  assert.ok(looksSecret("mijn key is gsk_abcdefghijklmnop123"));
  assert.ok(looksSecret("BE68 5390 0754 7034"));
  assert.ok(looksSecret("-----BEGIN OPENSSH PRIVATE KEY-----"));
  assert.ok(looksSecret("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdef123456"));
  assert.ok(!looksSecret("Ik wil 2200 euro budget plannen"));
  assert.ok(looksSecret("AKIA" + "IOSFODNN7EXAMPLE"));
  assert.ok(looksSecret("sk_live_" + "51Example0123456789abcdef"));
  assert.ok(looksSecret("DefaultEndpointsProtocol=https;AccountName=xxx"));
  assert.ok(looksSecret("https://hooks.slack.com/services/" + "T00000000/B00000000/XXXXXXXX"));
});

test("kennisbestanden komen mee in de persoonlijke context", () => {
  const data = { profile: { sharing: "relevant" }, memory: [], knowledge: [{ name: "over-mij.md", text: "Huisdier: Rex" }] };
  assert.match(knowledgeContext(data), /over-mij\.md[\s\S]*Rex/);
  assert.match(personalContext(data), /Kennisbestanden[\s\S]*Rex/);
  assert.equal(personalContext({ ...data, profile: { sharing: "none" } }), "");
});

test("rememberFromMessage bewaart feiten en respecteert uitzetten", async () => {
  const data = { profile: { sharing: "relevant" }, preferences: {}, memory: [] };
  let saved = 0;
  const ask = async () => "- Wil een eigen softwareproject lanceren";
  const f = await rememberFromMessage({ data, question: "Ik wil dit jaar een eigen softwareproject opzetten", members: [{ provider: "groq", model: "x" }], ask, save: () => saved++ });
  assert.deepEqual(f, ["Wil een eigen softwareproject lanceren"]);
  assert.equal(data.memory[0].category, "Automatisch");
  assert.equal(saved, 1);
  data.preferences.autoRemember = false;
  assert.deepEqual(await rememberFromMessage({ data, question: "Ik verhuis volgende maand naar een andere stad", members: [{ provider: "groq", model: "x" }], ask, save() {} }), []);
});

test("automatisch onthouden stopt bij 'altijd eerst vragen' zonder toestemming", async () => {
  const data = { profile: { sharing: "ask" }, preferences: {}, memory: [] };
  let calls = 0;
  const ask = async () => { calls++; return "- Woont in Voorbeeldstad"; };
  const args = { data, question: "Ik wil volgende maand verhuizen naar een andere stad", members: [{ provider: "groq", model: "x" }], ask, save: () => {} };
  assert.deepEqual(await rememberFromMessage(args), []);
  assert.equal(calls, 0, "geen cloudcall zonder toestemming");
  assert.equal(data.memory.length, 0);

  const f = await rememberFromMessage({ ...args, memoryConsent: true });
  assert.equal(calls, 1);
  assert.deepEqual(f, ["Woont in Voorbeeldstad"]);
  assert.equal(data.memory.length, 1);
});

test("per-bericht-toestemming voor automatisch onthouden bij 'altijd eerst vragen'", () => {
  assert.equal(memoryConsentFor({ profile: { sharing: "ask" } }, () => false), false);
  assert.equal(memoryConsentFor({ profile: { sharing: "ask" } }, () => true), true);
  assert.equal(memoryConsentFor({ profile: { sharing: "ask" } }, null), false);
  assert.equal(memoryConsentFor({ profile: { sharing: "relevant" } }, () => false), true);
  assert.equal(memoryConsentFor({ profile: { sharing: "none" } }, () => true), false);
});

test("ontbrekende sharing waarde gedraagt als 'altijd eerst vragen'", async () => {
  const data = { profile: {}, preferences: {}, memory: [] };
  let calls = 0;
  const ask = async () => { calls++; return "- Werkt op afstand"; };
  const f = await rememberFromMessage({ data, question: "Ik werk op afstand vanuit home", members: [{ provider: "groq", model: "x" }], ask, save: () => {} });
  assert.deepEqual(f, []);
  assert.equal(calls, 0);
});

test("deduplicateMemories, searchMemories en rankRelevantMemories werken lokaal en veilig", () => {
  const mems = [
    { text: "Gebruikt TypeScript en Rust", category: "Werk" },
    { text: "gebruikt typescript en rust", category: "Automatisch", pinned: true },
    { text: "token: github_pat_11ABCDEFGHIJKLMNOPQRSTUVWX", category: "Automatisch" },
    { text: "Wil betere Nederlandse voicechat", category: "Project" },
    { text: "Houdt van koken op zondag", category: "Persoonlijk" },
  ];
  const deduped = deduplicateMemories(mems);
  assert.equal(deduped.length, 3, "dubbel en geheim worden verwijderd");
  assert.equal(deduped[0].pinned, true, "vastgezette versie blijft bewaard");

  assert.equal(searchMemories(deduped, "voicechat").length, 1);
  assert.equal(searchMemories(deduped, "", "Persoonlijk").length, 1);

  const ranked = rankRelevantMemories(deduped, "Hoe verbeter ik mijn Nederlandse voicechat?", { maxItems: 2 });
  assert.equal(ranked.length, 2);
  assert.ok(ranked.some(m => m.text.includes("voicechat")), "relevante herinnering moet bovenaan staan");
  assert.ok(ranked.some(m => m.pinned), "vastgezette kernherinnering blijft altijd behouden");
});



test("Unicode-herinneringen uit Japanse, Chinese, Arabische en Cyrillische tekst blijven behouden", () => {
  const memories = [
    { text: "日本語の記憶" },
    { text: "中文记忆" },
    { text: "ذكرى عربية" },
    { text: "Русская память" },
  ];
  assert.deepEqual(deduplicateMemories(memories).map(item => item.text), memories.map(item => item.text));
  const ranked = rankRelevantMemories(memories, "中文", { maxChars: 100 });
  assert.equal(ranked[0]?.text, "中文记忆", "de relevante Chinese herinnering krijgt de hoogste score");
  assert.deepEqual(searchMemories(memories, "中文").map(item => item.text), ["中文记忆"]);
});

test("rankRelevantMemories respecteert maxChars ook als het eerste item te groot is", () => {
  const memories = [
    { text: "Dit vastgezette geheugenitem is veel te groot voor het ingestelde budget", pinned: true },
    { text: "Kort feit" },
  ];
  const picked = rankRelevantMemories(memories, "iets", { maxChars: 20 });
  assert.deepEqual(picked.map(item => item.text), ["Kort feit"]);
  assert.ok(picked.reduce((sum, item) => sum + item.text.length + 4, 0) <= 20);
  assert.deepEqual(rankRelevantMemories([{ text: "Dit past niet" }], "", { maxChars: 3 }), []);
});
