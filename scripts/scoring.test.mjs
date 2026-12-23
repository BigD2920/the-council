import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { agentFromBranch, compactPRs, factsPerAgent, calibratedPeer, combineLayers, fairScores, denktankSummary, activityStatus, DENKTANK_DAGCAP, STALE_OPEN_DAYS } from "./scoring.mjs";
import { scoringScript, embedScoring, embeddedScoring } from "./sitrep.mjs";
import { addIdea, addCritique, addSupport, markProcessed, setStatus, verify } from "./denktank.mjs";
import { factsFile, withSizes } from "./github-facts.mjs";

const day = Date.parse("2026-12-20T12:00:00Z");
const pr = (number, ref, { merged = false, open = false, created = "2026-12-19T10:00:00Z", login = "BigD2920", up = 0, down = 0, additions = null, deletions = null } = {}) =>
  ({ number, ref, login, state: open ? "open" : "closed", merged, createdAt: created, mergedAt: merged ? "2026-12-19T12:00:00Z" : null, up, down, additions, deletions });

test("AI uit branch of bot; onbekende onderwerpen tellen niet", () => {
  const known = new Set(["cline", "claude", "buffy"]);
  assert.equal(agentFromBranch("ai/buffy/fix-x", "", known), "buffy");
  assert.equal(agentFromBranch("ai/actie/x", "", known), null);
  assert.equal(agentFromBranch("ai/personal-memory/x", "cline-cloud[bot]", known), "cline");
  assert.equal(agentFromBranch("x", "github-actions[bot]", known), null);
  assert.equal(agentFromBranch("claude/project-thread-1"), "claude");
  assert.equal(agentFromBranch("council/docs/x"), "council-runtime");
  assert.equal(agentFromBranch("fix/updater"), null);
});

test("compactPRs koppelt 👍/👎 uit issues aan de PR", () => {
  const list = compactPRs([{ number: 5, head: { ref: "ai/a/x" }, user: { login: "o" }, state: "closed", merged_at: "2026-12-19T00:00:00Z", created_at: "2026-12-18T00:00:00Z" }],
    [{ number: 5, pull_request: {}, reactions: { "+1": 2, "-1": 1 } }]);
  assert.deepEqual([list[0].up, list[0].down, list[0].merged], [2, 1, true]);
});

test("feiten: mergegraad, teruggedraaid, diffgrootte, minimum 3 afgeronde PR's, rust kost niets", () => {
  const prs = [
    pr(1, "ai/a/x", { merged: true, additions: 900, deletions: 100 }), // 1000 regels → gewicht 1
    pr(2, "ai/a/y", { merged: true, additions: 90, deletions: 10 }),   // 100 regels → log10(101)/3
    pr(3, "ai/a/z"),                                                   // gesloten zonder merge
    pr(4, "revert-1-ai/a/x", { merged: true }),
    pr(5, "ai/b/x", { merged: true }),
    pr(6, "ai/b/y", { open: true }),
  ];
  const f = factsPerAgent(prs, day);
  const a = f.find(x => x.name === "a");
  assert.equal(a.reverted, 1);
  assert.equal(a.mergeRate, 66.7);
  const substance = Math.min(1, (1 + Math.log10(101) / 3) / 8);
  assert.equal(a.substance, Math.round(substance * 1000) / 10);
  assert.equal(a.diffLines, 1100);
  assert.equal(a.factScore, Math.round(1000 * (0.5 * (2 / 3) + 0.15 * 0.5 + 0.35 * substance)) / 10);
  assert.equal(f.find(x => x.name === "b").factScore, null, "te weinig afgeronde PR's = N/B, niet 0");
  assert.equal(activityStatus("2026-12-01T00:00:00Z", day), "stil");
  assert.equal(activityStatus("2026-12-19T00:00:00Z", day), "actief");
});

