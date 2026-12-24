import test from "node:test";
import assert from "node:assert/strict";
import {
  VIEW_LEVELS, listSkills, skillCard, toggleLevel, emptyState,
  groupBySource, sourceLabel,
} from "../src/skills-tab.js";

const skills = [
  { name: "sitrep-bijwerken", description: "bijwerk de sitrep", source: "repo", version: "1.0", body: "instructies" },
  { name: "peer-review", description: "schrijf een peer review", source: "personal", body: "meer" },
];

test("VIEW_LEVELS bevroren", () => {
  assert.ok(Object.isFrozen(VIEW_LEVELS));
});

test("listSkills zonder query geeft summaries", () => {
  const out = listSkills(skills);
  assert.equal(out.length, 2);
  assert.equal(out[0].name, "sitrep-bijwerken");
  assert.ok(!("body" in out[0]));
});

test("listSkills met query filtert", () => {
  const out = listSkills(skills, { query: "peer" });
  assert.equal(out.length, 1);
  assert.equal(out[0].name, "peer-review");
});

test("listSkills met level FULL geeft volledige skills", () => {
  const out = listSkills(skills, { level: VIEW_LEVELS.FULL });
  assert.equal(out.length, 2);
  assert.equal(out[0].body, "instructies");
});

test("listSkills met query + FULL filtert en geeft full", () => {
  const out = listSkills(skills, { query: "peer", level: VIEW_LEVELS.FULL });
  assert.equal(out.length, 1);
  assert.equal(out[0].name, "peer-review");
  assert.equal(out[0].body, "meer");
});

test("listSkills met lege input", () => {
  assert.deepEqual(listSkills(null), []);
  assert.deepEqual(listSkills([]), []);
});

test("skillCard summary en full", () => {
  const s = skills[0];
  const summary = skillCard(s);
  assert.equal(summary.level, VIEW_LEVELS.SUMMARY);
  assert.ok(!("body" in summary));
  const full = skillCard(s, { level: VIEW_LEVELS.FULL });
  assert.equal(full.level, VIEW_LEVELS.FULL);
  assert.equal(full.body, "instructies");
});

test("skillCard null bij ongeldige skill", () => {
  assert.equal(skillCard(null), null);
});

test("toggleLevel wisselt", () => {
  assert.equal(toggleLevel(VIEW_LEVELS.SUMMARY), VIEW_LEVELS.FULL);
  assert.equal(toggleLevel(VIEW_LEVELS.FULL), VIEW_LEVELS.SUMMARY);
});

test("emptyState", () => {
  assert.equal(emptyState([]).empty, true);
  assert.equal(emptyState(skills).empty, false);
  assert.equal(emptyState(null).empty, true);
});

test("groupBySource en sourceLabel", () => {
  const g = groupBySource(skills);
  assert.equal(g.repo.length, 1);
  assert.equal(g.personal.length, 1);
  assert.equal(sourceLabel("repo"), "Repo");
  assert.equal(sourceLabel("personal"), "Persoonlijk");
});
