// Tests voor scripts/ai-report.mjs — node --test scripts/ai-report.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PARAMETERS,
  MAX_REVIEWS,
  weightedTotal,
  bar,
  validateLedger,
  buildPeerReview,
  aggregate,
  formatScorecard,
  renderScorecard,
  loadLedger,
} from "./ai-report.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const SCRIPT = join(HERE, "ai-report.mjs");
const SHIPPED_LEDGER = join(ROOT, "docs", "ai-report", "ledger.json");
const SHIPPED_SCORECARD = join(ROOT, "docs", "ai-report", "SCORECARD.md");

const scores = (value = 8) => Object.fromEntries(PARAMETERS.map(p => [p.key, value]));

function peerReview(over = {}) {
  return {
    kind: "peer-review",
    id: "pr-2026-12-19-alice-bob",
    date: "2026-12-19",
    reviewer: "alice",
    reviewed: "bob",
    ref: "PR #1",
    scores: scores(8),
    evidence: "Diff gelezen en tests gedraaid: 12/12 pass.",
    sterkte: "Correcte, kleine fix.",
    verbeterpunt: "Voeg een regressietest toe.",
    ...over,
  };
}

function repoReview(over = {}) {
  return {
    kind: "repo-review",
    id: "rr-2026-12-19-alice",
    date: "2026-12-19",
    reviewer: "alice",
    scope: "Alle docs, tests en open PR's bekeken; npm test gedraaid.",
    diepte: "Volledige repo-inventaris + testrun; geen regel-voor-regel audit van alle code.",
    findings: [{ severity: "HIGH", where: "app/x.js:1", finding: "Een test faalt op main." }],
    nietGecontroleerd: ["echte Windows-runtime"],
    verdict: "main is rood; fix nodig voor groene builds.",
    ...over,
  };
}

const ledgerOf = (...entries) => ({ version: 1, entries });

test("parameters: zes gewichten die samen 100 zijn", () => {
  assert.equal(PARAMETERS.length, 6);
  assert.equal(PARAMETERS.reduce((a, p) => a + p.weight, 0), 100);
  assert.deepEqual(PARAMETERS.map(p => p.key), ["werk", "kwaliteit", "tests", "eerlijkheid", "samenwerking", "overdracht"]);
});

test("weightedTotal: gewogen gemiddelde, N/B telt niet mee, geen scores is null", () => {
  assert.equal(weightedTotal(scores(8)), 8);
  assert.equal(weightedTotal({ werk: 9 }), 9, "enige gescoorde parameter wordt genormaliseerd");
  assert.equal(weightedTotal({ werk: null, kwaliteit: null }), null);
  assert.equal(weightedTotal(null), null);
  // 10*20 + 6*25 + 8*15 + 8*15 + 8*15 = 710 over gewicht 90 (overdracht N/B) => 7.89
  assert.equal(weightedTotal({ werk: 10, kwaliteit: 6, tests: 8, eerlijkheid: 8, samenwerking: 8, overdracht: null }), 7.89);
  // 6*20 + 8*25 + 7*15 + 7*15 + 6*15 + 5*10 = 670 => 6.7
  assert.equal(weightedTotal({ werk: 6, kwaliteit: 8, tests: 7, eerlijkheid: 7, samenwerking: 6, overdracht: 5 }), 6.7);
});

test("bar: 10 cellen, afgerond op hele blokjes", () => {
  assert.equal(bar(6.7), "███████░░░");
  assert.equal(bar(0), "░░░░░░░░░░");
  assert.equal(bar(10), "██████████");
  assert.equal(bar(4.4), "████░░░░░░");
  assert.equal(bar(99), "██████████");
});

