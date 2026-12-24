import test from "node:test";
import assert from "node:assert/strict";
import { attentionInfo, attentionStrip, attentionSummary, formatWaiting, sortTasksForAttention, taskCategory } from "../src/task-attention.js";
import { tasksPanel } from "../src/selfwork-ui.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("elke taakstatus valt in de juiste categorie", () => {
  assert.equal(taskCategory({ state: "wacht" }), "attention");
  assert.equal(taskCategory({ state: "fout" }), "attention");
  assert.equal(taskCategory({ state: "overdracht" }), "attention");
  assert.equal(taskCategory({ state: "bezig" }), "running");
  assert.equal(taskCategory({ state: "plannen" }), "running");
  assert.equal(taskCategory({ state: "nieuw" }), "queued");
  assert.equal(taskCategory({ state: "klaar" }), "done");
  assert.equal(taskCategory({ state: "gestopt" }), "stopped");
  assert.equal(taskCategory({}), "queued");
});

test("taken die jou nodig hebben staan bovenaan, de rest houdt zijn volgorde", () => {
  const tasks = [
    { id: "klaar", state: "klaar" },
    { id: "bezig", state: "bezig" },
    { id: "nieuw", state: "nieuw" },
    { id: "fout", state: "fout" },
    { id: "gestopt", state: "gestopt" },
    { id: "wacht", state: "wacht" },
    { id: "bezig2", state: "bezig" },
  ];
  const ids = sortTasksForAttention(tasks).map(t => t.id);
  assert.deepEqual(ids, ["fout", "wacht", "bezig", "bezig2", "nieuw", "klaar", "gestopt"]);
  assert.deepEqual(sortTasksForAttention(null), []);
});

test("de telling per soort klopt", () => {
  const summary = attentionSummary([
    { state: "wacht" },
    { state: "wacht" },
    { state: "fout" },
    { state: "overdracht" },
    { state: "bezig" },
    { state: "klaar" },
  ]);
  assert.deepEqual(summary, { goedkeuring: 2, fout: 1, overdracht: 1, total: 4 });
  assert.equal(attentionInfo({ state: "bezig" }), null);
});

test("wachttijd is kort en eerlijk", () => {
  const now = 10_000_000;
  assert.equal(formatWaiting(now - 20_000, now), "net");
  assert.equal(formatWaiting(now - 12 * 60_000, now), "12 min");
  assert.equal(formatWaiting(now - 2 * 3600_000, now), "2 u");
  assert.equal(formatWaiting(now - 26 * 3600_000, now), "1 d");
  assert.equal(formatWaiting(0, now), "");
  assert.equal(formatWaiting(now + 5000, now), "");
  assert.equal(formatWaiting("geen getal", now), "");
});

test("de aandachtstrook zegt wie op jou wacht", () => {
  assert.equal(attentionStrip([], esc), "", "geen taken: geen strook");
  assert.match(attentionStrip([{ state: "bezig" }], esc), /Geen enkele taak wacht op jou/);
  const html = attentionStrip([{ state: "wacht" }, { state: "fout" }, { state: "fout" }, { state: "klaar" }], esc);
  assert.match(html, /3 taken wachten op jou/);
  assert.match(html, /1 goedkeuring · 2 fouten/);
  assert.match(attentionStrip([{ state: "fout" }], esc), /1 taak wacht op jou/);
  assert.match(attentionStrip([{ state: "fout" }], esc), /1 fout</);
});

test("de takenrij toont de strook en zet de taak die op jou wacht bovenaan", () => {
  const data = {
    selfTasks: [
      { id: "t-klaar", text: "Klare taak", state: "klaar", output: "", at: "20/12/2026", finishedAt: 5 },
      { id: "t-bezig", text: "Lopende taak", state: "bezig", at: "20/12/2026", startedAt: 4 },
      { id: "t-fout", text: "Mislukte taak", state: "fout", error: "429 Too Many Requests", at: "20/12/2026", finishedAt: 3 },
    ],
  };
  const html = tasksPanel(data, {}, esc);
  assert.match(html, /data-tone="ask"/);
  assert.match(html, /1 wacht op jou/);
  assert.match(html, /data-task-goto="t-fout"/);
  assert.ok(html.indexOf("Mislukte taak") < html.indexOf("Lopende taak"), "de mislukte taak staat voor de lopende taak");
  assert.ok(html.indexOf("Lopende taak") < html.indexOf("Klare taak"), "de lopende taak staat voor de klare taak");
});
