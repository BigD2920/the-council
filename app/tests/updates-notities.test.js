import test from "node:test";
import assert from "node:assert/strict";
import { formatReleaseNotes, updatesCard, createUpdateRuntime, MAX_RELEASE_NOTES_CHARS, MAX_RELEASE_NOTES_ITEMS } from "../src/updates-ui.js";

test("formatReleaseNotes maakt korte leesbare regels van GitHub-markdown", () => {
  const ruw = [
    "## Nieuw in v0.3.0",
    "",
    "- **Sneller synchroniseren** van chats en taken",
    "- Voortgangsbalk bij [grote updates](https://example.com/updates)",
    "1. Veiliger installeren (`SHA-256` en Ed25519)",
    "> Let op: je moet zelf bevestigen.",
    "---",
    "Sorry voor de overlast.",
  ].join("\r\n");
  assert.equal(
    formatReleaseNotes(ruw),
    [
      "Sneller synchroniseren van chats en taken",
      "• Voortgangsbalk bij grote updates",
      "• Veiliger installeren (SHA-256 en Ed25519)",
      "• Let op: je moet zelf bevestigen.",
      "• Sorry voor de overlast.",
    ].join("\n")
  );
});

test("formatReleaseNotes geeft lege tekst bij lege of alleen-opmaak-notities", () => {
  assert.equal(formatReleaseNotes(""), "");
  assert.equal(formatReleaseNotes(null), "");
  assert.equal(formatReleaseNotes(undefined), "");
  assert.equal(formatReleaseNotes("## Kop\n\n---\n   \n* * *"), "");
});

test("formatReleaseNotes begrenst het aantal regels en de lengte", () => {
  const veel = Array.from({ length: MAX_RELEASE_NOTES_ITEMS + 5 }, (_, i) => `- punt ${i + 1}`).join("\n");
  const uit = formatReleaseNotes(veel);
  assert.equal(uit.split("\n").length, MAX_RELEASE_NOTES_ITEMS);
  assert.match(uit, /punt 1$/m);
  assert.doesNotMatch(uit, /punt 13/);
  const lang = Array.from({ length: 30 }, (_, i) => `- Regel ${i + 1} met wat extra tekst erbij`).join("\n");
  const kort = formatReleaseNotes(lang, 80);
  assert.ok(kort.length <= 80, `lengte ${kort.length} blijft binnen 80`);
  assert.ok(kort.endsWith("…"));
});

test("updatekaart toont de release-notities van de klaarstaande update", () => {
  const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
  const rt = createUpdateRuntime();
  rt.status = { current: "0.2.30", has_token: false, auth_kind: "none" };
  rt.pendingUpdate = {
    latest: "0.3.0",
    current: "0.2.30",
    notes: "## Nieuw\n- Sneller synchroniseren\n- **Veiliger** installeren <script>",
  };
  const html = updatesCard({ preferences: {} }, rt, esc);
  assert.match(html, /Wat is er nieuw in v0\.3\.0\?/);
  assert.match(html, /Sneller synchroniseren/);
  assert.match(html, /Veiliger installeren/);
  assert.doesNotMatch(html, /## Nieuw/);
  assert.doesNotMatch(html, /<script>/, "notities worden geescapet");
  assert.match(html, /&#60;script&#62;/);

  rt.pendingUpdate = { latest: "0.3.0", current: "0.2.30", notes: "" };
  assert.doesNotMatch(updatesCard({ preferences: {} }, rt, esc), /Wat is er nieuw/);
  assert.equal(MAX_RELEASE_NOTES_CHARS, 1200);
});
