import test from "node:test";
import assert from "node:assert/strict";
import { COMPANION_QUICK_PROMPTS, createCompanionRuntime, companionView } from "../src/companion.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

test("companionView toont snel-acties, kopieerknop per Council-antwoord en naar-beneden-pijl", () => {
  assert.ok(COMPANION_QUICK_PROMPTS.length >= 4);
  assert.ok(COMPANION_QUICK_PROMPTS.some(q => q.id === "selfbuild" && q.text.startsWith("/bouw")));

  const rt = createCompanionRuntime();
  const data = {
    activeProjectId: "p1",
    projects: [{ id: "p1", name: "Demo Project" }],
    preferences: {},
    chat: [
      { role: "user", projectId: "p1", at: "14:00", text: "Wat is <script>x</script>?" },
      { role: "assistant", projectId: "p1", at: "14:01", text: "Dat is een HTML-tag." },
    ],
  };

  const html = companionView({ data, rt, esc, chatBusy: false, chatQueue: null, privacyHint: "Lokaal" });
  assert.equal(html.includes("<script>x</script>"), false, "gebruikersinvoer moet ge-escaped zijn");
  assert.match(html, /data-comp-quick="summarize"/);
  assert.match(html, /data-comp-quick="selfbuild"/);
  assert.match(html, /data-comp-copy="1"/);
  assert.match(html, /id="comp-scroll-bottom"/);

  // Kopiëren markeert het juiste bericht, ook als er later een bericht bijkomt.
  const copied = data.chat[1];
  rt.copiedMsg = copied;
  data.chat.unshift({ role: "user", projectId: "p1", at: "14:02", text: "Nieuw bericht" });
  const html2 = companionView({ data, rt, esc, chatBusy: false, chatQueue: null, privacyHint: "Lokaal" });
  assert.equal((html2.match(/✓ Gekopieerd/g) || []).length, 1);
  assert.match(html2, /data-comp-copy="2"[^>]*>✓ Gekopieerd/);
});
