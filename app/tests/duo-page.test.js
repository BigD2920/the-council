import test from "node:test";
import assert from "node:assert/strict";
import { duoDetail, duoForm, duoView, privacyLine } from "../src/pages/duo.js";
import { addDuo, createDuo } from "../src/duo-session.js";

const A = { kind: "cloud", provider: "ollama", model: "a", label: "Model A", id: "ollama|a" };
const L = { kind: "cloud", provider: "ollama", model: "c", label: "Model C", id: "ollama|c" };
const B = { kind: "cloud", provider: "groq", model: "b", label: "Model B", id: "groq|b" };
const state = { task: "", worker: "", reviewer: "", steer: "", error: "", auto: true, open: false };

test("met minder dan twee AI's legt het scherm uit wat er nodig is", () => {
  assert.match(duoForm([], state), /minstens twee AI/);
  assert.match(duoForm([A], state), /alleen Model A/);
  assert.match(duoForm([A, B], state), /Start sessie/);
});

test("het detail toont beide sessies naast elkaar en escapet AI-tekst", () => {
  const duo = createDuo({ task: "Test", worker: A, reviewer: B });
  duo.workerLog.push({ who: "werker", round: 1, text: "<img src=x onerror=alert(1)>" });
  duo.reviewerLog.push({ who: "controleur", round: 1, verdict: "aanpassen", text: "Beter" });
  const html = duoDetail(duo, state);
  assert.match(html, /Model A werkt samen met Model B/);
  assert.equal((html.match(/class="duo-pane/g) || []).length, 2);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /Aanpassen/);
});

test("de privacyregel zegt eerlijk of tekst je pc verlaat", () => {
  assert.match(privacyLine({ worker: A, reviewer: L }), /verlaat je pc niet/);
  assert.match(privacyLine({ worker: A, reviewer: B }), /groq/);
});

test("de pagina toont het formulier als er nog geen sessie is en anders de sessie", () => {
  assert.match(duoView({ preferences: {} }, { loaded: false }, state), /AI's zoeken/);
  const data = { preferences: {} };
  addDuo(data, createDuo({ task: "Mijn taak", worker: A, reviewer: B }));
  assert.match(duoView(data, { loaded: true }, state), /Mijn taak/);
});
