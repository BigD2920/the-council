import test from "node:test";
import assert from "node:assert/strict";
import { proposalList, verbeteringenView } from "../src/pages/verbeteringen.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const proposal = (over = {}) => ({ id: "p1", title: "Betere tests", detail: "Doe <b>X</b>", source: "Benchmark", status: "Nieuw", ...over });

test("proposalList escapet de inhoud en toont de juiste knoppen per status", () => {
  const html = proposalList([proposal()]);
  assert.ok(html.includes("&lt;b&gt;X&lt;/b&gt;"));
  assert.equal(html.includes("<b>X</b>"), false);
  assert.match(html, /data-approve="p1"/);
  assert.match(html, /data-defer="p1"/);
  assert.match(html, /data-reject="p1"/);
  const approved = proposalList([proposal({ status: "Goedgekeurd" })]);
  assert.doesNotMatch(approved, /data-approve/);
  assert.match(approved, /data-copy-brief="p1"/);
});

test("proposalList toont een nette lege staat", () => {
  assert.match(proposalList([]), /Geen voorstellen/);
});

test("verbeteringenView toont de knoppen alleen als ze zin hebben", () => {
  const leeg = verbeteringenView({ proposals: [] });
  assert.match(leeg, /Improvement Board/);
  assert.doesNotMatch(leeg, /proposals-cleanup/);
  assert.doesNotMatch(leeg, /proposals-reject-all/);
  const twee = verbeteringenView({ proposals: [proposal(), proposal({ id: "p2" })] });
  assert.match(twee, /proposals-cleanup/);
  assert.match(twee, /proposals-reject-all/);
  assert.match(twee, /Alle 2 open afwijzen/);
});
