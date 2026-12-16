import test from "node:test";
import assert from "node:assert/strict";
import { isVisionModel, computePixelDiff, buildVisionMessages, createScreenRuntime, stopScreenCapture, setScreenCapturePaused, screenCaptureBanner } from "../src/screen.js";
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

test("screen pause disables capture tracks and resume re-enables them", () => {
  const rt = createScreenRuntime();
  let trackEnabled = true;
  rt.active = true;
  rt.stream = {
    getVideoTracks: () => [{ kind: "video", get enabled() { return trackEnabled; }, set enabled(value) { trackEnabled = value; } }],
  };

  assert.equal(setScreenCapturePaused(rt, true), true);
  assert.equal(rt.paused, true);
  assert.equal(trackEnabled, false, "paused capture must stop delivering screen frames");

  assert.equal(setScreenCapturePaused(rt, false), true);
  assert.equal(rt.paused, false);
  assert.equal(trackEnabled, true, "resuming must restore capture track delivery");
});

test("screen pause fails safely when no live capture track exists", () => {
  const rt = createScreenRuntime();
  rt.active = true;
  rt.stream = { getVideoTracks: () => [] };
  assert.equal(setScreenCapturePaused(rt, true), false);
  assert.equal(rt.paused, false);
});

test("screen pause ignores ended tracks and uses the getTracks fallback", () => {
  const rt = createScreenRuntime();
  let enabled = true;
  rt.active = true;
  rt.stream = {
    getTracks: () => [
      { kind: "audio", enabled: true },
      { kind: "video", readyState: "ended", enabled: true },
      { kind: "video", readyState: "live", get enabled() { return enabled; }, set enabled(value) { enabled = value; } },
    ],
  };
  assert.equal(setScreenCapturePaused(rt, true), true);
  assert.equal(enabled, false);
  assert.equal(rt.paused, true);
});

test("screen pause rolls back partial track changes when a track rejects the toggle", () => {
  const rt = createScreenRuntime();
  let firstEnabled = true;
  const first = { get enabled() { return firstEnabled; }, set enabled(value) { firstEnabled = value; } };
  const second = { get enabled() { return true; }, set enabled(_value) { throw new Error("track unavailable"); } };
  rt.active = true;
  rt.stream = { getVideoTracks: () => [first, second] };
  assert.equal(setScreenCapturePaused(rt, true), false);
  assert.equal(firstEnabled, true, "earlier tracks must be restored after a partial failure");
  assert.equal(rt.paused, false, "UI state must not claim a partial pause succeeded");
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
  assert.match(html, /role="meter"/);
  assert.match(html, /voice-meter-fill/);
  assert.match(html, /Spatie/i);
});

import { computeMicLevel, shouldTriggerSpacePtt, stopMicMeter } from "../src/voice.js";

test("voice microfoon-niveaumeter & Spatiebalk Push-to-Talk sneltoets", () => {
  // Stilte (alle samples op middenlijn 128) => 0.
  assert.equal(computeMicLevel(new Uint8Array(64).fill(128)), 0);
  assert.equal(computeMicLevel(null), 0);
  // Spraaksignaal rond 128 => duidelijke uitslag tussen 1 en 100.
  const speech = new Uint8Array(64);
  for (let i = 0; i < speech.length; i++) speech[i] = i % 2 === 0 ? 158 : 98;
  const lvl = computeMicLevel(speech);
  assert.ok(lvl > 20 && lvl <= 100, `verwachte spraakniveau 20..100, kreeg ${lvl}`);
  // Volle uitslag blijft begrensd op 100.
  assert.equal(computeMicLevel(new Uint8Array(32).fill(255)), 100);

  // Spatiebalk PTT: alleen actief in ptt-modus en buiten tekstvelden.
  const rt = createVoiceRuntime();
  rt.mode = "ptt";
  assert.equal(shouldTriggerSpacePtt({ code: "Space", key: " ", target: { tagName: "BODY" } }, rt), true);
  assert.equal(shouldTriggerSpacePtt({ code: "Space", key: " ", repeat: true, target: { tagName: "BODY" } }, rt), false);
  assert.equal(shouldTriggerSpacePtt({ code: "Space", key: " ", target: { tagName: "TEXTAREA" } }, rt), false);
  assert.equal(shouldTriggerSpacePtt({ code: "Space", key: " ", target: { tagName: "INPUT" } }, rt), false);
  assert.equal(shouldTriggerSpacePtt({ code: "Space", key: " ", target: { tagName: "DIV", isContentEditable: true } }, rt), false);
  rt.mode = "handsfree";
  assert.equal(shouldTriggerSpacePtt({ code: "Space", key: " ", target: { tagName: "BODY" } }, rt), false);

  // stopVoiceSession / stopMicMeter stopt MediaStream tracks, sluit AudioContext en reset niveau.
  let trackStopped = false;
  let ctxClosed = false;
  rt.active = true;
  rt.micLevel = 68;
  rt.meterStream = { getTracks: () => [{ stop: () => { trackStopped = true; } }] };
  rt.meterCtx = { close: () => { ctxClosed = true; } };
  stopMicMeter(rt);
  assert.equal(trackStopped, true);
  assert.equal(ctxClosed, true);
  assert.equal(rt.micLevel, 0);
  assert.equal(rt.meterStream, null);
  assert.equal(rt.meterCtx, null);
});

