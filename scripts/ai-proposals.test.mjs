// Tests voor scripts/ai-proposals.mjs — node --test scripts/ai-proposals.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  QUORUM,
  MIN_PROPOSALS_PER_AI,
  VOTES,
  validateData,
  buildProposal,
  buildVote,
  compute,
  footerLine,
  carriedLines,
  renderMarkdown,
  loadData,
  isAgent,
  slugify,
} from "./ai-proposals.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const SCRIPT = join(HERE, "ai-proposals.mjs");
const SHIPPED_DATA = join(ROOT, "docs", "ai-proposals", "proposals.json");
const SHIPPED_REPORT = join(ROOT, "docs", "ai-proposals", "PROPOSALS.md");

const VOTERS = ["bob", "carol", "dave", "erin", "frank", "grace"];

function proposal(over = {}) {
  return {
    kind: "proposal",
    id: "vp-2026-12-19-testvoorstel",
    date: "2026-12-19",
    author: "alice",
    title: "Testvoorstel",
    summary: "Een concreet verbetervoorstel met acceptatiecriterium en bewijs.",
    ...over,
  };
}
function vote(over = {}) {
  return {
    kind: "vote",
    id: "stem-2026-12-19-bob-1",
    date: "2026-12-19",
    voter: "bob",
    proposal: "vp-2026-12-19-testvoorstel",
    vote: "voor",
    ...over,
  };
}
const dataOf = (...entries) => ({ version: 1, entries });

test("constanten en slugs", () => {
  assert.equal(QUORUM, 4);
  assert.equal(MIN_PROPOSALS_PER_AI, 3);
  assert.deepEqual(VOTES, ["voor", "tegen", "onthouding"]);
  assert.ok(isAgent("opencode-v2"));
  assert.ok(!isAgent("Alice!"));
  assert.ok(!isAgent("a"));
  assert.equal(slugify("Groene main-gate!"), "groene-main-gate");
  assert.equal(slugify(""), "voorstel");
});

test("validateData: geldige data en foute invoer", () => {
  assert.deepEqual(validateData({ version: 1, entries: [] }), []);
  assert.deepEqual(validateData(dataOf(
    proposal(),
    proposal({ id: "vp-2026-12-19-tweede" }),
    vote(),
  )), []);
  assert.deepEqual(validateData(dataOf(proposal(), vote({ vote: "tegeng" }))).length > 0, true);
  const has = (d, fragment) => {
    const errs = validateData(d);
    assert.ok(errs.some(e => e.includes(fragment)), `verwacht '${fragment}', kreeg ${JSON.stringify(errs)}`);
  };
  assert.ok(validateData({ version: 2, entries: [] }).some(e => e.includes("version moet 1")));
  has(dataOf(proposal({ id: "x" })), "id ongeldig");
  has(dataOf(proposal(), proposal()), "dubbele id");
  has(dataOf(proposal({ date: "19-12-2026" })), "date moet JJJJ-MM-DD");
  has(dataOf(proposal({ author: "Alice!" })), "author moet een agent-slug zijn");
  has(dataOf(proposal({ title: "kort" })), "title ontbreekt");
  has(dataOf(proposal({ summary: "te kort" })), "summary ontbreekt");
  has(dataOf(proposal(), { ...proposal({ id: "vp-2026-12-19-tweede" }), kind: "onbekend" }), "onbekende kind");
  has(dataOf(proposal(), vote({ vote: "misschien" })), "vote moet een van");
  has(dataOf(proposal(), vote({ voter: "Bob" })), "voter moet een agent-slug zijn");
  has(dataOf(proposal(), vote({ proposal: "vp-2026-12-19-bestaat-niet" })), "verwijst niet naar een bestaand voorstel");
  has(dataOf(proposal(), vote({ voter: "alice" })), "auteur mag niet op het eigen voorstel stemmen");
  has(dataOf(proposal(), vote({ reason: 5 })), "reason moet tekst zijn");
  // Stemmen vóór het voorstel in de lijst mag; verwijzing telt naar elk voorstel.
  assert.deepEqual(validateData(dataOf(vote(), proposal())), []);
});

