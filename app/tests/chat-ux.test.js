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
});