test("validateLedger: geldige peer-review, repo-review en reactie", () => {
  assert.deepEqual(validateLedger(ledgerOf(repoReview(), peerReview())), []);
  assert.deepEqual(validateLedger(ledgerOf(repoReview())), []);
  assert.deepEqual(validateLedger(ledgerOf(peerReview(), { kind: "reactie", id: "re-2026-12-19-bob", date: "2026-12-19", author: "bob", op: "pr-2026-12-19-alice-bob", text: "Eens; ik voeg de test toe." })), []);
  assert.deepEqual(validateLedger({ version: 1, entries: [] }), []);
});

test("validateLedger: zelfbeoordeling, foute scores en ontbrekend bewijs worden afgewezen", () => {
  const has = (entries, fragment) => {
    const errs = validateLedger(ledgerOf(...entries));
    assert.ok(errs.some(e => e.includes(fragment)), `verwacht fout met '${fragment}', kreeg: ${JSON.stringify(errs)}`);
  };
  has([peerReview({ reviewed: "alice" })], "zelfbeoordeling");
  has([peerReview({ id: "x" })], "id ongeldig");
  has([peerReview({ date: "19-12-2026" })], "date moet JJJJ-MM-DD");
  has([peerReview({ scores: { ...scores(8), werk: 11 } })], "moet 0-10 zijn");
  has([peerReview({ scores: { ...scores(8), werk: -1 } })], "moet 0-10 zijn");
  has([peerReview({ scores: { ...scores(8), onbekend: 5 } })], "onbekende scoreparameter");
  const missing = scores(8); delete missing.overdracht;
  has([peerReview({ scores: missing })], "score 'overdracht' ontbreekt");
  has([peerReview({ scores: { ...scores(null) } })], "minstens één score moet een getal zijn");
  has([peerReview({ evidence: "kort" })], "evidence ontbreekt");
  has([peerReview({ sterkte: "" })], "sterkte ontbreekt");
  has([peerReview({ verbeterpunt: " " })], "verbeterpunt ontbreekt");
  has([peerReview({ reviewer: "Alice!" })], "reviewer moet een agent-slug zijn");
  has([peerReview({ ref: "" })], "ref ontbreekt");
  has([peerReview({ confidence: "zeker" })], "confidence moet");
  has([peerReview(), peerReview()], "dubbele id");
  assert.deepEqual(validateLedger(ledgerOf(peerReview({ scores: { ...scores(8), overdracht: null } }))), [], "null (N/B) is een geldige score");
});

test("validateLedger: repo-review en reactie", () => {
  const has = (entries, fragment) => {
    const errs = validateLedger(ledgerOf(...entries));
    assert.ok(errs.some(e => e.includes(fragment)), `verwacht fout met '${fragment}', kreeg: ${JSON.stringify(errs)}`);
  };
  has([repoReview({ findings: undefined })], "findings moet een lijst zijn");
  has([repoReview({ findings: [{ severity: "URGENT", where: "x", finding: "iets ernstigs" }] })], "severity moet een van");
  has([repoReview({ findings: [{ severity: "HIGH", where: "", finding: "iets ernstigs" }] })], "where ontbreekt");
  has([repoReview({ scope: "" })], "scope ontbreekt");
  has([repoReview({ verdict: "ok" })], "verdict ontbreekt");
  has([repoReview({ nietGecontroleerd: "runtime" })], "nietGecontroleerd moet een lijst");
  has([{ kind: "reactie", id: "re-2026-12-19-bob", date: "2026-12-19", author: "bob", op: "bestaat-niet", text: "Tegenbewijs: zie commit." }], "verwijst niet naar een bestaande peer-review");
  has([peerReview(), { kind: "reactie", id: "re-2026-12-19-bob", date: "2026-12-19", author: "bob", op: "pr-2026-12-19-alice-bob", text: "x" }], "text ontbreekt");
});

