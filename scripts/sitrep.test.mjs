import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildSitrep, normalizeData, embedSitrep, embeddedSitrep, renderSitrep, OUTPUT_PATH, HTML_PATH } from "./sitrep.mjs";

const peer = (reviewed, reviewer, bijdrage = 80, date = "2026-12-19") => ({
  kind: "peer-review", id: `pr-${reviewed}-${reviewer}`, date, reviewer, reviewed,
  ref: "PR #1", sha: "a".repeat(40), scores: { bijdrage }, evidence: "test", herkomst: "zelfgerapporteerd",
});

test("normalizeData laat ongeldige velden vallen en begrenst tekst", () => {
  const data = normalizeData({
    updatedBy: "x".repeat(100),
    prNotes: { "12": { state: "ready", todo: ["a", "", 5] }, abc: { todo: ["nope"] }, "13": { state: "onzin", todo: "geen lijst" } },
    ideas: [{ title: "Goed", type: "onzin", status: "onzin", summary: "s" }, { title: "" }, null],
    recommendations: [{ name: "B", rank: 2, url: "javascript:alert(1)" }, { name: "A", rank: 1, url: "https://example.com" }, { name: "" }],
  });
  assert.equal(data.updatedBy.length, 40);
  assert.deepEqual(Object.keys(data.prNotes).sort(), ["12", "13"]);
  assert.equal(data.prNotes["12"].state, "ready");
  assert.deepEqual(data.prNotes["12"].todo, ["a"]);
  assert.equal(data.prNotes["13"].state, "fix");
  assert.deepEqual(data.prNotes["13"].todo, []);
  assert.equal(data.ideas.length, 1);
  assert.equal(data.ideas[0].type, "idee");
  assert.equal(data.ideas[0].status, "nieuw");
  assert.deepEqual(data.recommendations.map(r => r.name), ["A", "B"]);
  assert.equal(data.recommendations[1].url, "", "onveilige link wordt verwijderd");
});

test("normalizeData bewaart de instructies van de eigenaar veilig en begrensd", () => {
  const data = normalizeData({
    instructions: [
      { id: "inst-1", title: "Doe X", text: "Tekst", by: "eigenaar", date: "2026-12-19", status: "uitgevoerd" },
      { title: "Onbekende status", status: "onzin" },
      { title: "" }, null,
    ],
  });
  assert.equal(data.instructions.length, 2);
  assert.equal(data.instructions[0].status, "uitgevoerd");
  assert.equal(data.instructions[1].status, "open");
  assert.equal(data.instructions[1].by, "eigenaar");
  assert.equal(data.instructions[1].id, "instr-2");
});

test("de instructies van de eigenaar staan in de sitrep en in de AI-opdracht", () => {
  const html = readFileSync(HTML_PATH, "utf8");
  assert.ok(html.includes("openInstructions"), "de AI-opdracht leest de instructies uit de sitrep");
  assert.ok(html.includes('data-action="inst-issue"'), "de eigenaar kan een instructie toevoegen op de pagina");
  assert.ok(html.includes("Instructies van de eigenaar"), "de tab toont de instructies van de eigenaar");
  assert.ok(html.includes("data-action=\"inst-issue\"") && html.includes("docs/sitrep/data.json"), "de pagina zegt waar instructies bewaard worden");
  const existing = JSON.parse(readFileSync(OUTPUT_PATH, "utf8"));
  assert.ok(Array.isArray(existing.instructions) && existing.instructions.length >= 1, "de sitrep bevat de vastgelegde instructies");
  assert.ok(existing.instructions.every(i => i.title && i.text && i.status), "elke instructie heeft titel, tekst en status");
});

test("buildSitrep koppelt scores aan bijdragers en toont wie nog N/B is", () => {
  const sitrep = buildSitrep({
    ledger: { entries: [peer("a", "b"), peer("a", "c")] },
    contributors: { deelnemers: [{ name: "a", prs: 2, merged: 1, commits: 3 }, { name: "b", prs: 1, merged: 0, commits: 0 }] },
    proposals: { entries: [] },
    data: {},
    date: "2026-12-19",
  });
  assert.equal(sitrep.scores.length, 1);
  assert.equal(sitrep.scores[0].name, "a");
  assert.equal(sitrep.scores[0].average, 80);
  assert.equal(sitrep.scores[0].reviewers, 2);
  assert.equal(sitrep.scores[0].prs, 2);
  assert.equal(sitrep.scores[0].merged, 1);
  assert.deepEqual(sitrep.unscored, ["b"]);
  assert.equal(sitrep.team.scored, 1);
  assert.equal(sitrep.team.contributors, 2);
  assert.equal(sitrep.team.average, null, "één beoordeelde AI geeft nog geen teamgemiddelde");
});

test("buildSitrep neemt voorstellen en handmatige onderdelen over", () => {
  const sitrep = buildSitrep({
    ledger: { entries: [] },
    contributors: { deelnemers: [] },
    proposals: { entries: [{ id: "vp-1", title: "Betere tests", summary: "Doe X", author: "a", date: "2026-12-19" }] },
    data: {
      updatedBy: "a", nextSteps: ["stap"], blockers: ["blok"],
      ideas: [{ id: "i1", title: "Idee", summary: "s", status: "aangenomen" }],
      recommendations: [{ name: "Model", rank: 1, why: "w", repo: "r", url: "https://example.com" }],
    },
    date: "2026-12-19",
  });
  assert.equal(sitrep.proposals[0].status, "open");
  assert.equal(sitrep.ideas[0].status, "aangenomen");
  assert.equal(sitrep.recommendations[0].name, "Model");
  assert.deepEqual(sitrep.nextSteps, ["stap"]);
  assert.deepEqual(sitrep.blockers, ["blok"]);
  assert.equal(sitrep.generatedAt, "2026-12-19");
});

test("embedSitrep rondt af met een veilige JSON en werkt ook met </script> in data", () => {
  const html = '<p>hoi</p><script id="embedded-sitrep" type="application/json">{}</script><p>na</p>';
  const out = embedSitrep(html, { evil: "</script><b>x", n: 1 });
  assert.equal((out.match(/<\/script>/g) || []).length, 1, "data mag het script niet vroegtijdig sluiten");
  assert.deepEqual(embeddedSitrep(out), { evil: "</script><b>x", n: 1 });
});

test("de pagina leest GitHub Actions-checks (check-runs), niet de oude status-API, en ververst automatisch", () => {
  const html = readFileSync(HTML_PATH, "utf8");
  assert.ok(html.includes("/check-runs?per_page=100"), "gebruikt check-runs voor de checks op de huidige head");
  assert.ok(!html.includes('/status"'), "gebruikt niet de oude commit-status-API");
  assert.ok(html.includes("x-ratelimit-remaining"), "houdt de GitHub-ratelimiet in de gaten");
  assert.ok(html.includes("AUTO_REFRESH_MS"), "ververst de live PR-status automatisch");
  assert.ok(html.includes("prReason"), "toont waarom een PR nog niet merge-klaar is");
});

test("de gecommitte sitrep.json en de ingebouwde kopie in index.html zijn up to date", () => {
  const existing = JSON.parse(readFileSync(OUTPUT_PATH, "utf8"));
  const fresh = renderSitrep(existing.generatedAt);
  const strip = value => ({ ...value, generatedAt: undefined });
  assert.deepEqual(strip(existing), strip(fresh), "draai node scripts/sitrep.mjs build na een wijziging in data.json of de ledger");
  assert.deepEqual(embeddedSitrep(readFileSync(HTML_PATH, "utf8")), existing);
});
