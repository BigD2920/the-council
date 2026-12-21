import test from "node:test";
import assert from "node:assert/strict";
import { groupTasksByOwner, ownerFor, teamSummary, whoIsBusy } from "../src/team-view.js";

test("elke taak valt in één groep", () => {
  const tasks = [
    { id: "1", text: "Plan (Voorzitter)", state: "klaar" },
    { id: "2", text: "Bouwen (Bouwer)", state: "bezig" },
    { id: "3", text: "Testen (Tester)", state: "wacht" },
  ];
  const groups = groupTasksByOwner(tasks);
  const total = Object.values(groups).reduce((s, a) => s + a.length, 0);
  assert.equal(total, tasks.length);
});

test("groepen sorteren op activiteit", () => {
  const tasks = [
    { id: "1", text: "Plan (Voorzitter)", state: "klaar" },
    { id: "2", text: "Bouwen (Bouwer)", state: "bezig" },
  ];
  const summary = teamSummary(tasks);
  assert.equal(summary[0].owner, "Bouwer"); // actief eerst
  assert.equal(summary[0].active, true);
});

test("ownerFor haalt rol uit tekst", () => {
  assert.equal(ownerFor({ text: "Plan (Voorzitter)" }), "Voorzitter");
  assert.equal(ownerFor({ text: "Zonder rol" }), "Eigenaar");
});

test("expliciete owner wint", () => {
  assert.equal(ownerFor({ owner: "Criticus", text: "Plan (Voorzitter)" }), "Criticus");
});

test("whoIsBusy zonder actieve taken", () => {
  const tasks = [{ id: "1", text: "Plan (Voorzitter)", state: "klaar" }];
  assert.equal(whoIsBusy(tasks), "Niemand is nu bezig.");
});

test("whoIsBusy met één actieve", () => {
  const tasks = [{ id: "1", text: "Bouwen (Bouwer)", state: "bezig" }];
  assert.equal(whoIsBusy(tasks), "Bouwer is bezig.");
});

test("whoIsBusy met meerdere actieve", () => {
  const tasks = [
    { id: "1", text: "Bouwen (Bouwer)", state: "bezig" },
    { id: "2", text: "Testen (Tester)", state: "plannen" },
  ];
  const r = whoIsBusy(tasks);
  assert.ok(r.includes("Bouwer"));
  assert.ok(r.includes("Tester"));
});

test("teamSummary telt per status", () => {
  const tasks = [
    { id: "1", text: "Plan (Voorzitter)", state: "klaar" },
    { id: "2", text: "Plan2 (Voorzitter)", state: "bezig" },
  ];
  const summary = teamSummary(tasks);
  const v = summary.find(s => s.owner === "Voorzitter");
  assert.equal(v.total, 2);
  assert.equal(v.done, 1);
});

test("lege takenlijst → lege summary", () => {
  assert.deepEqual(teamSummary([]), []);
  assert.deepEqual(groupTasksByOwner([]), {});
});

test("null taken → veilig", () => {
  assert.deepEqual(teamSummary(null), []);
  assert.deepEqual(groupTasksByOwner(null), {});
});
