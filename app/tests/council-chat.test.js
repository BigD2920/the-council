import test from "node:test";
import assert from "node:assert/strict";
import { recordActivity, activityPanel, councilStatus } from "../src/council-chat.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

test("activity keeps one card per AI and a bounded timeline", () => {
  const s = { members: [], timeline: [] };
  recordActivity(s, "Groq A", "wacht", "Wacht");
  recordActivity(s, "Groq A", "bezig", "Denkt", "Azië");
  for (let i = 0; i < 40; i++) recordActivity(s, "X", "klaar", "k" + i);
  assert.equal(s.members.length, 2);
  assert.equal(s.members[0].state, "bezig");
  assert.equal(s.members[0].bloc, "Azië");
  assert.equal(s.timeline.length, 30);
});

test("panel escapes text and shows colours per state", () => {
  councilStatus.members = [{ label: "<b>x</b>", state: "fout", text: "<img onerror=1>", bloc: "Europa" }];
  councilStatus.timeline = [];
  const html = activityPanel(esc);
  assert.equal(/<img|<b>x/.test(html), false);
  assert.match(html, /st-error/);
  councilStatus.members = [];
});
