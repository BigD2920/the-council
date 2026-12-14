import test from "node:test";
import assert from "node:assert/strict";
import { memberState, statusPanel } from "../src/status-ui.js";
import { planPrompt, runPrompt } from "../src/selfwork-ui.js";

test("memberState: groen, rood, oranje en grijs", () => {
  const m = { provider: "groq", model: "llama-3.3-70b-versatile" };
  const base = { councilPrefs: undefined };
  const data = { ...base, metrics: [{ provider: "groq", model: m.model, ok: true, ms: 1200, at: new Date().toISOString() }] };
  assert.equal(memberState(data, m).state, "ok");
  data.metrics.unshift({ provider: "groq", model: m.model, ok: false, ms: 0, error: "503", at: new Date().toISOString() });
  assert.equal(memberState(data, m).state, "fout");
  assert.equal(memberState({ metrics: [] }, { provider: "groq", model: "x" }).state, "nieuw");
  const esc = s => String(s);
  assert.match(statusPanel({ metrics: [] }, esc), /Status van je raad/);
});

test("zelfwerk-opdrachten: plan wijzigt niets, uitvoeren merget nooit", () => {
  assert.match(planPrompt("x"), /wijzig niets/);
  assert.match(runPrompt("x", "p"), /Merge NOOIT/);
  assert.match(runPrompt("x", "p"), /gh pr create/);
});
