import test from "node:test";
import assert from "node:assert/strict";
import { turnStatus, turnStatusView } from "../src/turn-status.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("turnStatus toont echte raadcijfers: AI's, geldige antwoorden en tijd", () => {
  const status = turnStatus({ role: "assistant", council: { answers: [
    { ok: true, ms: 1200, label: "Groq" },
    { ok: false, ms: 800, label: "Mistral" },
    { ok: true, ms: 0, label: "Qwen" },
  ], chair: "Groq" } });
  assert.equal(status.ok, false);
  assert.deepEqual(status.parts, ["3 AI's", "2/3 geldig", "2.0 s"]);
  assert.equal(status.summary, "3 AI's · 2/3 geldig · 2.0 s");
});

test("turnStatus toont de agent en gewijzigde bestanden als die er zijn", () => {
  const status = turnStatus({ role: "assistant", agent: "Gemini CLI", changedFiles: ["a.rs", "b.js"] });
  assert.equal(status.summary, "Gemini CLI · 2 bestanden");
});

test("turnStatus geeft niets bij een gewoon antwoord of een gebruikersbericht", () => {
  assert.equal(turnStatus({ role: "assistant", text: "Hoi" }), null);
  assert.equal(turnStatus({ role: "user", council: { answers: [{ ok: true }] } }), null);
  assert.equal(turnStatus(null), null);
});

test("turnStatusView escapet de tekst en toont een vinkje of waarschuwing", () => {
  const html = turnStatusView({ role: "assistant", council: { answers: [{ ok: true, ms: 500, label: "<b>x</b>" }] } }, esc);
  assert.match(html, /turn-status ok/);
  assert.doesNotMatch(html, /<b>x<\/b>/);
  const warn = turnStatusView({ role: "assistant", council: { answers: [{ ok: false }] } }, esc);
  assert.match(warn, /turn-status warn/);
  assert.equal(turnStatusView({ role: "assistant", text: "x" }, esc), "");
});
