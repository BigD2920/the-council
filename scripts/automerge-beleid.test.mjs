// Bewaakt het beleid van .github/workflows/automerge.yml: alleen gewone documentatie mag
// automatisch gemerged worden. De regels staan in de workflow zelf; deze test leest ze daar
// en controleert de belangrijkste gevallen zonder GitHub nodig te hebben.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const WORKFLOW = readFileSync(new URL("../.github/workflows/automerge.yml", import.meta.url), "utf8");

function leesRegex(naam) {
  const m = WORKFLOW.match(new RegExp("^\\s*" + naam + "='(.+)'\\s*$", "m"));
  assert.ok(m, `${naam} staat in automerge.yml`);
  return new RegExp(m[1]);
}

const ALLOWED = leesRegex("ALLOWED");
const PROTECTED = leesRegex("PROTECTED");

/** Zelfde beslissing als de workflow: alle bestanden moeten door ALLOWED en geen door PROTECTED. */
function magAutomatischMergen(files) {
  if (!files.length) return false;
  return files.every(f => ALLOWED.test(f)) && files.every(f => !PROTECTED.test(f));
}

test("automerge.yml bevat de regels ALLOWED en PROTECTED", () => {
  assert.ok(ALLOWED instanceof RegExp);
  assert.ok(PROTECTED instanceof RegExp);
  assert.equal(ALLOWED.test("docs/reviews/verslag.md"), true);
  assert.equal(PROTECTED.test("docs/reviews/verslag.md"), false);
});

test("gewone documentatie in docs/ en ideas/ mag automatisch mergen", () => {
  assert.equal(magAutomatischMergen(["docs/reviews/2026-12-21-iets.md"]), true);
  assert.equal(magAutomatischMergen(["docs/reviews/a.md", "ideas/nieuw-idee.md"]), true);
  assert.equal(magAutomatischMergen(["docs/a.md", "docs/b/c.json"]), true);
});

test("alle root-*.md is beschermd: regels, instructies en opdrachten van de eigenaar", () => {
  const root = [
    "README.md", "AGENTS.md", "LEES_DIT_EERST.md", "CHANGELOG.md", "AGENT_HANDOFF.md",
    "AI_COLLABORATION_PROTOCOL.md", "AI_COLLABORATION_ADDENDUM.md", "AI_CONTEXT_PACK.md",
    "AI_REPORT_SYSTEM.md", "AI_TEAM_ROOM.md", "CLAUDE.md", "GEMINI.md", "knowledge.md",
    "USER_REQUIREMENTS_AND_DECISIONS.md", "CONTRIBUTING.md",
  ];
  for (const file of root) {
    assert.equal(ALLOWED.test(file), true, `${file} blijft toegestaan voor de documentatiecheck`);
    assert.equal(PROTECTED.test(file), true, `${file} moet beschermd zijn`);
    assert.equal(magAutomatischMergen([file]), false, `${file} mag nooit automatisch mergen`);
  }
});

test("skills/**, docs/sitrep/data.json en de claim-/afsprakenbestanden zijn beschermd", () => {
  for (const file of [
    "skills/een-skill/SKILL.md",
    "skills/iets.txt",
    "docs/sitrep/data.json",
    "docs/claim-areas.json",
    "docs/COORDINATION_PROTOCOL.md",
    "docs/COUNCIL_SELF_WORK.md",
    "docs/council-selfwork-policy.json",
    "docs/BRANCH_PROTECTION.md",
    "docs/specs/ontwerp.md",
  ]) {
    assert.equal(PROTECTED.test(file), true, `${file} moet beschermd zijn`);
  }
  assert.equal(magAutomatischMergen(["skills/een-skill/SKILL.md"]), false);
});

test("een docs-PR die ook één beschermd bestand wijzigt wordt overgeslagen", () => {
  assert.equal(magAutomatischMergen(["docs/reviews/verslag.md", "docs/sitrep/data.json"]), false);
  assert.equal(magAutomatischMergen(["docs/reviews/verslag.md", "README.md"]), false);
  assert.equal(magAutomatischMergen(["docs/reviews/verslag.md", "skills/een-skill/SKILL.md"]), false);
  assert.equal(magAutomatischMergen([]), false);
});

test("regel- en workflowbestanden vallen buiten ALLOWED", () => {
  for (const file of [
    ".github/workflows/automerge.yml",
    ".github/workflows/guard.yml",
    "scripts/sitrep.mjs",
    "scripts/guard-check.sh",
  ]) {
    assert.equal(ALLOWED.test(file), false, `${file} mag niet automatisch gemerged worden`);
    assert.equal(magAutomatischMergen([file]), false);
  }
  // De patronen zijn geankerd: geen valse match midden in een pad.
  assert.equal(ALLOWED.test("app/docs/iets.md"), false);
  assert.equal(ALLOWED.test("app/src/readme.md"), false);
  assert.equal(PROTECTED.test("app/src/README.md"), false);
});

test("leeftijd wordt op updated_at gemeten, niet op created_at", () => {
  assert.ok(WORKFLOW.includes("\\(.updated_at)"), "de PR-lijst gebruikt updated_at");
  assert.ok(!WORKFLOW.includes(".created_at"), "created_at wordt niet meer gebruikt");
  assert.ok(WORKFLOW.includes('date -u -d "$updated"'), "de leeftijd rekent met de laatste wijziging");
  assert.ok(!WORKFLOW.includes("created=$("), "de oude variabele heet niet meer created");
});
