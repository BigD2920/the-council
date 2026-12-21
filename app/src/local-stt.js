// Lokale spraak-naar-tekst (whisper.cpp): de pure, testbare kern.
// De microfoon levert Float32-samples; whisper wil een 16 kHz mono 16-bit WAV.
// De native whisper-cli sidecar wordt apart aangesloten (zie KWALITEITSROADMAP).

export const WHISPER_SAMPLE_RATE = 16000;

/** Verlaagt de samplefrequentie naar 16 kHz door blokjes te middelen. */
export function downsampleTo16k(samples, inputRate) {
  const rate = Number(inputRate) || WHISPER_SAMPLE_RATE;
  const input = samples instanceof Float32Array ? samples : Float32Array.from(samples || []);
  if (rate <= WHISPER_SAMPLE_RATE) return input;
  const factor = rate / WHISPER_SAMPLE_RATE;
  const outLength = Math.floor(input.length / factor);
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * factor);
    const end = Math.min(input.length, Math.floor((i + 1) * factor));
    let sum = 0;
    for (let j = start; j < end; j++) sum += input[j];
    out[i] = end > start ? sum / (end - start) : 0;
  }
  return out;
}

/** Maakt een 16-bit mono WAV (als bytes) van Float32-samples. */
export function encodeWav(samples, sampleRate = WHISPER_SAMPLE_RATE) {
  const pcm = samples instanceof Float32Array ? samples : Float32Array.from(samples || []);
  const rate = Math.max(1, Math.round(Number(sampleRate) || WHISPER_SAMPLE_RATE));
  const dataSize = pcm.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const write = (offset, text) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)); };
  write(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);      // fmt-blokgrootte
  view.setUint16(20, 1, true);       // PCM
  view.setUint16(22, 1, true);       // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true); // bytes per seconde
  view.setUint16(32, 2, true);       // bytes per sample
  view.setUint16(34, 16, true);      // bits per sample
  write(36, "data");
  view.setUint32(40, dataSize, true);
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(buffer);
}

/** Haalt de leesbare tekst uit whisper-cli-uitvoer (tijden en markers eruit). */
export function parseWhisperOutput(output) {
  const lines = String(output ?? "").split(/\r?\n/);
  const text = [];
  for (const line of lines) {
    const stripped = line
      .replace(/^\s*\[\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[.,]\d{3}\]\s*/, "")
      .replace(/\bwhisper_\w+.*$/, "")
      .trim();
    if (!stripped) continue;
    if (/^(whisper_print_timings|system_info|ggml_|error:|main:)/i.test(stripped)) continue;
    text.push(stripped);
  }
  return text.join(" ").replace(/\s+/g, " ").trim();
}

/** Eén opname klaarzetten: 16 kHz maken en als WAV-bytes teruggeven. */
export function prepareAudio(samples, inputRate) {
  const pcm16k = downsampleTo16k(samples, inputRate);
  return { wav: encodeWav(pcm16k, WHISPER_SAMPLE_RATE), seconds: pcm16k.length / WHISPER_SAMPLE_RATE };
}
