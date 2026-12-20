import test from "node:test";
import assert from "node:assert/strict";
import {
  routeSpecialists, scoreCandidate, routingSummary, DEFAULT_WEIGHTS, DEFAULT_TEAM_SIZE,
} from "../src/specialist-routing.js";

const role = { id: "code", label: "Code", tasks: ["code"], requireVision: false };

test("DEFAULT_TEAM_SIZE", () => {
  assert.equal(DEFAULT_TEAM_SIZE, 3);
});

test("scoreCandidate hoger voor betere score", () => {
  const a = scoreCandidate({ score: 90, cost: 1, latencyMs: 100 }, role);
  const b = scoreCandidate({ score: 50, cost: 1, latencyMs: 100 }, role);
  assert.ok(a > b);
});

test("scoreCandidate straft hoge cost", () => {
  const a = scoreCandidate({ score: 80, cost: 10, latencyMs: 100 }, role);
  const b = scoreCandidate({ score: 80, cost: 1, latencyMs: 100 }, role);
  assert.ok(b > a);
});

test("routeSpecialists top 3", () => {
  const cands = [
    { id: "a", provider: "p1", model: "m1", score: 90, cost: 1, latencyMs: 100, family: "f1" },
    { id: "b", provider: "p2", model: "m2", score: 80, cost: 2, latencyMs: 120, family: "f2" },
    { id: "c", provider: "p3", model: "m3", score: 70, cost: 1, latencyMs: 90, family: "f3" },
    { id: "d", provider: "p4", model: "m4", score: 60, cost: 1, latencyMs: 80, family: "f4" },
  ];
  const picked = routeSpecialists(role, cands, { teamSize: 3 });
  assert.equal(picked.length, 3);
  assert.equal(picked[0].id, "a");
});

test("routeSpecialists spreidt families", () => {
  const cands = [
    { id: "a1", provider: "p", model: "m", score: 95, cost: 1, latencyMs: 100, family: "fam" },
    { id: "a2", provider: "p", model: "m2", score: 90, cost: 1, latencyMs: 100, family: "fam" },
    { id: "b", provider: "p2", model: "m3", score: 80, cost: 1, latencyMs: 100, family: "fam2" },
  ];
  const picked = routeSpecialists(role, cands, { teamSize: 2 });
  assert.equal(picked.length, 2);
  assert.notEqual(picked[0].family, picked[1].family);
});

test("routeSpecialists leeg", () => {
  assert.deepEqual(routeSpecialists(role, []), []);
});

test("routingSummary", () => {
  const cands = [
    { id: "a", provider: "p1", model: "m1", score: 90, cost: 1, latencyMs: 100, family: "f1" },
  ];
  const picked = routeSpecialists(role, cands, { teamSize: 1 });
  const s = routingSummary(picked);
  assert.equal(s.count, 1);
  assert.ok(s.topScore > 0);
});