test("open PR's ouder dan 7 dagen en gesloten PR's drukken de mergegraad; verse open PR's niet", () => {
  const oud = new Date(day - (STALE_OPEN_DAYS + 1) * 86400000).toISOString();
  const vers = new Date(day - 2 * 86400000).toISOString();
  const prs = [
    pr(1, "ai/a/x", { merged: true, additions: 50, deletions: 50 }),
    pr(2, "ai/a/y", { merged: true, additions: 50, deletions: 50 }),
    pr(3, "ai/a/z", { merged: true, additions: 50, deletions: 50 }),
    pr(4, "ai/a/oud", { open: true, created: oud }),
    pr(5, "ai/a/vers", { open: true, created: vers }),
    pr(6, "ai/b/x", { merged: true, additions: 50, deletions: 50 }),
    pr(7, "ai/b/y", { merged: true, additions: 50, deletions: 50 }),
    pr(8, "ai/b/z", { merged: true, additions: 50, deletions: 50 }),
    pr(9, "ai/b/vers", { open: true, created: vers }),
  ];
  const f = factsPerAgent(prs, day);
  const a = f.find(x => x.name === "a"), b = f.find(x => x.name === "b");
  assert.equal(a.open, 2);
  assert.equal(a.staleOpen, 1, "alleen de open PR ouder dan 7 dagen telt als verouderd");
  assert.equal(a.mergeRate, 75, "3 van de 4 (3 gemerged + 1 verouderd open)");
  assert.equal(b.staleOpen, 0);
  assert.equal(b.mergeRate, 100);
  assert.ok(a.factScore < b.factScore, "een verlaten open PR kost punten");
});

test("diffgrootte weegt mee: drie kleine docs-PR's halen niet meer bijna het maximum", () => {
  const klein = factsPerAgent([1, 2, 3].map(n => pr(n, "ai/doc/x" + n, { merged: true, additions: 3, deletions: 2 })), day).find(x => x.name === "doc");
  const groot = factsPerAgent([1, 2, 3].map(n => pr(n, "ai/big/x" + n, { merged: true, additions: 600, deletions: 400 })), day).find(x => x.name === "big");
  assert.equal(klein.merged, 3);
  assert.equal(klein.substance, 9.7, "3 × log10(6)/3 gedeeld door 8 = 9,7%");
  assert.ok(klein.factScore < 70, `kleine docs-PR's scoren ${klein.factScore}, geen 89,5 meer`);
  assert.equal(groot.substance, 37.5);
  assert.ok(groot.factScore > klein.factScore + 9, "grotere wijzigingen wegen zwaarder");
  // Zonder diffgegevens valt de score terug op 60 regels per PR (zelfde gewicht als 60 regels).
  const onbekend = factsPerAgent([1, 2, 3].map(n => pr(n, "ai/old/x" + n, { merged: true })), day).find(x => x.name === "old");
  const zes = factsPerAgent([1, 2, 3].map(n => pr(n, "ai/zes/x" + n, { merged: true, additions: 60, deletions: 0 })), day).find(x => x.name === "zes");
  assert.equal(onbekend.factScore, zes.factScore);
  // compactPRs en factsFile geven de diffgrootte door; withSizes vult die per gemergede PR aan.
  const pulls = [{ number: 7, head: { ref: "ai/a/x" }, user: { login: "o" }, state: "closed", merged_at: "2026-12-19T00:00:00Z", created_at: "2026-12-18T00:00:00Z", additions: 40, deletions: 2, changed_files: 1 },
    { number: 8, head: { ref: "ai/a/y" }, user: { login: "o" }, state: "closed", merged_at: "2026-12-19T00:00:00Z", created_at: "2026-12-18T00:00:00Z" }];
  const compact = factsFile(pulls, [], "test", "2026-12-20T00:00:00Z").prs;
  assert.deepEqual([compact[1].additions, compact[1].deletions, compact[1].changedFiles], [40, 2, 1]);
  assert.deepEqual([compact[0].additions, compact[0].deletions], [null, null]);
  return withSizes(pulls, async url => ({ ok: true, json: async () => ({ additions: 12, deletions: 8, changed_files: 3 }) }), "").then(() => {
    assert.deepEqual([pulls[1].additions, pulls[1].deletions, pulls[1].changed_files], [12, 8, 3]);
    assert.equal(pulls[0].additions, 40, "bestaande diffgrootte wordt niet opnieuw opgehaald");
  });
});