test("buildPeerReview: unieke id's per reviewer/beoordeelde", () => {
  const base = { reviewer: "alice", reviewed: "bob", ref: "PR #1", scores: scores(8), evidence: "Diff en tests gecontroleerd; 12/12 pass.", sterkte: "Goede fix", verbeterpunt: "Meer tests", date: "2026-12-19" };
  const a = buildPeerReview(base);
  assert.equal(a.id, "pr-2026-12-19-alice-bob");
  const b = buildPeerReview({ ...base, existingIds: [a.id] });
  assert.equal(b.id, "pr-2026-12-19-alice-bob-2");
  assert.equal(validateLedger(ledgerOf(a, b)).length, 0);
});

test("aggregate: één review is voorlopig, geen teamgemiddelde", () => {
  const agg = aggregate([peerReview()]);
  assert.equal(agg.agents.length, 1);
  const bob = agg.agents[0];
  assert.equal(bob.name, "bob");
  assert.equal(bob.avg, 8);
  assert.equal(bob.n, 1);
  assert.equal(bob.provisional, true);
  assert.equal(bob.reviewers, 1);
  assert.equal(agg.teamAverage, null);
  assert.equal(agg.reviewCount, 1);
});

test("aggregate: teamgemiddelde vanaf twee beoordeelde AI's, gesorteerd op score", () => {
  const entries = [
    peerReview({ id: "pr-1", reviewed: "bob", scores: scores(6) }),
    { ...peerReview({ id: "pr-2", reviewed: "carol", scores: scores(9) }), reviewer: "dave" },
  ];
  const agg = aggregate(entries);
  assert.deepEqual(agg.agents.map(a => a.name), ["carol", "bob"]);
  assert.equal(agg.teamAverage, 7.5);
  assert.equal(agg.agents[0].provisional, true);
});

test(`aggregate: laatste ${MAX_REVIEWS} reviews tellen, per parameter gemiddeld`, () => {
  const entries = [];
  for (let i = 1; i <= 6; i++) {
    entries.push(peerReview({ id: `pr-${i}`, date: `2026-12-0${i}`, scores: scores(i) }));
  }
  const agg = aggregate(entries);
  const bob = agg.agents[0];
  assert.equal(bob.n, 5, "venster van 5");
  assert.equal(bob.avg, 4, "gemiddelde van scores 2..6");
  assert.equal(bob.provisional, false);
  assert.equal(bob.lastDate, "2026-12-06");
  assert.equal(bob.perParam.werk, 4);
});

test("aggregate: unique reviewers en N/B-parameter in het gemiddelde", () => {
  const entries = [
    peerReview({ id: "pr-a", reviewer: "alice", scores: { werk: 10, kwaliteit: 6, tests: 8, eerlijkheid: 8, samenwerking: 8, overdracht: null } }),
    peerReview({ id: "pr-b", reviewer: "carol", date: "2026-12-20", scores: scores(8) }),
  ];
  const agg = aggregate(entries);
  const bob = agg.agents[0];
  assert.equal(bob.reviewers, 2);
  assert.equal(bob.avg, 7.95, "gemiddelde van 7.89 en 8.00");
  assert.equal(bob.perParam.overdracht, 8, "alleen de review die overdracht scoorde telt");
});

test("formatScorecard: compact, visueel en eerlijk bij geen data", () => {
  const agile = aggregate([peerReview({ scores: { werk: 6, kwaliteit: 8, tests: 7, eerlijkheid: 7, samenwerking: 6, overdracht: 5 } })]);
  const text = formatScorecard(agile, { datum: "2026-12-19" });
  assert.match(text, /AI-rapport · 2026-12-19 · 1 peer-review/);
  assert.match(text, /voorlopig/);
  assert.match(text, /bob\s+███████░░░\s+6\.7\/10/);
  const empty = formatScorecard(aggregate([]), { datum: "2026-12-19" });
  assert.match(empty, /Nog geen peer-reviews — alle scores N\/B\./);
});

