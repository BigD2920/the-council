import test from "node:test";
import assert from "node:assert/strict";
import { downsampleTo16k, encodeWav, parseWhisperOutput, prepareAudio, WHISPER_SAMPLE_RATE } from "../src/local-stt.js";

test("downsamplen naar 16 kHz middelt blokjes", () => {
  const samples = new Float32Array(48000).fill(0.5);
  const out = downsampleTo16k(samples, 48000);
  assert.equal(out.length, WHISPER_SAMPLE_RATE);
  assert.ok(Math.abs(out[0] - 0.5) < 1e-6);
  assert.equal(downsampleTo16k(samples, 16000).length, 48000, "onder 16 kHz verandert niets");
  assert.equal(downsampleTo16k(null, 48000).length, 0);
});

test("encodeWav schrijft een geldige 16-bit mono WAV-kop", () => {
  const wav = encodeWav(new Float32Array([0, 0.5, -0.5, 1, -1]), 16000);
  const view = new DataView(wav.buffer);
  const ascii = (offset, length) => String.fromCharCode(...wav.slice(offset, offset + length));
  assert.equal(ascii(0, 4), "RIFF");
  assert.equal(ascii(8, 4), "WAVE");
  assert.equal(ascii(36, 4), "data");
  assert.equal(view.getUint16(22, true), 1, "mono");
  assert.equal(view.getUint32(24, true), 16000);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint32(40, true), 10);
  assert.equal(wav.length, 54);
  assert.equal(view.getInt16(44, true), 0);
  assert.equal(view.getInt16(46, true), 16383);
  assert.equal(view.getInt16(48, true), -16384);
});

test("encodeWav klemt waarden buiten -1..1", () => {
  const view = new DataView(encodeWav(new Float32Array([5, -5])).buffer);
  assert.equal(view.getInt16(44, true), 32767);
  assert.equal(view.getInt16(46, true), -32768);
});

test("parseWhisperOutput haalt tijden en ruis weg", () => {
  const raw = "[00:00:00.000 --> 00:00:02.000]  Hallo wereld.\n[00:00:02.000 --> 00:00:04.000]  Dit is een test.\nwhisper_print_timings: total time = 100 ms\nerror: iets kapot";
  assert.equal(parseWhisperOutput(raw), "Hallo wereld. Dit is een test.");
  assert.equal(parseWhisperOutput(""), "");
  assert.equal(parseWhisperOutput(null), "");
});

test("prepareAudio levert WAV-bytes en de duur in seconden", () => {
  const { wav, seconds } = prepareAudio(new Float32Array(32000), 32000);
  assert.equal(wav.length, 44 + 16000 * 2);
  assert.equal(seconds, 1);
});