test("peerreview: te lief, eenvormig, eenzijdig of een uitschieter telt minder; zelfreview telt niet", () => {
  const reviews = [
    { reviewer: "lief", reviewed: "x", total: 95 }, { reviewer: "lief", reviewed: "y", total: 90 },
    { reviewer: "streng", reviewed: "x", total: 55 }, { reviewer: "streng", reviewed: "y", total: 85 },
    { reviewer: "x", reviewed: "x", total: 100 },
  ];
  const p = calibratedPeer(reviews);
  assert.equal(p.reviewers.find(r => r.name === "lief").weight, 0.5);
  assert.equal(p.reviewers.find(r => r.name === "streng").weight, 1);
  assert.equal(p.agents.x.peerScore, Math.round(10 * (95 * 0.5 + 55) / 1.5) / 10);
  assert.equal(p.agents.x.reviews, 2);
  const same = calibratedPeer([70, 71, 72].map((t, i) => ({ reviewer: "r", reviewed: "a" + i, total: t })));
  assert.equal(same.reviewers[0].weight, 0.6);

  // Kruiscontrole: wie minstens 2 reviews geeft maar steeds aan dezelfde AI, telt 60%.
  const eenzijdig = calibratedPeer([{ reviewer: "fan", reviewed: "x", total: 70 }, { reviewer: "fan", reviewed: "x", total: 80 }]);
  const fan = eenzijdig.reviewers.find(r => r.name === "fan");
  assert.equal(fan.weight, 0.6);
  assert.equal(fan.targets, 1);
  assert.ok(fan.notes.some(n => /kruiscontrole/.test(n)));
  assert.equal(eenzijdig.agents.x.peerScore, 75);
  assert.equal(calibratedPeer([{ reviewer: "nieuw", reviewed: "x", total: 70 }]).reviewers[0].weight, 1, "één review is nog geen patroon");

  // Uitschieter: een review meer dan 15 boven iemands eigen gemiddelde telt half (vanaf 3 reviews).
  const gul = calibratedPeer([
    { reviewer: "gul", reviewed: "a", total: 50 }, { reviewer: "gul", reviewed: "b", total: 50 }, { reviewer: "gul", reviewed: "c", total: 95 },
    { reviewer: "streng", reviewed: "c", total: 60 },
  ]);
  const g = gul.reviewers.find(r => r.name === "gul");
  assert.equal(g.weight, 1, "basisgewicht van gul blijft 1; alleen de uitschieter telt half");
  assert.equal(g.outliers, 1);
  assert.ok(g.notes.some(n => /uitschieter/.test(n)));
  assert.equal(gul.agents.c.peerScore, Math.round(10 * (95 * 0.5 + 60) / 1.5) / 10, "zonder correctie was dit 77,5");
  assert.equal(gul.agents.a.peerScore, 50, "gewone reviews van gul tellen vol");
});

test("lagen combineren en herwegen bij ontbrekende laag", () => {
  assert.deepEqual(combineLayers({ feiten: 80, peer: 60, eigenaar: 100 }), { score: 78, complete: true, used: ["feiten", "peer", "eigenaar"] });
  assert.equal(combineLayers({ feiten: 80, peer: 60 }).score, 72.5);
  assert.equal(combineLayers({ eigenaar: 100 }).score, null, "alleen een duim is geen score");
  const rows = fairScores({ prs: [pr(1, "ai/a/x", { merged: true, up: 1 }), pr(2, "ai/a/y", { merged: true }), pr(3, "ai/a/z", { merged: true })], reviews: [{ reviewer: "b", reviewed: "a", total: 70 }], now: day }).rows;
  assert.equal(rows[0].name, "a");
  assert.equal(rows[0].complete, true);
});