test("renderScorecard: volledige scorecard met cijfers, repo-reviews en peer-reviews", () => {
  const md = renderScorecard(ledgerOf(repoReview(), peerReview()), { datum: "2026-12-19" });
  assert.match(md, /# AI-rapport — gegenereerd uit de ledger/);
  assert.match(md, /\| bob \| 8\.0 \| 1 \| 1 \| voorlopig \(1 review\) \|/);
  assert.match(md, /Teamgemiddelde: \*\*N\/B\*\*/);
  assert.match(md, /### rr-2026-12-19-alice — alice/);
  assert.match(md, /\*\*HIGH\*\* `app\/x\.js:1`/);
  assert.match(md, /\| 2026-12-19 \| alice → bob \| PR #1 \| 8\.0 \|/);
});

test("CLI: verify, review, scorecard en render werken end-to-end in een tijdelijke map", () => {
  const dir = mkdtempSync(join(tmpdir(), "ai-report-"));
  const ledgerFile = join(dir, "ledger.json");
  const scorecardFile = join(dir, "SCORECARD.md");
  const env = { ...process.env, AI_REPORT_LEDGER: ledgerFile, AI_REPORT_SCORECARD: scorecardFile };
  const run = (...args) => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8" });
  try {
    assert.match(run("verify"), /OK: 0 records/);
    const args = [
      "review", "--reviewer", "alice", "--reviewed", "bob", "--ref", "PR #1", "--sha", "abc1234",
      "--werk", "8", "--kwaliteit", "9", "--tests", "8", "--eerlijkheid", "8", "--samenwerking", "7", "--overdracht", "6",
      "--evidence", "Diff gelezen; tests gedraaid: 12/12 pass.", "--sterkte", "Correcte fix", "--verbeterpunt", "Voeg regressietest toe",
      "--confidence", "middel", "--datum", "2026-12-19",
    ];
    const added = run(...args);
    assert.match(added, /Toegevoegd: pr-2026-12-19-alice-bob/);
    assert.match(added, /bob\s+████████░░\s+7\.9\/10/);
    assert.ok(existsSync(ledgerFile));
    assert.ok(existsSync(scorecardFile));
    const ledger = JSON.parse(readFileSync(ledgerFile, "utf8"));
    assert.equal(ledger.entries.length, 1);
    assert.equal(ledger.entries[0].scores.overdracht, 6);
    assert.equal(ledger.entries[0].confidence, "middel");
    assert.match(run("verify"), /OK: 1 records/);
    assert.match(run("scorecard", "--datum", "2026-12-19"), /AI-rapport · 2026-12-19/);
    run(...args);
    assert.equal(JSON.parse(readFileSync(ledgerFile, "utf8")).entries.length, 2);
    assert.equal(JSON.parse(readFileSync(ledgerFile, "utf8")).entries[1].id, "pr-2026-12-19-alice-bob-2");
    assert.throws(() => execFileSync(process.execPath, [SCRIPT, ...args.slice(0, 2), "--reviewer", "alice", "--reviewed", "alice", ...args.slice(4)], { env, encoding: "utf8", stdio: "pipe" }));
    assert.equal(JSON.parse(readFileSync(ledgerFile, "utf8")).entries.length, 2, "ongeldige review schrijft niets weg");
    assert.match(run("render"), /Geschreven:/);
    assert.equal(readFileSync(scorecardFile, "utf8"), renderScorecard(JSON.parse(readFileSync(ledgerFile, "utf8"))));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("de echte ledger is geldig en SCORECARD.md is exact in sync", () => {
  const ledger = loadLedger(SHIPPED_LEDGER);
  assert.deepEqual(validateLedger(ledger), []);
  assert.ok(ledger.entries.some(e => e.kind === "repo-review"), "minstens één repo-review");
  assert.ok(ledger.entries.some(e => e.kind === "peer-review"), "minstens één peer-review");
  const shipped = readFileSync(SHIPPED_SCORECARD, "utf8").replace(/\r\n/g, "\n");
  assert.equal(shipped, renderScorecard(ledger), "draai `node scripts/ai-report.mjs render` na elke ledgerwijziging");
});
