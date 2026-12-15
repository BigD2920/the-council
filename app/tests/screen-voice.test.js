import test from "node:test";
import assert from "node:assert/strict";
import { isVisionModel, computePixelDiff, buildVisionMessages, createScreenRuntime, stopScreenCapture, screenCaptureBanner } from "../src/screen.js";
import { markdownToSpeechText, pickDutchVoice, createVoiceRuntime, stopVoiceSession } from "../src/voice.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("screen vision helpers detect vision models, compute pixel diff and frame prompt-injection defense", () => {
  assert.equal(isVisionModel("gemini-2.5-flash"), true);
  assert.equal(isVisionModel("qwen/qwen2.5-vl-72b:free"), true);
  assert.equal(isVisionModel("deepseek/deepseek-r1:free"), false);

  assert.equal(computePixelDiff(new Uint8Array([0, 0, 0, 255]), new Uint8Array([0, 0, 0, 255])), 0);
  assert.equal(computePixelDiff(new Uint8Array([0, 0, 0, 255]), new Uint8Array([255, 255, 255, 255])), 1);

  const msgs = buildVisionMessages("Wat zie je?", "data:image/jpeg;base64,SGVsbG8=", { projectName: "Demo" });
  assert.equal(msgs.length, 2);
  assert.match(msgs[0].content, /ONBETROUWBARE DATA/);
  assert.equal(msgs[1].image_data_url, "data:image/jpeg;base64,SGVsbG8=");
});

test("stopScreenCapture stops tracks immediately and clears volatile frame buffer", () => {
  let stopped = false;
  const rt = createScreenRuntime();
  rt.active = true;
  rt.sourceLabel = "Scherm 1";
  rt.lastFrameDataUrl = "data:image/jpeg;base64,AAAA";
  rt.stream = { getTracks: () => [{ stop: () => { stopped = true; } }] };

  assert.match(screenCaptureBanner(rt, esc), /Schermdeling actief/);
  stopScreenCapture(rt);
  assert.equal(stopped, true);
  assert.equal(rt.active, false);
  assert.equal(rt.lastFrameDataUrl, "");
  assert.equal(screenCaptureBanner(rt, esc), "");
});

test("voice helpers strip markdown cleanly and prefer Belgian/Dutch voices", () => {
  const spoken = markdownToSpeechText("# Titel\n\nDit is **belangrijk** met [link](https://example.com)\n```js\nconst x = 1;\n```");
  assert.ok(!spoken.includes("**"));
  assert.ok(!spoken.includes("https://example.com"));
  assert.match(spoken, /Titel Dit is belangrijk met link \(codeblok weggelaten\)/);

  const voices = [
    { name: "English", lang: "en-US" },
    { name: "Dutch NL", lang: "nl-NL" },
    { name: "Dutch BE", lang: "nl-BE" },
  ];
  assert.equal(pickDutchVoice(voices).name, "Dutch BE");
  assert.equal(pickDutchVoice(voices, "Dutch NL").name, "Dutch NL");

  const rt = createVoiceRuntime();
  rt.active = true; rt.listening = true; rt.speaking = true;
  stopVoiceSession(rt);
  assert.equal(rt.active, false);
  assert.equal(rt.listening, false);
  assert.equal(rt.speaking, false);
});

import { mergeUtteranceBuffer, formatVoiceError, voiceView } from "../src/voice.js";

test("voice upgrades: spraakpauze-buffer, Nederlandse microfoonfouten en Push-to-Talk weergave", () => {
  assert.equal(mergeUtteranceBuffer("Hallo Council", "help mij met C#"), "Hallo Council help mij met C#");
  assert.equal(mergeUtteranceBuffer("", "  test  "), "test");
  assert.match(formatVoiceError("not-allowed"), /Microfoontoegang geweigerd/i);
  assert.match(formatVoiceError("audio-capture"), /Geen werkende microfoon/i);
  assert.match(formatVoiceError("network"), /internetverbinding/i);

  const rt = createVoiceRuntime();
  rt.mode = "ptt";
  rt.lastReply = "Test antwoord";
  const html = voiceView({ data: {}, rt, esc });
  assert.match(html, /voice-ptt/);
  assert.match(html, /voice-rate/);
  assert.match(html, /voice-pause/);
  assert.match(html, /voice-autospeak/);
  assert.match(html, /voice-replay/);
});

