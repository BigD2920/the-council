import test from "node:test";
import assert from "node:assert/strict";
import {
  parseSkill, loadSkills, skillSummary, skillFull, dedupeSkills,
  resolveSkill, matchSkills, skillPromptBlock, mergeSkillSources,
} from "../src/skill-loader.js";

const VALID = `---
name: sitrep-bijwerken
description: Gebruik na elke PR om de sitrep bij te werken.
version: 1.0.0
---
# Stappen
1. Build
2. Check
`;

test("een geldige skill wordt geparsed", () => {
  const r = parseSkill(VALID);
  assert.equal(r.ok, true);
  assert.equal(r.skill.name, "sitrep-bijwerken");
  assert.equal(r.skill.description, "Gebruik na elke PR om de sitrep bij te werken.");
  assert.equal(r.skill.version, "1.0.0");
  assert.equal(r.skill.source, "repo");
  assert.match(r.skill.body, /Build/);
});

test("ontbrekende frontmatter wordt geweigerd", () => {
  const r = parseSkill("# Geen frontmatter\nhallo");
  assert.equal(r.ok, false);
  assert.match(r.error, /frontmatter/);
});

test("ontbrekende name of description wordt geweigerd", () => {
  assert.equal(parseSkill("---\ndescription: x\n---\nbody").ok, false);
  assert.equal(parseSkill("---\nname: ok\n---\nbody").ok, false);
});

test("ongeldige naam wordt geweigerd", () => {
  const r = parseSkill("---\nname: Bad_Name\ndescription: x\n---\nbody");
  assert.equal(r.ok, false);
  assert.match(r.error, /naam/);
});

test("loadSkills slaat ongeldige over en telt ze", () => {
  const { skills, skipped } = loadSkills([
    { text: VALID, source: "repo" },
    { text: "geen frontmatter", source: "personal" },
  ]);
  assert.equal(skills.length, 1);
  assert.equal(skipped.length, 1);
  assert.equal(skipped[0].source, "personal");
});

test("skillSummary geeft alleen naam en beschrijving", () => {
  const { skill } = parseSkill(VALID);
  const s = skillSummary(skill);
  assert.deepEqual(Object.keys(s).sort(), ["description", "name", "source", "version"]);
  assert.equal(s.name, "sitrep-bijwerken");
});

test("skillFull kopieert de hele skill", () => {
  const { skill } = parseSkill(VALID);
  const f = skillFull(skill);
  assert.equal(f.body, skill.body);
  assert.notEqual(f, skill);
});

test("dedupeSkills: repo wint boven persoonlijk bij gelijke naam", () => {
  const { skill: repoSkill } = parseSkill(VALID, { source: "repo" });
  const personalText = VALID.replace("Gebruik na elke PR", "PERSONAL versie");
  const { skill: personalSkill } = parseSkill(personalText, { source: "personal" });
  const deduped = dedupeSkills([personalSkill, repoSkill]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].source, "repo");
  assert.match(deduped[0].description, /Gebruik na elke PR/);
});

test("resolveSkill vindt de repo-versie bij botsing", () => {
  const { skill: repoSkill } = parseSkill(VALID, { source: "repo" });
  const personalText = VALID.replace("sitrep-bijwerken", "personal-skill");
  const { skill: other } = parseSkill(personalText.replace("personal-skill", "sitrep-bijwerken"), { source: "personal" });
  const found = resolveSkill([other, repoSkill], "sitrep-bijwerken");
  assert.equal(found.source, "repo");
});

test("matchSkills filtert op trefwoord", () => {
  const { skills } = loadSkills([{ text: VALID, source: "repo" }]);
  assert.equal(matchSkills(skills, "sitrep").length, 1);
  assert.equal(matchSkills(skills, "onzin-woord").length, 0);
  assert.equal(matchSkills(skills, "").length, 1);
});

test("skillPromptBlock is leeg zonder match", () => {
  const { skills } = loadSkills([{ text: VALID, source: "repo" }]);
  assert.equal(skillPromptBlock(skills, "onzin-woord"), "");
  assert.match(skillPromptBlock(skills, "sitrep"), /Beschikbare skills/);
});

test("mergeSkillSources combineert repo en persoonlijk", () => {
  const personalText = `---
name: mijn-skill
description: Persoonlijke skill.
---
body`;
  const merged = mergeSkillSources([{ text: VALID }], [{ text: personalText }]);
  assert.equal(merged.length, 2);
  const names = merged.map(s => s.name).sort();
  assert.deepEqual(names, ["mijn-skill", "sitrep-bijwerken"]);
});
