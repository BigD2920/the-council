import test from "node:test";
import assert from "node:assert/strict";
import { memberState, statusPanel } from "../src/status-ui.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const member = { kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile" };

test("memberState toont een geldige meting en valt eerlijk terug zonder datum of tijd", () => {
  const data = {
    metrics: [{ provider: "groq", model: "llama-3.3-70b-versatile", ok: true, ms: 1250, at: "2026-12-19T10:00:00.000Z" }],
  };
  const ok = memberState(data, member, Date.parse("2026-12-19T11:00:00.000Z"));
  assert.equal(ok.state, "ok");
  assert.match(ok.note, /^1\.3 s · /);

  // Oudere opgeslagen meting zonder at of ms: geen "Invalid Date" of "NaN".
  const legacy = memberState({ metrics: [{ provider: "groq", model: "llama-3.3-70b-versatile", ok: true }] }, member);
  assert.equal(legacy.state, "ok");
  assert.match(legacy.note, /tijd onbekend/);
  assert.match(legacy.note, /datum onbekend/);
  assert.ok(!legacy.note.includes("NaN"));
  assert.ok(!legacy.note.includes("Invalid"));
});

test("memberState weigert null, lege en numerieke ms/at als ongeldig", () => {
  const cases = [
    { ms: null, at: null },
    { ms: "", at: "" },
    { ms: -1, at: 0 },
    { ms: "123", at: 1766148000000 },
  ];
  for (const extra of cases) {
    const data = { metrics: [{ provider: "groq", model: "llama-3.3-70b-versatile", ok: true, ...extra }] };
    const s = memberState(data, member);
    assert.equal(s.state, "ok");
    assert.match(s.note, /tijd onbekend/);
    assert.match(s.note, /datum onbekend/);
    assert.ok(!s.note.includes("NaN"));
    assert.ok(!s.note.includes("Invalid"));
    assert.ok(!s.note.includes("1970"));
  }
  // Geldige tijd, ongeldige datum: alleen de datum valt terug.
  const badDate = memberState({ metrics: [{ provider: "groq", model: "llama-3.3-70b-versatile", ok: true, ms: 500, at: "geen-datum" }] }, member);
  assert.equal(badDate.state, "ok");
  assert.match(badDate.note, /^0\.5 s · datum onbekend$/);
});

test("memberState herkent rust, fout en nog niet gebruikt", () => {
  const rest = memberState({
    preferences: { health: { "groq|llama-3.3-70b-versatile": { until: Date.now() + 60_000, last: "limiet" } } },
    metrics: [],
  }, member);
  assert.equal(rest.state, "rest");

  const err = memberState({
    metrics: [{ provider: "groq", model: "llama-3.3-70b-versatile", ok: false, error: "HTTP 500" }],
  }, member);
  assert.equal(err.state, "fout");
  assert.equal(err.note, "HTTP 500");

  assert.equal(memberState({ metrics: [] }, member).state, "nieuw");
});

test("statusPanel toont leden veilig geescaped en telt statussen", () => {
  const data = {
    preferences: {
      councilMembers: [member],
      bench: [],
    },
    metrics: [{ provider: "groq", model: "llama-3.3-70b-versatile", ok: true, ms: 800, at: "2026-12-19T10:00:00.000Z" }],
  };
  const html = statusPanel(data, esc);
  assert.match(html, /Status van je raad/);
  assert.match(html, /llama-3\.3-70b-versatile · Groq/);
  assert.match(html, /1 werkt/i);
  assert.match(html, /Raad · Amerika&#39;s · Werkt/);
});
