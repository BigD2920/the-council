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

test("personalContext volgt de instelling Standaard delen", async () => {
  const { personalContext } = await import("../src/council-chat.js");
  const base = { profile: { name: "Big D", location: "Kalmthout", workExperience: "", education: "", skills: "C#", preferences: "", sharing: "relevant" }, memory: [{ category: "Werk", text: "zoekt job" }] };
  const rel = personalContext(base);
  assert.match(rel, /Big D/); assert.match(rel, /Kalmthout/); assert.match(rel, /zoekt job/);
  assert.equal(personalContext({ ...base, profile: { ...base.profile, sharing: "none" } }), "");
  const ask = { ...base, profile: { ...base.profile, sharing: "ask" } };
  assert.equal(personalContext(ask, () => false), "");
  assert.match(personalContext(ask, () => true), /Big D/);
  assert.equal(personalContext(ask), "");
  assert.equal(personalContext({ profile: { sharing: "relevant" }, memory: [] }), "");
});

test("buildLibraryContext geeft de vraag mee zodat bibliotheekcitaten echt in de Council-context komen", async () => {
  const { buildLibraryContext } = await import("../src/council-chat.js");
  const files = [
    { path: "notities/algemeen.md", text: "Welkom\nDit is een korte notitie over boodschappen.\nMelk en brood." },
    { path: "kapot.md", error: "onleesbaar" },
    { path: "audio/voice.md", text: "Titel\nLijn 2\nWhisper AI draait lokaal zonder cloudkosten.\nSlot" },
  ];

  // Vraag over Whisper: alleen het relevante citaat met bronregel, niet het hele bestand.
  const cited = buildLibraryContext(files, "Hoe werkt Whisper AI lokaal?");
  assert.match(cited, /\[Bron: audio\/voice\.md L\d+-L\d+\]/);
  assert.match(cited, /Whisper AI draait lokaal/);
  assert.equal(cited.includes("boodschappen"), false, "niet-relevant contextbestand hoort niet in het citaat");

  // Geen enkele treffer: eerlijke terugval op de volledige bestanden.
  const fallback = buildLibraryContext(files, "xyzzy");
  assert.match(fallback, /Bestanden uit de bibliotheek/);
  assert.match(fallback, /boodschappen/);
  assert.match(fallback, /Whisper AI draait lokaal/);
  assert.equal(fallback.includes("onleesbaar"), false, "bestanden met leesfout hebben geen tekst en worden overgeslagen");
});
