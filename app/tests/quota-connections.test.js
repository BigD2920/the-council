import test from "node:test";
import assert from "node:assert/strict";
import { connectionsView, createRuntime } from "../src/connections.js";
import { createQuotaLedger, recordQuota, dayKey } from "../src/quota-ledger.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const NOW = new Date(2026, 11, 24, 12, 0, 0).getTime(); // lokale middag; de teller reset om 00:00

function runtimeWith(provider) {
  const rt = createRuntime();
  rt.loaded = true;
  rt.aiSelected = provider;
  rt.providers = [{ id: provider, has_key: true }];
  rt.models[provider] = provider === "ollama" ? ["llama3"] : ["test-model"];
  rt.cli = [];
  return rt;
}

test("zonder quota-ledger toont de detailkaart geen teller", () => {
  const data = { preferences: {} };
  const html = connectionsView(data, runtimeWith("groq"), esc, NOW);
  assert.doesNotMatch(html, /data-quota=/);
  assert.doesNotMatch(html, /over vandaag/);
});

test("toont de lokale dagteller voor de gekozen cloudaanbieder", () => {
  const data = { preferences: {} };
  let ledger = createQuotaLedger(NOW);
  for (let i = 0; i < 12; i++) ledger = recordQuota(ledger, "groq", NOW, { ok: true });
  data.quotaLedger = ledger;

  const html = connectionsView(data, runtimeWith("groq"), esc, NOW);
  assert.match(html, /data-quota="groq"/);
  assert.match(html, /class="ai-quota"/);
  assert.match(html, /Groq: 12\/100 over vandaag/);
  assert.match(html, /reset 00:00/);
  assert.doesNotMatch(html, /class="ai-quota warn"/);
  assert.doesNotMatch(html, /rust tot/);
  assert.doesNotMatch(html, /tijdelijke limiet bereikt/);
});

test("een uitgeputte teller krijgt de waarschuwing en toont 100/100", () => {
  const data = { preferences: {} };
  data.quotaLedger = { version: 1, day: dayKey(NOW), usage: { groq: 100 }, circuits: {}, windows: {} };

  const html = connectionsView(data, runtimeWith("groq"), esc, NOW);
  assert.match(html, /class="ai-quota warn"/);
  assert.match(html, /Groq: 100\/100 over vandaag/);
  assert.match(html, /reset 00:00/);
});

test("een open circuit door een 429 toont de rusttijd en waarschuwt", () => {
  const data = { preferences: {} };
  const ledger = recordQuota(createQuotaLedger(NOW), "groq", NOW, { status: 429, headers: { "retry-after": "600" } });
  data.quotaLedger = ledger;
  const before = JSON.stringify(ledger);

  const html = connectionsView(data, runtimeWith("groq"), esc, NOW);
  assert.match(html, /class="ai-quota warn"/);
  assert.match(html, /Groq: 1\/100 over vandaag/);
  assert.match(html, /rust tot 12:10/);
  assert.equal(JSON.stringify(data.quotaLedger), before, "de weergave muteert de ledger niet");
});

test("de teller geldt per aanbieder en alleen voor de gekozen cloudaanbieder", () => {
  const data = { preferences: {} };
  let ledger = createQuotaLedger(NOW);
  for (let i = 0; i < 4; i++) ledger = recordQuota(ledger, "mistral", NOW, { ok: true });
  data.quotaLedger = ledger;

  const groqHtml = connectionsView(data, runtimeWith("groq"), esc, NOW);
  assert.match(groqHtml, /data-quota="groq"/);
  assert.match(groqHtml, /Groq: 0\/100 over vandaag/);
  assert.doesNotMatch(groqHtml, /data-quota="mistral"/);
  assert.doesNotMatch(groqHtml, /Mistral: 4\/50 over vandaag/);

  const mistralRt = runtimeWith("mistral");
  mistralRt.providers = [{ id: "mistral", has_key: true }];
  const mistralHtml = connectionsView(data, mistralRt, esc, NOW);
  assert.match(mistralHtml, /data-quota="mistral"/);
  assert.match(mistralHtml, /Mistral: 4\/50 over vandaag/);
});

test("zonder sleutel of voor lokale Ollama verschijnt geen quota-regel", () => {
  const data = { preferences: {} };
  data.quotaLedger = createQuotaLedger(NOW);

  const noKey = createRuntime();
  noKey.loaded = true;
  noKey.aiSelected = "groq";
  noKey.providers = [{ id: "groq", has_key: false }];
  noKey.cli = [];
  const noKeyHtml = connectionsView(data, noKey, esc, NOW);
  assert.doesNotMatch(noKeyHtml, /data-quota=/);

  const ollama = runtimeWith("ollama");
  ollama.ollamaRunning = true;
  const ollamaHtml = connectionsView(data, ollama, esc, NOW);
  assert.doesNotMatch(ollamaHtml, /data-quota=/);
  assert.match(ollamaHtml, /Ollama/);
});