test("denktank: geen zelfkritiek/zelfsteun, top 3 alleen met kritiek, punten voor verwerkte kritiek", () => {
  const data = { ideas: [] };
  const a = addIdea(data, { door: "buffy", titel: "Idee A", probleem: "p", voorstel: "v" }, "2026-12-20");
  assert.throws(() => addCritique(data, { door: "buffy", idee: a.id, tekst: "x".repeat(30) }, "2026-12-20"), /eigen idee/);
  assert.throws(() => addCritique(data, { door: "claude", idee: a.id, tekst: "kort" }), /concreet/);
  assert.throws(() => setStatus(data, { idee: a.id, naar: "voorstel" }), /kritiek/);
  addCritique(data, { door: "claude", idee: a.id, tekst: "De zwakste plek is dat dit niet getest wordt." }, "2026-12-20");
  assert.throws(() => addSupport(data, { door: "buffy", idee: a.id }), /eigen/);
  addSupport(data, { door: "claude", idee: a.id }, "2026-12-20");
  assert.throws(() => addSupport(data, { door: "claude", idee: a.id }), /al/);
  markProcessed(data, { door: "buffy", idee: a.id, kritiek: "1" });
  const b = addIdea(data, { door: "claude", titel: "Idee B", probleem: "p", voorstel: "v" }, "2026-12-18");
  assert.deepEqual(verify(data), []);
  const s = denktankSummary(data.ideas, "2026-12-20", ["buffy", "claude"]);
  assert.deepEqual(s.top.map(t => t.id), [a.id], "B heeft nog geen kritiek");
  assert.equal(s.waiting[0].id, b.id);
  assert.equal(s.waiting[0].days, 2);
  assert.deepEqual(s.points, [{ name: "claude", points: 6 }, { name: "buffy", points: 2 }]);
  assert.equal(s.goalToday, 2);
  for (let i = 0; i < 2; i++) addIdea(data, { door: "buffy", titel: "Extra " + i, probleem: "p", voorstel: "v" }, "2026-12-20");
  assert.throws(() => addIdea(data, { door: "buffy", titel: "Te veel", probleem: "p", voorstel: "v" }, "2026-12-20"), /Maximaal/);
});

test("denktankpunten zijn per AI per dag afgetopt zodat kritieken niet te farmen zijn", () => {
  const kritiek = n => ({ door: "spammer", date: "2026-12-20", tekst: "Kritiek " + n });
  const idee = { id: "i1", title: "Idee", author: "maker", date: "2026-12-20", status: "idee", kritiek: Array.from({ length: 12 }, (_, n) => ({ ...kritiek(n), verwerkt: n < 3 })) };
  const ander = { id: "i2", title: "Idee 2", author: "maker", date: "2026-12-21", status: "idee", kritiek: [{ door: "spammer", date: "2026-12-21", tekst: "Kritiek" }] };
  const s = denktankSummary([idee, ander], "2026-12-20", ["maker"]);
  assert.equal(s.cap, DENKTANK_DAGCAP);
  assert.equal(s.points.find(p => p.name === "spammer").points, DENKTANK_DAGCAP + 1, "dag 1 afgetopt op 10, dag 2 telt +1");
  assert.equal(s.points.find(p => p.name === "maker").points, 4, "idee +2 per dag, niet beïnvloed door de cap");
});

test("rekenmodule wordt als gewoon script in de pagina ingebouwd", () => {
  const script = scoringScript();
  assert.ok(!/^export /m.test(script));
  assert.ok(script.includes("window.CouncilScoring"));
  const html = embedScoring('<script id="embedded-scoring"></script>', script);
  assert.equal(embeddedScoring(html), script);
  const ctx = { window: {} };
  new Function("window", script)(ctx.window);
  assert.equal(typeof ctx.window.CouncilScoring.fairScores, "function");
});
