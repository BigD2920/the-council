import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeTitle,
  hasOpenProposal,
  dedupeProposals,
  clearHandledProposals,
  rejectAllOpenProposals,
} from "../src/proposal-cleanup.js";
import { migrateWorkspaceState } from "../src/workspace-migration.js";

test("dedupeProposals ruimt dubbele Zetelvoorstellen op (exact scenario uit screenshot eigenaar)", () => {
  const ws = {
    seats: [{ id: 6, bloc: "Azië", label: "Azië · 01", candidateId: "c-ds" }],
    candidates: [{ id: "c-ds", name: "DeepSeek", bloc: "Azië" }],
    proposals: [
      { id: "p0", title: "Zetelvoorstel: DeepSeek → Azië · 01", status: "Goedgekeurd", source: "Roster Manager" },
      { id: "p1", title: "Zetelvoorstel: DeepSeek → Azië · 01", status: "Nieuw", source: "Roster Manager" },
      { id: "p2", title: "Zetelvoorstel: DeepSeek → Azië · 01", status: "Nieuw", source: "Roster Manager" },
      { id: "p3", title: "Zetelvoorstel: DeepSeek → Azië · 01", status: "Nieuw", source: "Roster Manager" },
      { id: "p4", title: "Zetelvoorstel: Mistral → Europa · 01", status: "Nieuw", source: "Roster Manager" },
      { id: "p5", title: "Zetelvoorstel: Mistral → Europa · 01", status: "Nieuw", source: "Roster Manager" },
    ],
  };

  const res = dedupeProposals(ws);
  assert.equal(res.removed, 4, "3 dubbele DeepSeek-kopieën + 1 dubbele Mistral-kopie moeten weg");
  assert.equal(ws.proposals.length, 2);
  assert.equal(ws.proposals[0].id, "p0");
  assert.equal(ws.proposals[0].status, "Goedgekeurd");
  assert.equal(ws.proposals[1].id, "p4");
  assert.equal(ws.proposals[1].status, "Nieuw");
});

test("normalizeTitle en hasOpenProposal negeren hoofdletters, extra spaties en Uitgesteld", () => {
  assert.equal(normalizeTitle("  Zetelvoorstel:  Qwen   →  Azië · 02 "), "zetelvoorstel: qwen → azië · 02");
  assert.equal(normalizeTitle(null), "");
  const proposals = [
    { title: "Zetelvoorstel: Qwen → Azië · 02", status: "Uitgesteld" },
    { title: "Oud voorstel", status: "Afgewezen" },
  ];
  assert.equal(hasOpenProposal(proposals, "  zetelvoorstel:   Qwen → Azië · 02 "), true);
  assert.equal(hasOpenProposal(proposals, "Oud voorstel"), false);

  // Bezet zetelvoorstel met extra spaties in de titel wordt ook opgeruimd.
  const ws = {
    seats: [{ id: 1, label: "Azië · 02", candidateId: "c-q" }],
    candidates: [{ id: "c-q", name: "Qwen" }],
    proposals: [{ id: "p1", title: "Zetelvoorstel:  Qwen  →  Azië · 02", status: "Nieuw" }],
  };
  assert.equal(dedupeProposals(ws).removed, 1);
  assert.equal(ws.proposals.length, 0);
});

test("hasOpenProposal, clearHandledProposals, rejectAllOpenProposals en migrateWorkspaceState werken samen", () => {
  const ws = {
    activeProjectId: "p1",
    chat: [],
    candidates: [],
    candidateCatalogVersion: 1,
    proposals: [
      { id: "1", title: "Zetelvoorstel: Qwen → Azië · 02", status: "Nieuw" },
      { id: "2", title: "Zetelvoorstel: Qwen → Azië · 02", status: "Nieuw" },
      { id: "3", title: "Oud afgewezen voorstel", status: "Afgewezen" },
      { id: "4", title: "Verlopen voorstel", status: "Verlopen" },
    ],
  };

  assert.equal(hasOpenProposal(ws.proposals, "Zetelvoorstel: Qwen → Azië · 02"), true);
  assert.equal(hasOpenProposal(ws.proposals, "Zetelvoorstel: Apertus → Europa · 02"), false);

  const mig = migrateWorkspaceState(ws);
  assert.equal(mig.changed, true);
  assert.equal(mig.proposalsDeduped, 1);
  assert.equal(ws.proposals.filter(p => p.title.includes("Qwen")).length, 1);

  const cleaned = clearHandledProposals(ws);
  assert.equal(cleaned.removed, 2, "Afgewezen en Verlopen moeten worden opgeruimd");
  assert.equal(ws.proposals.length, 1);

  assert.equal(rejectAllOpenProposals(ws), 1);
  assert.equal(ws.proposals[0].status, "Afgewezen");
});
