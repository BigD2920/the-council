import test from "node:test";
import assert from "node:assert/strict";
import { labelsFor } from "./issue-triage.mjs";
import { loadClaimAreas } from "./claim-areas.mjs";

const { gebieden } = loadClaimAreas();
const labels = (title, body = "") => labelsFor({ title, body }, gebieden);

test("prioriteit komt alleen uit de titel; de hoogste wint", () => {
  assert.deepEqual(labels("[PRIORITEIT 1b] Duo-modus"), ["prioriteit-1"]);
  assert.deepEqual(labels("[AUDIT P0/P1] Protect main"), ["prioriteit-0"]);
  assert.deepEqual(labels("[AI TASK] Skins opnieuw", "dit is PRIORITEIT 1"), []);
  assert.deepEqual(labels("P10 en MP3 zijn geen prioriteit"), []);
});

test("gebied komt uit bestanden, claimregels en titelscope", () => {
  assert.deepEqual(labels("x", "zie `app/src-tauri/src/selfwork.rs`"), ["gebied: selfwork"]);
  assert.deepEqual(labels("x", "`app/src/selfwork-taken.js`"), ["gebied: selfwork"]);
  assert.deepEqual(labels("x", "claim: updater"), ["gebied: updater"]);
  assert.deepEqual(labels("feat(sync): delen"), ["gebied: sync"]);
});

test("gedeelde gebieden, onbekende bestanden en een lege tekst geven geen label", () => {
  assert.deepEqual(labels("x", "lees AGENTS.md, werk CHANGELOG.md en docs/iets.md bij"), []);
  assert.deepEqual(labelsFor({ title: "x", body: null }, gebieden), []);
});