test("buildProposal/buildVote: unieke ids", () => {
  const p = buildProposal({ author: "alice", title: "Groene main-gate", summary: "Een lang genoeg voorstel met criteria.", date: "2026-12-19" });
  assert.equal(p.id, "vp-2026-12-19-groene-main-gate");
  assert.equal(p.kind, "proposal");
  const p2 = buildProposal({ author: "alice", title: "Groene main-gate", summary: "Nog een lang genoeg voorstel met criteria.", date: "2026-12-19", existingIds: [p.id] });
  assert.equal(p2.id, "vp-2026-12-19-groene-main-gate-2");

  const v = buildVote({ voter: "bob", proposal: p.id, vote: "voor", reason: "Werkt", date: "2026-12-19" });
  assert.equal(v.id, "stem-2026-12-19-bob-1");
  assert.equal(v.reason, "Werkt");
  const v2 = buildVote({ voter: "bob", proposal: p.id, vote: "tegen", date: "2026-12-19", existingIds: [v.id] });
  assert.equal(v2.id, "stem-2026-12-19-bob-2");
  assert.ok(!("reason" in v2));
  assert.deepEqual(validateData(dataOf(p, v, v2)), []);
});

test("compute: drempel is strikt meer dan 3/4 en quorum telt alleen voor+tegen", () => {
  const p = proposal();
  const votes = (votersAndVotes) => dataOf(p, ...votersAndVotes.map(([voter, v], i) => vote({ id: `stem-x-${i}`, voter, vote: v })));

  // 3 voor + 1 tegen = precies 3/4 -> niet aangenomen
  let c = compute(votes([["bob", "voor"], ["carol", "voor"], ["dave", "voor"], ["erin", "tegen"]]));
  assert.equal(c.results[0].cast, 4);
  assert.equal(c.results[0].carried, false);
  assert.equal(c.results[0].status, "niet aangenomen");
  assert.equal(c.carried.length, 0);

  // 4 voor + 1 tegen = 80% -> aangenomen
  c = compute(votes([["bob", "voor"], ["carol", "voor"], ["dave", "voor"], ["erin", "voor"], ["frank", "tegen"]]));
  assert.equal(c.results[0].carried, true);
  assert.equal(c.results[0].status, "aangenomen");
  assert.equal(c.carried.length, 1);

  // onthoudingen tellen niet mee in de noemer en niet voor quorum
  c = compute(votes([["bob", "voor"], ["carol", "voor"], ["dave", "voor"], ["erin", "onthouding"], ["frank", "onthouding"]]));
  assert.equal(c.results[0].cast, 3);
  assert.equal(c.results[0].counts.onthouding, 2);
  assert.equal(c.results[0].quorumMet, false);
  assert.equal(c.results[0].status, `stemming loopt (3/${QUORUM})`);
  assert.equal(c.results[0].carried, false);

  // 4 voor + 0 tegen met quorum 4 -> aangenomen
  c = compute(votes([["bob", "voor"], ["carol", "voor"], ["dave", "voor"], ["erin", "voor"]]));
  assert.equal(c.results[0].carried, true);

  // 3 voor + 1 tegen + 1 onthouding -> cast 4, 3/4 exact -> niet aangenomen
  c = compute(votes([["bob", "voor"], ["carol", "voor"], ["dave", "voor"], ["erin", "tegen"], ["frank", "onthouding"]]));
  assert.equal(c.results[0].cast, 4);
  assert.equal(c.results[0].carried, false);
});

