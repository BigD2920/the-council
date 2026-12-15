import test from "node:test";
import assert from "node:assert/strict";
import { isNearBottom, shouldShowScrollDown, parseChatSelfWorkIntent } from "../src/chat-ux.js";

test("chat scroll helpers detecteren onderkant en tonen ↓-knop alleen als je omhoog scrolt", () => {
  // Onderaan een lang gesprek -> nearBottom true, pijltje niet nodig.
  const atBottom = { scrollHeight: 2000, clientHeight: 500, scrollTop: 1490 };
  assert.equal(isNearBottom(atBottom), true);
  assert.equal(shouldShowScrollDown(atBottom), false);

  // Omhoog gescrold (bijv. helemaal bovenaan zoals in screenshot) -> pijltje zichtbaar!
  const atTop = { scrollHeight: 2000, clientHeight: 500, scrollTop: 0 };
  assert.equal(isNearBottom(atTop), false);
  assert.equal(shouldShowScrollDown(atTop), true);

  // Kort gesprek zonder scrollbar -> pijltje niet nodig.
  const shortChat = { scrollHeight: 300, clientHeight: 500, scrollTop: 0 };
  assert.equal(shouldShowScrollDown(shortChat), false);
});

test("parseChatSelfWorkIntent ondersteunt /bouw, /taak en Zelfbouw-modus in Chat", () => {
  assert.deepEqual(parseChatSelfWorkIntent("Hallo Council", false), { asSelfWork: false, taskText: "Hallo Council" });
  assert.deepEqual(parseChatSelfWorkIntent("/bouw voeg pijltje toe in chat", false), {
    asSelfWork: true,
    taskText: "voeg pijltje toe in chat",
  });
  assert.deepEqual(parseChatSelfWorkIntent("/taak verbeter voicechat ruisfilter", false), {
    asSelfWork: true,
    taskText: "verbeter voicechat ruisfilter",
  });
  assert.deepEqual(parseChatSelfWorkIntent("maak het zodat ik screenshots kan uploaden", true), {
    asSelfWork: true,
    taskText: "maak het zodat ik screenshots kan uploaden",
  });
  assert.deepEqual(parseChatSelfWorkIntent("/zelfbouw voeg snelfilter toe", false), {
    asSelfWork: true,
    taskText: "voeg snelfilter toe",
  });
  assert.deepEqual(parseChatSelfWorkIntent("/verbeter voicechat pauzedetectie", false), {
    asSelfWork: true,
    taskText: "voicechat pauzedetectie",
  });
});

import { detectSelfWorkSuggestion, formatSelfWorkChatNotice } from "../src/chat-ux.js";

test("detectSelfWorkSuggestion herkent natuurlijke zelfbouw-verzoeken zonder gewone vragen te kapen", () => {
  const s1 = detectSelfWorkSuggestion("Werk aan jezelf en verbeter de voicechat stiltedetectie");
  assert.equal(s1.suggested, true);
  assert.match(s1.reason, /werk aan jezelf/i);

  const s2 = detectSelfWorkSuggestion("Voeg een compacte timer toe aan de app");
  assert.equal(s2.suggested, true);

  // Gewone vragen of slash-commando's worden niet gekaapt.
  assert.equal(detectSelfWorkSuggestion("Leg uit hoe Whisper AI werkt").suggested, false);
  assert.equal(detectSelfWorkSuggestion("/bouw al expliciet").suggested, false);

  const notice = formatSelfWorkChatNotice({ text: "Verbeter voicechat\nmet ruisfilter" });
  assert.match(notice, /Verbeter voicechat/);
  assert.match(notice, /goedkeuring/i);
});

