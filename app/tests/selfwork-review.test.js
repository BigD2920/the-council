import assert from "node:assert";
import { test } from "node:test";
import { buildSelfworkReviewPrompt, hasSelfworkReview, selfworkReviewHtml } from "../src/selfwork-review.js";

const esc = s => String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

test("buildSelfworkReviewPrompt bevat opdracht en plan", () => {
  const out = buildSelfworkReviewPrompt("Voeg een knop toe", "1. Maak knop");
  assert.ok(out.includes("Voeg een knop toe"));
  assert.ok(out.includes("1. Maak knop"));
  assert.ok(out.includes("kritische review"));
});

test("hasSelfworkReview", () => {
  assert.ok(hasSelfworkReview({ final: "Goed plan." }));
  assert.ok(hasSelfworkReview({ error: "Geen sleutel." }));
  assert.ok(!hasSelfworkReview(null));
  assert.ok(!hasSelfworkReview(undefined));
  assert.ok(!hasSelfworkReview({}));
  assert.ok(!hasSelfworkReview({ final: "", error: "" }));
});

test("selfworkReviewHtml is leeg zonder review", () => {
  assert.strictEqual(selfworkReviewHtml(null, esc), "");
  assert.strictEqual(selfworkReviewHtml(undefined, esc), "");
  assert.strictEqual(selfworkReviewHtml({}, esc), "");
  assert.strictEqual(selfworkReviewHtml({ final: "", error: "" }, esc), "");
});

test("selfworkReviewHtml escpeert final en toont review", () => {
  const out = selfworkReviewHtml({ at: "2026-12-21", chair: "Llama", final: "Goed <b>plan</b> & veilig." }, esc);
  assert.ok(out.includes("🔍 Review door de vrije raad"));
  assert.ok(out.includes("Llama"));
  assert.ok(out.includes("2026-12-21"));
  assert.ok(out.includes("&lt;b&gt;plan&lt;/b&gt;"));
  assert.ok(!out.includes("<b>"));
});

test("selfworkReviewHtml toont foutmelding zonder final", () => {
  const out = selfworkReviewHtml({ at: "2026-12-21", error: "Geen sleutel beschikbaar." }, esc);
  assert.ok(out.includes("niet beschikbaar"));
  assert.ok(out.includes("Geen sleutel beschikbaar."));
  assert.ok(!out.includes("sw-review-final"));
});

test("selfworkReviewHtml toont beoordelingen met escaping", () => {
  const out = selfworkReviewHtml({
    at: "2026-12-21",
    chair: "Qwen",
    final: "Kort advies.",
    answers: [
      { label: "Llama · blauw", ok: true, text: "Prima plan.", ms: 1234 },
      { label: "Mistral", ok: false, text: "", error: "time-out" },
    ],
  }, esc);
  assert.ok(out.includes("Qwen"));
  assert.ok(out.includes("Kort advies."));
  assert.ok(out.includes("Alle beoordelingen (1/2)"));
  assert.ok(out.includes("Prima plan."));
  assert.ok(out.includes("Geen antwoord: time-out"));
});