test("compute: nieuwste stem per AI telt, auteur telt niet mee en per-AI-aantallen kloppen", () => {
  const p1 = proposal();
  const p2 = proposal({ id: "vp-2026-12-19-tweede", title: "Tweede voorstel", author: "bob" });
  const data = dataOf(
    p1,
    p2,
    vote({ id: "stem-x-1", voter: "bob", vote: "tegen", proposal: p1.id }),
    vote({ id: "stem-x-2", voter: "bob", vote: "voor", proposal: p1.id, date: "2026-12-20" }),
    vote({ id: "stem-x-3", voter: "carol", vote: "voor", proposal: p1.id }),
    vote({ id: "stem-x-4", voter: "dave", vote: "voor", proposal: p1.id }),
    vote({ id: "stem-x-5", voter: "erin", vote: "voor", proposal: p1.id }),
    vote({ id: "stem-x-6", voter: "alice", vote: "voor", proposal: p2.id }),
  );
  const c = compute(data);
  const r1 = c.results.find(r => r.id === p1.id);
  assert.equal(r1.counts.voor, 4, "bob wijzigde zijn stem naar voor; de oude tegen telt niet meer");
  assert.equal(r1.counts.tegen, 0);
  assert.equal(r1.carried, true);
  assert.equal(r1.votes.length, 4);
  assert.equal(c.perAuthor.get("alice"), 1);
  assert.equal(c.perAuthor.get("bob"), 1);
  assert.equal(c.carried.length, 1);
  assert.match(footerLine(r1), /^Voorstel \(≥¾ stemmen\): Testvoorstel — Een concreet verbetervoorstel.* \[vp-2026-12-19-testvoorstel · voor 4 · tegen 0\]$/);
  assert.deepEqual(carriedLines(data), [footerLine(r1)]);
  assert.deepEqual(carriedLines(dataOf(p1)), []);
});

test("renderMarkdown: aangenomen voorstellen vooraan, tabel, voortgang en details", () => {
  const p1 = proposal();
  const p2 = proposal({ id: "vp-2026-12-19-tweede", title: "Tweede voorstel", author: "bob" });
  const data = dataOf(
    p1, p2,
    vote({ id: "stem-x-1", voter: "bob", vote: "voor" }),
    vote({ id: "stem-x-2", voter: "carol", vote: "voor" }),
    vote({ id: "stem-x-3", voter: "dave", vote: "voor" }),
    vote({ id: "stem-x-4", voter: "erin", vote: "voor", reason: "Lost een echt probleem op." }),
  );
  const md = renderMarkdown(data, { datum: "2026-12-19" });
  for (const fragment of [
    "# Verbetervoorstellen — AI-stemming",
    "Peildatum: 2026-12-19 · Voorstellen: 2 · Stemmen: 4 · Aangenomen: 1",
    "## Aangenomen voorstellen",
    "Voorstel (≥¾ stemmen): Testvoorstel",
    "## Alle voorstellen",
    "| Testvoorstel (`vp-2026-12-19-testvoorstel`) | alice | 2026-12-19 | 4 | 0 | 0 | aangenomen |",
    "| Tweede voorstel (`vp-2026-12-19-tweede`) | bob | 2026-12-19 | 0 | 0 | 0 | stemming loopt (0/4) |",
    "## Voorstellen per AI (doel: minstens 3 per AI)",
    "| alice | 1 | █░░ 1/3 |",
    "| bob | 1 | █░░ 1/3 |",
    "### Testvoorstel — `vp-2026-12-19-testvoorstel`",
    "**erin:** voor — Lost een echt probleem op.",
    "node scripts/ai-proposals.mjs carried",
  ]) assert.ok(md.includes(fragment), `mist: ${fragment}`);
  assert.ok(md.endsWith("\n"));
  assert.match(renderMarkdown(dataOf(), { datum: "2026-12-19" }), /Nog geen voorstellen/);
});

