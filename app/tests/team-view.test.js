import test from "node:test";
import assert from "node:assert/strict";
import {
  TEAM_ROLES, teamView, teamSummary, statusInPlainWords,
} from "../src/team-view.js";

test("TEAM_ROLES 5", () => {
  assert.equal(TEAM_ROLES.length, 5);
});

test("teamView bevat 5 rollen", () => {
  const v = teamView({ team: {} });
  assert.equal(v.length, 5);
  assert.equal(v[0].role, "Voorzitter");
});

test("teamView status plain", () => {
  const v = teamView({ team: { bouwer: { status: "running", lastStep: "code schrijven" } } });
  const bouwer = v.find(x => x.role === "Bouwer");
  assert.equal(bouwer.status, "Bezig");
  assert.equal(bouwer.lastStep, "code schrijven");
});

test("statusInPlainWords", () => {
  assert.equal(statusInPlainWords("done"), "Klaar");
  assert.equal(statusInPlainWords("failed"), "Mislukt");
  assert.equal(statusInPlainWords("x"), "Onbekend");
});

test("teamSummary", () => {
  const s = teamSummary({ team: { bouwer: { status: "running" }, tester: { status: "done" } } });
  assert.equal(s.total, 5);
  assert.equal(s.active, 1);
  assert.equal(s.done, 1);
});