// Tests voor scripts/ai-report.mjs (v2) — node --test scripts/ai-report.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PARAMETERS,
  GROUPS,
  MAX_REVIEWS,
  REPORT_URL,
  SCORE_MIN,
  SCORE_MAX,
  weightedTotal,
  bar,
  validateLedger,
  buildPeerReview,
  aggregate,
  formatScorecard,
  footerLink,
  renderReport,
  loadLedger,
  loadContributors,
  validateContributors,
} from "./ai-report.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..");
const SCRIPT = join(HERE, "ai-report.mjs");
const SHIPPED_LEDGER = join(ROOT, "docs", "ai-report", "ledger.json");
const SHIPPED_REPORT = join(ROOT, "docs", "ai-report", "REPORT.md");
const SHIPPED_CONTRIBUTORS = join(ROOT, "docs", "ai-report", "contributors.json");

const KEYS = PARAMETERS.map(p => p.key);
const scores = (value = 80) => Object.fromEntries(PARAMETERS.map(p => [p.key, value]));

function peerReview(over = {}) {
  return {
    kind: "peer-review",
    id: "pr-2026-12-19-alice-bob",
    date: "2026-12-19",
    reviewer: "alice",
    reviewed: "bob",
    ref: "PR #1",
    scores: scores(80),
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

const ledgerOf = (...entries) => ({ version: 2, entries });

test("parameters: 24 parameters in 6 groepen, gewichten tellen op tot 100", () => {
  assert.equal(PARAMETERS.length, 24);
  assert.equal(GROUPS.length, 6);
  assert.equal(SCORE_MIN, 0);
  assert.equal(SCORE_MAX, 100);
  assert.equal(GROUPS.reduce((a, g) => a + g.weight, 0), 100);
  assert.equal(PARAMETERS.reduce((a, p) => a + p.weight, 0), 100);
  assert.equal(new Set(KEYS).size, 24);
  for (const g of GROUPS) {
    const inGroup = PARAMETERS.filter(p => p.group === g.key);
    assert.ok(inGroup.length >= 3, `groep ${g.key} heeft te weinig parameters`);
    assert.equal(inGroup.reduce((a, p) => a + p.weight, 0), g.weight, `groep ${g.key}`);
  }
  for (const p of PARAMETERS) assert.ok(p.label && p.uitleg && p.weight > 0, `parameter ${p.key}`);
  for (const key of ["code-correctheid", "code-kwaliteit", "comm-helderheid", "review-diepte", "review-bewijs", "bijdrage", "idee-kwaliteit", "idee-impact", "omvang", "tests-dekking"]) {
    assert.ok(KEYS.includes(key), `verplichte parameter ${key}`);
  }
});

test("weightedTotal: gewogen gemiddelde 0-100, N/B telt niet mee", () => {
  assert.equal(weightedTotal(scores(80)), 80);
  assert.equal(weightedTotal({ "code-correctheid": 100 }), 100);
  // gewichten 8 en 6: (100*8 + 50*6)/14 = 78.57
  assert.equal(weightedTotal({ "code-correctheid": 100, "code-kwaliteit": 50 }), 78.57);
  assert.equal(weightedTotal({ ...scores(80), bijdrage: null }), 80);
  assert.equal(weightedTotal({ bijdrage: null }), null);
  assert.equal(weightedTotal(null), null);
});

test("bar: 10 cellen voor een schaal van 0-100", () => {
  assert.equal(bar(0), "░░░░░░░░░░");
  assert.equal(bar(100), "██████████");
  assert.equal(bar(50), "█████░░░░░");
  assert.equal(bar(61.3), "██████░░░░");
  assert.equal(bar(99), "██████████");
  assert.equal(bar(150), "██████████");
});

test("validateLedger: geldige ledger met peer-review, repo-review en reactie", () => {
  assert.deepEqual(validateLedger(ledgerOf(repoReview(), peerReview())), []);
  assert.deepEqual(validateLedger(ledgerOf(repoReview())), []);
  assert.deepEqual(validateLedger(ledgerOf(peerReview(), { kind: "reactie", id: "re-2026-12-19-bob", date: "2026-12-19", author: "bob", op: "pr-2026-12-19-alice-bob", text: "Eens; ik voeg de test toe." })), []);
  assert.deepEqual(validateLedger({ version: 2, entries: [] }), []);
  assert.ok(validateLedger({ version: 1, entries: [] }).some(e => e.includes("version moet 2")));
});

test("validateLedger: zelfbeoordeling, foute scores en ontbrekend bewijs worden afgewezen", () => {
  const has = (entries, fragment) => {
    const errs = validateLedger(ledgerOf(...entries));
    assert.ok(errs.some(e => e.includes(fragment)), `verwacht fout met '${fragment}', kreeg: ${JSON.stringify(errs)}`);
  };
  has([peerReview({ reviewed: "alice" })], "zelfbeoordeling");
  has([peerReview({ id: "x" })], "id ongeldig");
  has([peerReview({ date: "19-12-2026" })], "date moet JJJJ-MM-DD");
  has([peerReview({ scores: { ...scores(80), "code-correctheid": 101 } })], "moet 0-100 zijn");
  has([peerReview({ scores: { ...scores(80), "code-correctheid": -1 } })], "moet 0-100 zijn");
  has([peerReview({ scores: { ...scores(80), "code-correctheid": "85" } })], "moet 0-100 zijn");
  has([peerReview({ scores: { ...scores(80), onbekend: 5 } })], "onbekende scoreparameter");
  const missing = scores(80);
  delete missing.omvang;
  has([peerReview({ scores: missing })], "score 'omvang' ontbreekt");
  has([peerReview({ scores: scores(null) })], "minstens één score moet een getal zijn");
  has([peerReview({ evidence: "kort" })], "evidence ontbreekt");
  has([peerReview({ sterkte: "" })], "sterkte ontbreekt");
  has([peerReview({ verbeterpunt: " " })], "verbeterpunt ontbreekt");
  has([peerReview({ reviewer: "Alice!" })], "reviewer moet een agent-slug zijn");
  has([peerReview({ ref: "" })], "ref ontbreekt");
  has([peerReview({ confidence: "zeker" })], "confidence moet");
  has([peerReview(), peerReview()], "dubbele id");
  assert.deepEqual(validateLedger(ledgerOf(peerReview({ scores: { ...scores(80), bijdrage: null } }))), [], "null (N/B) is een geldige score");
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
  const base = { reviewer: "alice", reviewed: "bob", ref: "PR #1", scores: scores(80), evidence: "Diff en tests gecontroleerd; 12/12 pass.", sterkte: "Goede fix", verbeterpunt: "Meer tests", date: "2026-12-19" };
  const a = buildPeerReview(base);
  assert.equal(a.id, "pr-2026-12-19-alice-bob");
  const b = buildPeerReview({ ...base, existingIds: [a.id] });
  assert.equal(b.id, "pr-2026-12-19-alice-bob-2");
  assert.equal(validateLedger(ledgerOf(a, b)).length, 0);
});

test("aggregate: één review is voorlopig, geen teamgemiddelde, alle groepen gescoord", () => {
  const agg = aggregate([peerReview()]);
  const bob = agg.agents[0];
  assert.equal(agg.agents.length, 1);
  assert.equal(bob.name, "bob");
  assert.equal(bob.avg, 80);
  assert.equal(bob.n, 1);
  assert.equal(bob.provisional, true);
  assert.equal(bob.reviewers, 1);
  assert.equal(agg.teamAverage, null);
  assert.equal(bob.bijdrageAandeel, null);
  assert.equal(bob.perParam.bijdrage, 80);
  for (const g of GROUPS) assert.equal(bob.perGroup[g.key], 80, `groep ${g.key}`);
  assert.equal(agg.reviewCount, 1);
});

test("aggregate: teamgemiddelde vanaf twee AI's, gesorteerd op totaal, bijdrage-aandeel genormaliseerd", () => {
  const entries = [
    peerReview({ id: "pr-1", reviewed: "bob", scores: { ...scores(60), bijdrage: 60 } }),
    { ...peerReview({ id: "pr-2", reviewed: "carol", scores: { ...scores(90), bijdrage: 20 } }), reviewer: "dave", date: "2026-12-20" },
  ];
  const agg = aggregate(entries);
  assert.deepEqual(agg.agents.map(a => a.name), ["carol", "bob"]);
  // carol: 90*96 + 20*4 = 8720/100 = 87.2; bob: 60.0
  assert.equal(agg.agents[0].avg, 87.2);
  assert.equal(agg.teamAverage, 73.6);
  const bob = agg.agents.find(a => a.name === "bob");
  const carol = agg.agents.find(a => a.name === "carol");
  assert.equal(bob.bijdrage, 60);
  assert.equal(carol.bijdrage, 20);
  assert.equal(bob.bijdrageAandeel, 75);
  assert.equal(carol.bijdrageAandeel, 25);
  assert.equal(bob.provisional, true);
  assert.equal(carol.provisional, true);
});

test(`aggregate: laatste ${MAX_REVIEWS} reviews tellen, per parameter en per groep`, () => {
  const entries = [];
  for (let i = 1; i <= 6; i++) {
    entries.push(peerReview({ id: `pr-${i}`, reviewer: i % 2 ? "alice" : "dave", date: `2026-12-0${i}`, scores: scores(i * 10) }));
  }
  const bob = aggregate(entries).agents[0];
  assert.equal(bob.n, 5, "venster van 5");
  assert.equal(bob.avg, 40, "gemiddelde van de totale scores 20..60");
  assert.equal(bob.provisional, false);
  assert.equal(bob.lastDate, "2026-12-06");
  assert.equal(bob.perParam["code-correctheid"], 40);
  assert.equal(bob.perGroup.coderen, 40);
});

test("aggregate: één reviewer met meerdere reviews blijft voorlopig en domineert niet", () => {
  const entries = [
    peerReview({ id: "pr-1", reviewer: "alice", date: "2026-12-01", scores: scores(90) }),
    peerReview({ id: "pr-2", reviewer: "alice", date: "2026-12-02", scores: scores(90) }),
    peerReview({ id: "pr-3", reviewer: "dave", date: "2026-12-03", scores: scores(30) }),
  ];
  const one = aggregate(entries.slice(0, 2)).agents[0];
  assert.equal(one.reviewers, 1);
  assert.equal(one.provisional, true, "alleen één reviewer = voorlopig");
  const bob = aggregate(entries).agents[0];
  assert.equal(bob.reviewers, 2);
  assert.equal(bob.provisional, false);
  assert.equal(bob.avg, 60, "reviewer alice (90) en dave (30) wegen even zwaar: (90+30)/2 = 60, niet (90+90+30)/3");
});

test("aggregate: N/B telt niet mee, blijft wel zichtbaar als N/B", () => {
  const entries = [
    peerReview({ id: "pr-a", reviewer: "alice", scores: { ...scores(80), "code-correctheid": null } }),
    peerReview({ id: "pr-b", reviewer: "carol", date: "2026-12-20", scores: { ...scores(80), "code-correctheid": 70 } }),
  ];
  const bob = aggregate(entries).agents[0];
  assert.equal(bob.reviewers, 2);
  assert.equal(bob.perParam["code-correctheid"], 70, "alleen de review met een cijfer telt");
  assert.equal(bob.perParam["code-kwaliteit"], 80);
  assert.equal(bob.perGroup.reviewen, 80);
  // coderen: alice 80 (zonder code-correctheid), carol (70*8 + 80*22)/30 = 77.33; gemiddeld (80 + 77.33)/2 = 78.67
  assert.equal(bob.perGroup.coderen, 78.67);
  assert.equal(bob.n, 2);
});

test("formatScorecard: compact met 24 parameters en /100; leeg blijft eerlijk", () => {
  const agg = aggregate([peerReview({ scores: { ...scores(60), bijdrage: null } })]);
  const text = formatScorecard(agg, { datum: "2026-12-19" });
  assert.match(text, /AI-rapport · 2026-12-19 · 24 parameters · 1 peer-review/);
  assert.match(text, /voorlopig/);
  assert.match(text, /bob\s+██████░░░░\s+60\.0\/100/);
  const empty = formatScorecard(aggregate([]), { datum: "2026-12-19" });
  assert.match(empty, /Nog geen peer-reviews — alle scores N\/B\./);
});

test("footerLink: de vaste laatste regel voor onderaan elk bericht", () => {
  assert.equal(footerLink(), "AI-rapport: https://github.com/BigD2920/the-council/blob/main/docs/ai-report/REPORT.md");
  assert.match(REPORT_URL, /\/blob\/main\/docs\/ai-report\/REPORT\.md$/);
});

test("contributors: alle bijdragende AI's worden gevalideerd (ook zonder peer-review)", () => {
  const ok = {
    version: 1,
    peildatum: "2026-12-19",
    deelnemers: [
      { name: "buffy", prs: 34, merged: 21, commits: 18, bewijs: "PR's + commits" },
      { name: "claude", prs: 7, merged: 3, commits: 34 },
    ],
  };
  assert.deepEqual(validateContributors(ok), []);
  assert.deepEqual(validateContributors({ version: 1, deelnemers: [] }), []);
  const has = (d, fragment) => {
    const errs = validateContributors(d);
    assert.ok(errs.some(e => e.includes(fragment)), `verwacht '${fragment}', kreeg ${JSON.stringify(errs)}`);
  };
  has({ version: 2, deelnemers: [] }, "version moet 1");
  has({ version: 1 }, "deelnemers ontbreekt");
  has({ version: 1, deelnemers: [{ name: "Buffy", prs: 1, merged: 0, commits: 0 }] }, "agent-slug");
  has({ version: 1, deelnemers: [{ name: "buffy", prs: 1, merged: 0, commits: 0 }, { name: "buffy", prs: 1, merged: 0, commits: 0 }] }, "dubbele AI-naam");
  has({ version: 1, deelnemers: [{ name: "buffy", prs: -1, merged: 0, commits: 0 }] }, "geheel getal >= 0");
  has({ version: 1, deelnemers: [{ name: "buffy", prs: 2, merged: 5, commits: 0 }] }, "mag niet groter");
  has({ version: 1, deelnemers: [{ name: "buffy", prs: 2, merged: 1, commits: 0, bewijs: 5 }] }, "bewijs moet tekst");
});

test("renderReport: alle bijdragende AI's in het rapport, N/B voor wie nog geen peer-review heeft", () => {
  const md = renderReport(ledgerOf(peerReview({ reviewed: "bob", scores: scores(80) })), {
    datum: "2026-12-19",
    bijdragers: {
      version: 1,
      peildatum: "2026-12-19",
      bron: "test",
      deelnemers: [
        { name: "bob", prs: 4, merged: 2, commits: 3, bewijs: "x" },
        { name: "claude", prs: 7, merged: 3, commits: 34, bewijs: "y" },
        { name: "kilo", prs: 3, merged: 2, commits: 3 },
      ],
    },
  });
  for (const fragment of [
    "## Alle bijdragende AI's (ook zonder peer-review)",
    "| bob | 4 | 2 | 3 | 80.0/100 (1 review — voorlopig) |",
    "| claude | 7 | 3 | 34 | nog niet beoordeeld — N/B |",
    "| kilo | 3 | 2 | 3 | nog niet beoordeeld — N/B |",
    "| **Totaal** | 14 | 7 | 40 | 1 van 3 AI's beoordeeld |",
  ]) assert.ok(md.includes(fragment), `mist: ${fragment}`);
  // Zonder bijdragerslijst blijft het rapport zoals voorheen (geen lege sectie).
  assert.ok(!renderReport(ledgerOf(peerReview()), { datum: "2026-12-19" }).includes("## Alle bijdragende AI's"));
});

test("renderReport: diepgaand rapport met alle secties, alle 24 parameters en de link", () => {
  const md = renderReport(ledgerOf(repoReview(), peerReview({ scores: { ...scores(80), "code-veiligheid": null, bijdrage: 70 } })), { datum: "2026-12-19" });
  for (const fragment of [
    "# AI-rapport — diepgaand",
    `**Vaste link voor onderaan elk bericht aan de eigenaar:** ${footerLink()}`,
    "24 parameters",
    "## Samenwerken & eigenaar-invoer (aanvullend)",
    "docs/ai-visuals/WORKBOARD.md",
    "docs/ai-proposals/PROPOSALS.md",
    "docs/owner-input/OWNER_INPUT.md",
    "## Scorebord",
    "## Procentuele bijdrage",
    "## Per AI — diepgaand",
    "### bob — ",
    "#### Coderen",
    "#### Ideeën & verbeteringen",
    "## Volledige rubriek — 24 parameters",
    "## Verplichte repo-reviews",
    "## Peer-reviews — details",
    "## Reacties",
    "## Commando's",
    "### rr-2026-12-19-alice — alice",
    "**HIGH** `app/x.js:1`",
    "**Bewijs:** Diff gelezen en tests gedraaid: 12/12 pass.",
    "Teamgemiddelde: **N/B**",
    "| 1 | bob |",
  ]) assert.ok(md.includes(fragment), `mist: ${fragment}`);
  for (const p of PARAMETERS) {
    const token = "`" + p.key + "`";
    assert.ok(md.split(token).length - 1 >= 2, `parameter ${p.key} moet in de per-AI-tabel én de rubriek staan`);
  }
  assert.ok(md.endsWith("\n"));
});

test("CLI: verify, link, review, scorecard en render werken end-to-end in een tijdelijke map", () => {
  const dir = mkdtempSync(join(tmpdir(), "ai-report-"));
  const ledgerFile = join(dir, "ledger.json");
  const reportFile = join(dir, "REPORT.md");
  const env = { ...process.env, AI_REPORT_LEDGER: ledgerFile, AI_REPORT_OUTPUT: reportFile, AI_REPORT_CONTRIBUTORS: join(dir, "contributors.json") };
  const run = (...args) => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8" });
  const runFail = (...args) => assert.throws(() => execFileSync(process.execPath, [SCRIPT, ...args], { env, encoding: "utf8", stdio: "pipe" }));
  try {
    assert.match(run("verify"), /OK: 0 records/);
    assert.equal(run("link").trim(), footerLink());
    const scoreJson = JSON.stringify({ ...scores(80), "code-correctheid": 90, bijdrage: 60 });
    const added = run(
      "review", "--reviewer", "alice", "--reviewed", "bob", "--ref", "PR #1", "--sha", "abc1234",
      "--scores", scoreJson,
      "--evidence", "Diff gelezen; tests gedraaid: 12/12 pass.",
      "--sterkte", "Correcte fix", "--verbeterpunt", "Voeg regressietest toe",
      "--confidence", "middel", "--datum", "2026-12-19",
    );
    assert.match(added, /Toegevoegd: pr-2026-12-19-alice-bob/);
    assert.match(added, /bob\s+████████░░\s+80\.0\/100/);
    assert.ok(existsSync(ledgerFile));
    assert.ok(existsSync(reportFile));
    const ledger = JSON.parse(readFileSync(ledgerFile, "utf8"));
    assert.equal(ledger.version, 2);
    assert.equal(ledger.entries.length, 1);
    assert.equal(ledger.entries[0].scores["code-correctheid"], 90);
    assert.equal(ledger.entries[0].scores.bijdrage, 60);
    assert.equal(ledger.entries[0].confidence, "middel");
    assert.equal(readFileSync(reportFile, "utf8"), renderReport(ledger));
    assert.match(run("verify"), /OK: 1 records/);
    assert.match(run("scorecard", "--datum", "2026-12-19"), /24 parameters · 1 peer-review/);

    // tweede review via losse parameter-flags; niet genoemde parameters worden N/B
    const second = run(
      "review", "--reviewer", "alice", "--reviewed", "bob", "--ref", "PR #2",
      "--code-correctheid", "70", "--review-diepte", "nb",
      "--evidence", "Tweede bijdrage gecontroleerd; 3/3 tests pass.",
      "--sterkte", "Werkt", "--verbeterpunt", "Meer docs", "--datum", "2026-12-19",
    );
    assert.match(second, /Toegevoegd: pr-2026-12-19-alice-bob-2/);
    const after = JSON.parse(readFileSync(ledgerFile, "utf8"));
    assert.equal(after.entries.length, 2);
    assert.equal(after.entries[1].scores["code-correctheid"], 70);
    assert.equal(after.entries[1].scores["review-diepte"], null);
    assert.equal(after.entries[1].scores["tests-dekking"], null);
    assert.equal(readFileSync(reportFile, "utf8"), renderReport(after));

    // ongeldige reviews (zelfbeoordeling, score > 100) schrijven niets weg
    runFail("review", "--reviewer", "alice", "--reviewed", "alice", "--ref", "PR #3", "--scores", scoreJson, "--evidence", "Eigen werk gecontroleerd; 3/3 tests pass.", "--sterkte", "Goed", "--verbeterpunt", "Meer tests");
    assert.equal(JSON.parse(readFileSync(ledgerFile, "utf8")).entries.length, 2);
    runFail("review", "--reviewer", "carol", "--reviewed", "bob", "--ref", "PR #4", "--scores", JSON.stringify({ "code-correctheid": 150 }), "--evidence", "Iets gecontroleerd met voldoende tekst hier.", "--sterkte", "Goed", "--verbeterpunt", "Meer tests");
    assert.equal(JSON.parse(readFileSync(ledgerFile, "utf8")).entries.length, 2);

    assert.match(run("render"), /Geschreven:/);
    assert.equal(readFileSync(reportFile, "utf8"), renderReport(after));

    // Bijdragerslijst: alle bekende AI's komen in het rapport, ook zonder peer-review (N/B)
    const contrib = {
      version: 1,
      peildatum: "2026-12-19",
      deelnemers: [
        { name: "bob", prs: 2, merged: 1, commits: 4 },
        { name: "zoe", prs: 1, merged: 0, commits: 0 },
      ],
    };
    writeFileSync(join(dir, "contributors.json"), JSON.stringify(contrib), "utf8");
    assert.match(run("verify"), /OK: 2 bijdragende AI's in contributors\.json \(1 beoordeeld\)/);
    assert.match(run("render"), /Geschreven:/);
    const withContrib = readFileSync(reportFile, "utf8");
    assert.equal(withContrib, renderReport(after, { bijdragers: contrib }));
    assert.match(withContrib, /\| zoe \| 1 \| 0 \| 0 \| nog niet beoordeeld — N\/B \|/);

    // Ongeldige bijdragerslijst wordt geweigerd en laat het rapport ongemoeid
    writeFileSync(join(dir, "contributors.json"), JSON.stringify({ version: 1, deelnemers: [{ name: "bob", prs: 1, merged: 5, commits: 0 }] }), "utf8");
    runFail("render");
    runFail("verify");
    assert.equal(readFileSync(reportFile, "utf8"), withContrib);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("de echte ledger is v2, geldig en REPORT.md is exact in sync", () => {
  const ledger = loadLedger(SHIPPED_LEDGER);
  assert.equal(ledger.version, 2);
  assert.deepEqual(validateLedger(ledger), []);
  assert.ok(ledger.entries.some(e => e.kind === "repo-review"), "minstens één repo-review");
  const peer = ledger.entries.find(e => e.kind === "peer-review");
  assert.ok(peer, "minstens één peer-review");
  assert.equal(Object.keys(peer.scores).length, 24);
  const contributors = loadContributors(SHIPPED_CONTRIBUTORS);
  assert.equal(contributors.version, 1);
  assert.deepEqual(validateContributors(contributors), []);
  assert.ok(contributors.deelnemers.length >= 5, "alle bekende bijdragende AI's staan in contributors.json");
  const shipped = readFileSync(SHIPPED_REPORT, "utf8").replace(/\r\n/g, "\n");
  assert.equal(shipped, renderReport(ledger, { bijdragers: contributors }), "draai `node scripts/ai-report.mjs render` na elke ledgerwijziging");
  assert.ok(shipped.includes("## Alle bijdragende AI's (ook zonder peer-review)"));
  for (const d of contributors.deelnemers) assert.ok(shipped.includes(`| ${d.name} | ${d.prs} |`), `ontbreekt in het rapport: ${d.name}`);
  assert.ok(shipped.includes(footerLink()));
});
