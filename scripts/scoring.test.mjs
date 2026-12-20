import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { agentFromBranch, compactPRs, factsPerAgent, calibratedPeer, combineLayers, fairScores, denktankSummary, activityStatus } from "./scoring.mjs";
import { scoringScript, embedScoring, embeddedScoring } from "./sitrep.mjs";
import { addIdea, addCritique, addSupport, markProcessed, setStatus, verify } from "./denktank.mjs";

const day = Date.parse("2026-12-20T12:00:00Z");
const pr = (number, ref, { merged = false, open = false, created = "2026-12-19T10:00:00Z", login = "BigD2920", up = 0, down = 0 } = {}) =>
  ({ number, ref, login, state: open ? "open" : "closed", merged, createdAt: created, mergedAt: merged ? "2026-12-19T12:00:00Z" : null, up, down });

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

test("feiten: mergegraad, teruggedraaid, minimum 3 afgeronde PR's, rust kost niets", () => {
  const prs = [
    pr(1, "ai/a/x", { merged: true }), pr(2, "ai/a/y", { merged: true }), pr(3, "ai/a/z"),
    pr(4, "revert-1-ai/a/x", { merged: true }), pr(5, "ai/b/x", { merged: true }), pr(6, "ai/b/y", { open: true }),
  ];
  const f = factsPerAgent(prs, day);
  const a = f.find(x => x.name === "a");
  assert.equal(a.reverted, 1);
  assert.equal(a.mergeRate, 66.7);
  assert.equal(a.factScore, Math.round(1000 * (0.7 * 2 / 3 + 0.15 * 0.5 + 0.15 * 0.2)) / 10);
  assert.equal(f.find(x => x.name === "b").factScore, null, "te weinig afgeronde PR's = N/B, niet 0");
  assert.equal(activityStatus("2026-12-01T00:00:00Z", day), "stil");
  assert.equal(activityStatus("2026-12-19T00:00:00Z", day), "actief");
});

test("peerreview: te lief of eenvormig scoren telt minder, zelfreview telt niet", () => {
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