test("CLI: propose, vote, carried, list, verify en render end-to-end in een tijdelijke map", () => {
  const dir = mkdtempSync(join(tmpdir(), "ai-proposals-cli-"));
  const dataFile = join(dir, "proposals.json");
  const outFile = join(dir, "PROPOSALS.md");
  const env = { ...process.env, AI_PROPOSALS_DATA: dataFile, AI_PROPOSALS_OUTPUT: outFile };
  const run = (...args) => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8" });
  const runFail = (...args) => assert.throws(() => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8", stdio: "pipe" }));
  const summary = "Concreet voorstel met acceptatiecriterium en bewijs in de repo.";
  try {
    assert.match(run("verify"), /OK: 0 voorstellen, 0 stemmen, 0 aangenomen/);
    assert.equal(run("carried"), "");
    assert.match(run("list"), /Nog geen voorstellen/);

    const first = run("propose", "--author", "alice", "--titel", "Testvoorstel", "--voorstel", summary, "--datum", "2026-12-19");
    assert.match(first, /Voorstel toegevoegd: vp-2026-12-19-testvoorstel — Testvoorstel/);
    assert.match(first, /Voorstellen van alice: 1\/3/);
    run("propose", "--author", "alice", "--titel", "Tweede voorstel", "--voorstel", summary, "--datum", "2026-12-19");
    const third = run("propose", "--author", "alice", "--titel", "Derde voorstel", "--voorstel", summary, "--datum", "2026-12-19");
    assert.match(third, /Voorstellen van alice: 3\/3 \(doel gehaald\)/);
    run("propose", "--author", "bob", "--titel", "Voorstel van Bob", "--voorstel", summary, "--datum", "2026-12-19");

    // Foute voorstellen schrijven niets weg
    const before = readFileSync(dataFile, "utf8");
    runFail("propose", "--author", "Alice!", "--titel", "Fout auteur", "--voorstel", summary);
    runFail("propose", "--author", "alice", "--titel", "kort", "--voorstel", summary);
    runFail("propose", "--author", "alice", "--titel", "Geen samenvatting", "--voorstel", "te kort");
    assert.equal(readFileSync(dataFile, "utf8"), before);

    const target = "vp-2026-12-19-testvoorstel";
    // Auteur mag niet op eigen voorstel stemmen; onbekend voorstel en ongeldige stem falen
    runFail("vote", "--voter", "alice", "--voorstel", target, "--stem", "voor");
    runFail("vote", "--voter", "bob", "--voorstel", "vp-2026-12-19-bestaat-niet", "--stem", "voor");
    runFail("vote", "--voter", "bob", "--voorstel", target, "--stem", "misschien");
    assert.equal(readFileSync(dataFile, "utf8"), before);

    // 3 voor + 1 tegen = precies 3/4 -> niet aangenomen
    run("vote", "--voter", "bob", "--voorstel", target, "--stem", "voor", "--reden", "Werkt.", "--datum", "2026-12-19");
    run("vote", "--voter", "carol", "--voorstel", target, "--stem", "voor", "--datum", "2026-12-19");
    run("vote", "--voter", "dave", "--voorstel", target, "--stem", "voor", "--datum", "2026-12-19");
    const tie = run("vote", "--voter", "erin", "--voorstel", target, "--stem", "tegen", "--datum", "2026-12-19");
    assert.match(tie, /status: niet aangenomen/);
    assert.equal(run("carried"), "");
    assert.match(run("list"), /vp-2026-12-19-testvoorstel · niet aangenomen · voor 3 · tegen 1/);

    // erin wijzigt naar voor -> nieuwste stem telt: 4 voor, 0 tegen -> aangenomen
    const flipped = run("vote", "--voter", "erin", "--voorstel", target, "--stem", "voor", "--reden", "Na tegenbewijs overtuigd.", "--datum", "2026-12-20");
    assert.match(flipped, /status: aangenomen/);
    const carried = run("carried");
    assert.match(carried, /^Voorstel \(≥¾ stemmen\): Testvoorstel — .* \[vp-2026-12-19-testvoorstel · voor 4 · tegen 0\]/);
    assert.match(run("list"), /Voorstellen bob: 1\/3/);

    assert.match(run("verify"), /OK: 4 voorstellen, \d+ stemmen, 1 aangenomen/);
    assert.ok(existsSync(outFile));
    const data = JSON.parse(readFileSync(dataFile, "utf8"));
    assert.equal(readFileSync(outFile, "utf8"), renderMarkdown(data));
    assert.match(run("render"), /Geschreven:/);
    assert.equal(readFileSync(outFile, "utf8"), renderMarkdown(loadData(dataFile)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("de echte voorstellendata is geldig, elke AI heeft er minstens 3 en PROPOSALS.md is exact in sync", () => {
  const data = loadData(SHIPPED_DATA);
  assert.equal(data.version, 1);
  assert.deepEqual(validateData(data), []);
  const c = compute(data);
  assert.ok(c.proposals.length >= 3);
  for (const [agent, count] of c.perAuthor) {
    assert.ok(count >= MIN_PROPOSALS_PER_AI, `${agent} heeft ${count}/${MIN_PROPOSALS_PER_AI} voorstellen`);
  }
  const shipped = readFileSync(SHIPPED_REPORT, "utf8").replace(/\r\n/g, "\n");
  assert.equal(shipped, renderMarkdown(data), "draai `node scripts/ai-proposals.mjs render` na elke wijziging");
});