import { splitSpeechSentences, ensureVoicePrefs, saveVoicePrefs, syncVoicePrefsToRuntime, formatTranscriptMarkdown, speakText, cancelSpeech } from "../src/voice.js";

test("voice zin-voor-zin voorleesrij, barge-in annuleren, persistente voorkeuren & transcript-export", () => {
  const chunks = splitSpeechSentences("Eerste zin over Whisper AI. Tweede zin die heel lang is en daarom netjes op woordgrenzen gesplitst moet worden zodat Windows WebView2 en Android Chrome nooit halverwege afbreken!", 70);
  assert.ok(chunks.length >= 3);
  assert.equal(chunks[0], "Eerste zin over Whisper AI.");
  assert.ok(chunks.every(c => c.length <= 70));

  // Simuleer SpeechSynthesis + SpeechSynthesisUtterance voor zin-voor-zin wachtrij en barge-in
  const spoken = [];
  const origSynth = globalThis.speechSynthesis;
  const origUtter = globalThis.SpeechSynthesisUtterance;
  try {
    globalThis.SpeechSynthesisUtterance = class FakeUtter {
      constructor(t) { this.text = t; }
    };
    globalThis.speechSynthesis = {
      getVoices: () => [{ name: "Belgian", lang: "nl-BE" }],
      cancel() {},
      speak(u) { spoken.push(u); },
    };
    const rt = createVoiceRuntime();
    speakText(rt, "Zin een. Zin twee. Zin drie.");
    assert.equal(spoken.length, 1);
    assert.equal(spoken[0].text, "Zin een.");
    spoken[0].onend();
    assert.equal(spoken.length, 2);
    assert.equal(spoken[1].text, "Zin twee.");
    // Barge-in: annuleert wachtrij zodat zin drie NIET meer wordt gestart
    cancelSpeech(rt);
    spoken[1].onend();
    assert.equal(spoken.length, 2);
    assert.equal(rt.speaking, false);
  } finally {
    globalThis.speechSynthesis = origSynth;
    globalThis.SpeechSynthesisUtterance = origUtter;
  }

  // Persistente voorkeuren (synchroniseren mee over PC/laptop/gsm)
  const data = {};
  const rtA = createVoiceRuntime();
  rtA.mode = "ptt";
  rtA.rate = 1.15;
  rtA.pauseMs = 1200;
  rtA.lang = "nl-NL";
  rtA.voiceName = "Dutch NL";
  saveVoicePrefs(data, rtA);
  assert.equal(ensureVoicePrefs(data).mode, "ptt");
  const rtB = createVoiceRuntime();
  syncVoicePrefsToRuntime(data, rtB);
  assert.equal(rtB.mode, "ptt");
  assert.equal(rtB.rate, 1.15);
  assert.equal(rtB.pauseMs, 1200);
  assert.equal(rtB.lang, "nl-NL");
  assert.equal(rtB.voiceName, "Dutch NL");

  // Cross-device fallback: als een gesyncte desktopstem niet op Android bestaat, valt pickDutchVoice terug op de lokale nl-BE/nl stem
  const androidVoices = [{ name: "Android EN", lang: "en-US" }, { name: "Android BE", lang: "nl-BE" }];
  assert.equal(pickDutchVoice(androidVoices, rtB.voiceName).name, "Android BE");

  // Transcript export + UI knoppen
  const md = formatTranscriptMarkdown([
    { at: "14:02", who: "The Council", text: "Antwoord", meta: "Top-3 Voice" },
    { at: "14:01", who: "Jij", text: "Vraag" },
  ]);
  assert.match(md, /^\*\*Jij\*\* \(14:01\):\nVraag\n\n\*\*The Council\*\*/);
  const html = voiceView({ data, rt: rtB, esc });
  assert.match(html, /voice-copy-transcript/);
  assert.match(html, /voice-clear-transcript/);
});


