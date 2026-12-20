import test from "node:test";
import assert from "node:assert/strict";
import { extractRounds, compareModels, roundsPanelHtml } from "../src/rounds.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const chat = [
  { role: "user", text: "vraag 1" },
  { role: "assistant", at: "t1", council: { chair: "Chair", answers: [
    { label: "Groq", ok: true, ms: 1000 },
    { label: "OpenRouter", ok: false, ms: 500, error: "x" },
  ] } },
  { role: "assistant", at: "t2", council: { chair: "Chair", answers: [
    { label: "Groq", ok: true, ms: 1200 },
    { label: "OpenRouter", ok: true, ms: 800 },
  ] } },
  { role: "assistant", at: "t3", text: "geen council" },
];

test("extractRounds neemt alleen berichten met een council", () => {
  const rounds = extractRounds(chat);
  assert.equal(rounds.length, 2);
  assert.equal(rounds[0].chair, "Chair");
  assert.equal(rounds[0].answers.length, 2);
  assert.deepEqual(extractRounds(null), []);
});

test("compareModels telt rondes, succes en gemiddelde tijd per model", () => {
  const cmp = compareModels(extractRounds(chat));
  const groq = cmp.find(s => s.label === "Groq");
  const or = cmp.find(s => s.label === "OpenRouter");
  assert.equal(groq.rounds, 2);
  assert.equal(groq.ok, 2);
  assert.equal(groq.failed, 0);
  assert.ok(Math.abs(groq.successRate - 1) < 1e-9);
  assert.equal(groq.avgMs, 1100);
  assert.equal(or.rounds, 2);
  assert.equal(or.ok, 1);
  assert.equal(or.failed, 1);
  assert.ok(Math.abs(or.successRate - 0.5) < 1e-9);
  // gesorteerd op aantal rondes, dan op ok
  assert.equal(cmp[0].label, "Groq");
});

test("compareModels leeg/onzichtbaar is veilig", () => {
  assert.deepEqual(compareModels([]), []);
  assert.deepEqual(compareModels(null), []);
});

test("roundsPanelHtml toont een tabel en escapt labels", () => {
  const html = roundsPanelHtml(esc, extractRounds(chat));
  assert.match(html, /Rondes &amp; vergelijking/);
  assert.match(html, /Groq/);
  assert.match(html, /100%/);
  assert.match(html, /50%/);
  assert.equal(roundsPanelHtml(esc, []), "");
  // XSS-safe
  const evil = extractRounds([{ role: "assistant", council: { answers: [{ label: "<img src=x onerror=1>", ok: true, ms: 1 }] } }]);
  assert.equal(roundsPanelHtml(esc, evil).includes("<img"), false);
});
