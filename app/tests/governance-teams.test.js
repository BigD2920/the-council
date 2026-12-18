import test from "node:test";
import assert from "node:assert/strict";
import { specialistTeamsView, createGovernanceRuntime } from "../src/governance-ui.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("specialistenteams bieden Claude alleen aan als de CLI echt beschikbaar is", () => {
  const data = { preferences: {} };
  const gov = createGovernanceRuntime();

  // Nog geen CLI-lijst geladen: Claude niet aanbieden.
  const leeg = specialistTeamsView(data, { cli: [], models: {} }, gov, esc);
  assert.equal(leeg.includes("Claude (premium)"), false);

  // CLI-lijst zonder Claude: niet aanbieden.
  const zonder = specialistTeamsView(data, { cli: [{ tool: "codex", available: true }], models: {} }, gov, esc);
  assert.equal(zonder.includes("Claude (premium)"), false);

  // Claude gevonden maar niet beschikbaar: niet aanbieden.
  const uit = specialistTeamsView(data, { cli: [{ tool: "claude", available: false }], models: {} }, gov, esc);
  assert.equal(uit.includes("Claude (premium)"), false);

  // Claude gevonden en beschikbaar: wel aanbieden.
  const aan = specialistTeamsView(data, { cli: [{ tool: "claude", available: true }], models: {} }, gov, esc);
  assert.match(aan, /Claude \(premium\)/);
});
