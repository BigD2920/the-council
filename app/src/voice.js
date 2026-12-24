// Council Voice — Nederlandse spraakchat met Top-3 samenwerkende Voice-specialisten
// (1 actieve sprekende stem + constante onderlinge foutencontrole en verbetering op de achtergrond,
// Hands-free met stilte-pauze óf Push-to-Talk voor pc & gsm, barge-in/onderbreken,
// spreektempo, auto-voorlezen, microfoonkeuze, mute, live transcript). Microfoon blijft strikt UIT tot klik.
import { ensureCouncilPrefs } from "./council-round.js";
import { renderMarkdown } from "./chat-render.js";
import { isSubmitEnter } from "./a11y.js";
import { makeAsk } from "./council-chat.js";
import { refreshConnections } from "./connections.js";
import { ensureSpecialistTeams, runSpecialistCollaboration, entryLabel, SLOT_ROLES } from "./specialist-teams.js";
import { prepareAudio, parseWhisperOutput } from "./local-stt.js";
import { listen } from "@tauri-apps/api/event";

export const VOICE_RATES = [
  { value: 0.85, label: "0,85× (rustig)" },
  { value: 1.0, label: "1,0× (normaal)" },
  { value: 1.15, label: "1,15× (vlot)" },
  { value: 1.3, label: "1,3× (snel)" },
];

export const PAUSE_OPTIONS = [
  { value: 0, label: "Direct versturen" },
  { value: 700, label: "0,7 s pauze (vlot)" },
  { value: 1200, label: "1,2 s pauze (natuurlijk)" },
  { value: 1800, label: "1,8 s pauze (rustig nadenken)" },
];

export function markdownToSpeechText(markdown) {
  return String(markdown ?? "")
    .replace(/```[\s\S]*?```/g, " (codeblok weggelaten) ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~>#|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function pickDutchVoice(voices, preferredName = "") {
  if (!Array.isArray(voices) || !voices.length) return null;
  if (preferredName) {
    const exact = voices.find(v => v.name === preferredName);
    if (exact) return exact;
  }
  return (
    voices.find(v => /^nl-BE/i.test(v.lang)) ||
    voices.find(v => /^nl/i.test(v.lang)) ||
    voices[0]
  );
}

/** Haalt een bewaarde zin eruit nadat een lopend antwoord klaar is. */
export function takeQueuedUtterance(rt) {
  if (!rt) return "";
  const queued = String(rt.pendingUtterance || "").trim();
  rt.pendingUtterance = "";
  return queued;
}

/** Voegt opeenvolgende spraakfragmenten netjes samen voordat de stilte-timer ze verstuurt. */
export function mergeUtteranceBuffer(pending, next) {
  const a = String(pending || "").trim();
  const b = String(next || "").trim();
  if (!a) return b;
  if (!b) return a;
  return `${a} ${b}`.replace(/\s+/g, " ").trim();
}

/** Vertaalt Web Speech API foutcodes naar duidelijke Nederlandse actie-uitleg (pc & gsm). */
export function formatVoiceError(code) {
  switch (String(code || "")) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microfoontoegang geweigerd. Sta de microfoon toe in Windows/Android-instellingen of gebruik het tekstvak hieronder.";
    case "audio-capture":
      return "Geen werkende microfoon gevonden. Controleer of je headset of gsm-microfoon actief is.";
    case "network":
      return "Spraakherkenning kon de spraakdienst niet bereiken. Controleer je internetverbinding of typ je bericht hieronder.";
    default:
      return "Microfoon/spraakfout: " + String(code || "onbekend");
  }
}

/** Berekent een genormaliseerd microfoonniveau (0..100) uit Web Audio time-domain samples (128 = stilte). */
export function computeMicLevel(samples) {
  if (!samples || !samples.length) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const centered = (samples[i] - 128) / 128;
    sumSq += centered * centered;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  // Schaal spraakvolume (typisch 0.02..0.35 RMS) prettig zichtbaar naar 0..100.
  return Math.min(100, Math.max(0, Math.round(rms * 320)));
}

/** Controleert of Spatiebalk als Push-to-Talk sneltoets mag vuren (nooit tijdens typen in invoervelden). */
export function shouldTriggerSpacePtt(event, rt) {
  if (!event || !rt) return false;
  if (rt.mode !== "ptt" || rt.busy) return false;
  const isSpace = event.code === "Space" || event.key === " ";
  if (!isSpace || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return false;
  const target = event.target;
  const tag = String(target?.tagName || "").toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return false;
  return true;
}

/** Splitst lange voorleestekst op natuurlijke zinsgrenzen (voorkomt WebView2/Android TTS-afbrekingen en versnelt start). */
export function splitSpeechSentences(text, maxChunk = 220) {
  const clean = markdownToSpeechText(text).slice(0, 3000);
  if (!clean) return [];
  const rawSentences = clean.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
  const chunks = [];
  for (const s of rawSentences) {
    if (s.length <= maxChunk) {
      chunks.push(s);
      continue;
    }
    const words = s.split(/\s+/);
    let cur = "";
    for (const w of words) {
      if (!cur) cur = w;
      else if (cur.length + 1 + w.length <= maxChunk) cur += " " + w;
      else { chunks.push(cur); cur = w; }
    }
    if (cur) chunks.push(cur);
  }
  return chunks;
}

/** Normaliseert opgeslagen spraakvoorkeuren (synchroniseren mee tussen PC, laptop en gsm). */
export function ensureVoicePrefs(data) {
  data.preferences ??= {};
  const v = data.preferences.voice && typeof data.preferences.voice === "object" && !Array.isArray(data.preferences.voice)
    ? data.preferences.voice
    : (data.preferences.voice = {});
  v.mode = v.mode === "ptt" ? "ptt" : "handsfree";
  v.pauseMs = PAUSE_OPTIONS.some(p => p.value === Number(v.pauseMs)) ? Number(v.pauseMs) : 700;
  const rawRate = v.rate === "" || v.rate === null || v.rate === undefined ? NaN : Number(v.rate);
  v.rate = Number.isFinite(rawRate) ? Math.max(0.7, Math.min(1.5, rawRate)) : 1.0;
  v.autoSpeak = v.autoSpeak !== false;
  v.lang = ["nl-BE", "nl-NL", "en-US"].includes(v.lang) ? v.lang : "nl-BE";
  v.voiceName = typeof v.voiceName === "string" ? v.voiceName.slice(0, 120) : "";
  return v;
}

export function syncVoicePrefsToRuntime(data, rt) {
  if (!data || !rt || rt._prefsLoaded) return;
  const v = ensureVoicePrefs(data);
  rt.mode = v.mode;
  rt.pauseMs = v.pauseMs;
  rt.rate = v.rate;
  rt.autoSpeak = v.autoSpeak;
  rt.lang = v.lang;
  rt.voiceName = v.voiceName;
  rt._prefsLoaded = true;
}

export function saveVoicePrefs(data, rt) {
  if (!data || !rt) return;
  const v = ensureVoicePrefs(data);
  v.mode = rt.mode === "ptt" ? "ptt" : "handsfree";
  v.pauseMs = Number(rt.pauseMs) || 0;
  v.rate = Math.max(0.7, Math.min(1.5, Number(rt.rate) || 1.0));
  v.autoSpeak = rt.autoSpeak !== false;
  v.lang = ["nl-BE", "nl-NL", "en-US"].includes(rt.lang) ? rt.lang : "nl-BE";
  v.voiceName = String(rt.voiceName || "").slice(0, 120);
}

/** Formatteert het live spraakgesprek chronologisch als leesbare Markdown-tekst om te kopiëren. */
/** Wat er met de verstane tekst gaat gebeuren, in gewone taal (voor de bevestigingskaart). */
export function plannedVoiceAction(text) {
  const t = String(text || "").trim();
  if (/^\/(bouw|taak)/i.test(t)) return "een zelfwerk-taak starten";
  if (/^(maak|bouw|fix|verwijder|installeer|update|zet|open|zoek)\b/i.test(t)) return "dit uitvoeren via The Council";
  return "dit als vraag aan het Voice-team sturen";
}

export function formatTranscriptMarkdown(transcript = []) {
  if (!Array.isArray(transcript) || !transcript.length) return "";
  return [...transcript]
    .reverse()
    .map(t => `**${t.who || "Onbekend"}** (${t.at || ""}${t.meta ? ` · ${t.meta}` : ""}):\n${t.text || ""}`)
    .join("\n\n");
}

export function createVoiceRuntime() {
  return {
    active: false,
    listening: false,
    speaking: false,
    muted: false,
    mode: "handsfree", // "handsfree" | "ptt"
    pttHeld: false,
    autoSpeak: true,
    pauseMs: 700,
    pendingUtterance: "",
    pauseTimer: null,
    lang: "nl-BE",
    voiceName: "",
    deviceId: "",
    devices: [],
    rate: 1.0,
    interim: "",
    status: "Microfoon staat uit.",
    error: "",
    transcript: [],
    pendingConfirm: "", // verstaan maar nog niet bevestigd ("Zonder Ja gebeurt er niets")
    localStt: null,     // status van whisper.cpp (binary + model)
    localBusy: false,   // opnemen of transcriberen bezig
    installProgress: "",
    lastReply: "",
    recognition: null,
    draftText: "",
    busy: false,
    micLevel: 0,
    meterStream: null,
    meterCtx: null,
    meterRaf: 0,
    _keyCleanup: null,
    _speakSeq: 0,
    _prefsLoaded: false,
  };
}

export function cancelSpeech(rt) {
  rt._speakSeq = (rt._speakSeq || 0) + 1;
  try { window.speechSynthesis?.cancel(); } catch { /* noop */ }
  rt.speaking = false;
}

export function clearPauseTimer(rt) {
  if (rt.pauseTimer) {
    clearTimeout(rt.pauseTimer);
    rt.pauseTimer = null;
  }
}

export function stopMicMeter(rt) {
  if (!rt) return;
  if (rt.meterRaf && typeof globalThis.cancelAnimationFrame === "function") {
    try { globalThis.cancelAnimationFrame(rt.meterRaf); } catch { /* noop */ }
  }
  rt.meterRaf = 0;
  if (rt.meterStream) {
    try { rt.meterStream.getTracks?.().forEach(t => t.stop()); } catch { /* noop */ }
    rt.meterStream = null;
  }
  if (rt.meterCtx) {
    try { rt.meterCtx.close?.(); } catch { /* noop */ }
    rt.meterCtx = null;
  }
  rt.micLevel = 0;
}

export async function startMicMeter(rt, onLevel = () => {}) {
  stopMicMeter(rt);
  const gUM = globalThis.navigator?.mediaDevices?.getUserMedia?.bind(globalThis.navigator.mediaDevices);
  const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (typeof gUM !== "function" || typeof AudioCtx !== "function") return false;
  try {
    const audioConstraint = rt.deviceId ? { deviceId: { ideal: rt.deviceId }, echoCancellation: true, noiseSuppression: true } : { echoCancellation: true, noiseSuppression: true };
    const stream = await gUM({ audio: audioConstraint });
    if (!rt.active) {
      stream.getTracks?.().forEach(t => t.stop());
      return false;
    }
    const ctx = new AudioCtx();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    src.connect(analyser);
    const samples = new Uint8Array(analyser.frequencyBinCount);
    rt.meterStream = stream;
    rt.meterCtx = ctx;
    const tick = () => {
      if (!rt.active || !rt.meterCtx) {
        rt.micLevel = 0;
        onLevel(0);
        return;
      }
      if (rt.muted) {
        rt.micLevel = 0;
        onLevel(0);
      } else {
        analyser.getByteTimeDomainData(samples);
        const level = computeMicLevel(samples);
        rt.micLevel = level;
        onLevel(level);
      }
      if (typeof globalThis.requestAnimationFrame === "function") {
        rt.meterRaf = globalThis.requestAnimationFrame(tick);
      }
    };
    tick();
    return true;
  } catch {
    // Microfoonmeter is optionele visuele feedback; spraakherkenning blijft gewoon werken.
    return false;
  }
}

export function stopVoiceSession(rt) {
  rt.active = false;
  rt.listening = false;
  rt.pttHeld = false;
  rt.interim = "";
  rt.pendingUtterance = "";
  clearPauseTimer(rt);
  stopMicMeter(rt);
  if (rt.recognition) {
    try { rt.recognition.onend = null; rt.recognition.stop(); } catch { /* noop */ }
    rt.recognition = null;
  }
  cancelSpeech(rt);
  rt.status = "Microfoon staat uit.";
}

export function speakText(rt, text, onStateChange = () => {}) {
  const synth = globalThis.speechSynthesis;
  const Utter = globalThis.SpeechSynthesisUtterance;
  if (!synth || typeof Utter !== "function" || !text) return;
  cancelSpeech(rt); // Nooit twee stemmen tegelijk laten spreken
  const chunks = splitSpeechSentences(text);
  if (!chunks.length) return;
  const seq = ++rt._speakSeq;
  const voice = pickDutchVoice(synth.getVoices?.() || [], rt.voiceName);
  const lang = voice?.lang || rt.lang || "nl-BE";
  const rate = Math.max(0.7, Math.min(1.5, Number(rt.rate) || 1.0));
  rt.speaking = true;

  const speakAt = idx => {
    if (rt._speakSeq !== seq || idx >= chunks.length) {
      if (rt._speakSeq === seq) {
        rt.speaking = false;
        onStateChange();
      }
      return;
    }
    const utter = new Utter(chunks[idx]);
    if (voice) utter.voice = voice;
    utter.lang = lang;
    utter.rate = rate;
    utter.onstart = () => {
      if (rt._speakSeq !== seq) return;
      rt.speaking = true;
      if (idx === 0) onStateChange();
    };
    utter.onend = () => speakAt(idx + 1);
    utter.onerror = () => {
      if (rt._speakSeq !== seq) return;
      rt.speaking = false;
      onStateChange();
    };
    synth.speak(utter);
  };
  speakAt(0);
}

function recognitionCtor() {
  return globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null;
}

export function voiceView({ data, rt, esc }) {
  const prefs = ensureCouncilPrefs(data);
  const voiceTeam = ensureSpecialistTeams(data).voice;
  const hasStt = !!recognitionCtor();
  const hasTts = typeof globalThis.speechSynthesis !== "undefined";
  const voices = hasTts ? (globalThis.speechSynthesis.getVoices?.() || []) : [];
  const dutchVoices = voices.filter(v => /^nl/i.test(v.lang));
  const shownVoices = dutchVoices.length ? dutchVoices : voices.slice(0, 12);
  const livePreview = mergeUtteranceBuffer(rt.pendingUtterance, rt.interim);

  const local = rt.localStt;
  const localCard = `<div class="panel">
  <div class="paneltitle"><h3>Lokale spraakherkenning (whisper.cpp)</h3><span class="pill ${local?.ready ? "conn-ok" : ""}">${local ? (local.ready ? "geïnstalleerd" : "niet geïnstalleerd") : "controleren…"}</span></div>
  ${local?.ready
    ? `<div class="conn-row"><button class="primary" id="stt-record" ${rt.localBusy ? "disabled" : ""}>🎙️ Neem op met lokale AI</button><button id="stt-stop" ${rt.localBusy ? "" : "disabled"}>■ Stop en herken</button><small>${esc(rt.status)}</small></div>`
    : `<p class="obs-muted">Zet spraak lokaal om naar tekst, zonder cloud. De CLI en het model (±200 MB) worden één keer gedownload naar je app-map en met een controlegetal gecontroleerd.</p><div class="conn-row"><button class="primary" id="stt-install" ${rt.localBusy ? "disabled" : ""}>⬇ Installeer lokaal (±200 MB)</button><small>${esc(rt.installProgress)}</small></div>`}
</div>`;
  const teamHtml = voiceTeam.length
    ? `<div class="role-slots">${voiceTeam.map((m, i) => `<span class="pill conn-ok">${esc(SLOT_ROLES[i] || `#${i + 1}`)}: <b>${esc(entryLabel(m))}</b></span>`).join("")}</div>`
    : `<p class="obs-muted">Nog geen vast Top-3 Voice-team ingesteld — gebruikt je actieve ${prefs.chatMode === "council" ? "Council-ronde" : "lokale Ollama-model"}. Wijs je Top-3 Voice-specialisten toe bij <b>Council-leden</b> of <b>Kandidaten</b>.</p>`;

  return `<div class="intro">
  <div><h2>Council Voice (Top-3 team · Nederlands)</h2><p>Één consistente Nederlandse stem spreekt het antwoord uit (met Engelse vaktermen), terwijl je Top-3 Voice-specialisten elkaar op de achtergrond controleren op fouten en verbeteren.</p></div>
  <b class="pill ${rt.active ? (rt.muted ? "st-chair" : "st-busy") : ""}">${rt.active ? (rt.muted ? "● Gedempt" : rt.speaking ? "🔊 Spreekt" : rt.mode === "ptt" ? (rt.pttHeld ? "🎙️ Push-to-Talk actief" : "🎙️ Push-to-Talk klaar") : "🎙️ Luistert") : "○ Uitgeschakeld"}</b>
</div>
${rt.error ? `<div class="conn-result err"><p>${esc(rt.error)}</p></div>` : ""}
${rt.pendingConfirm ? `<div class="panel voice-confirm"><div class="paneltitle"><h3>Ik heb verstaan:</h3><span class="pill st-ask">wacht op jou</span></div><p class="voice-confirm-text">${esc(rt.pendingConfirm)}</p><small>Ik ga: ${esc(plannedVoiceAction(rt.pendingConfirm))}</small><div class="conn-row"><button class="primary" id="voice-confirm-yes">Ja</button><button id="voice-confirm-no">Nee</button><button id="voice-confirm-edit">Aanpassen</button></div></div>` : ""}
<div class="panel">
  <div class="paneltitle"><h3>🎙️ Actief Top-3 Voice-team (${voiceTeam.length}/3)</h3><button data-page="Council-leden">Beheer Top-3 rollen →</button></div>
  ${teamHtml}
</div>
<div class="panel">
  <div class="voice-controls">
    <div class="voice-orb small-voice-orb ${rt.active && !rt.muted ? "live" : ""}">${rt.speaking ? "🔊" : "◖"}</div>
    <div class="voice-meta">
      <b>${esc(rt.status)}</b>
      ${livePreview ? `<p class="voice-interim">“${esc(livePreview)}”</p>` : `<small>${hasStt ? "Spraakherkenning beschikbaar (Web Speech API, €0). Kies Hands-free met spraakpauze of Push-to-Talk (knop of Spatiebalk ingedrukt houden)." : "Spraakherkenning niet ondersteund in deze WebView; spraakuitvoer + typen werken wel. Realtime providers (Gemini Live / OpenAI Realtime) passen later in dezelfde adapter."}</small>`}
      <div class="voice-meter-wrap" role="meter" aria-label="Microfoonniveau" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Number(rt.micLevel) || 0)}" style="display:flex;align-items:center;gap:8px;margin-top:8px">
        <small class="obs-muted" style="min-width:74px">🎙️ Niveau</small>
        <div style="flex:1;height:7px;border-radius:999px;background:rgba(148,163,184,0.22);overflow:hidden">
          <div id="voice-meter-fill" style="height:100%;width:${Math.min(100, Math.max(0, Number(rt.micLevel) || 0))}%;background:linear-gradient(90deg,#22c55e,#38bdf8,#f59e0b);transition:width 0.08s linear"></div>
        </div>
        <small id="voice-meter-label" class="obs-muted" style="min-width:34px;text-align:right">${rt.active && !rt.muted ? `${Math.round(Number(rt.micLevel) || 0)}%` : "uit"}</small>
      </div>
      <div class="conn-row" style="margin-top:10px">
        ${rt.mode === "ptt"
          ? `<button class="primary" id="voice-ptt" ${!hasStt || rt.busy ? "disabled" : ""}>${rt.pttHeld ? "🎙️ Spreek nu… (loslaten om te versturen)" : "🎙️ Houd in of druk Spatie om te spreken"}</button>`
          : !rt.active
            ? `<button class="primary" id="voice-start" ${!hasStt ? "disabled title=\"Spraakherkenning niet beschikbaar\"" : ""}>● Start hands-free</button>`
            : `<button class="reject" id="voice-stop">■ Stop voicechat</button><button id="voice-mute">${rt.muted ? "🎙️ Dempen opheffen" : "🔇 Dempen"}</button>`}
        <button id="voice-interrupt" ${rt.speaking ? "" : "disabled"}>✋ Onderbreken (barge-in)</button>
        <button id="voice-replay" ${rt.lastReply && hasTts ? "" : "disabled"}>🔊 Herhaal antwoord</button>
        <button id="voice-devices-refresh">Microfoons zoeken</button>
      </div>
    </div>
  </div>
  <div class="conn-row" style="margin-top:14px">
    <label class="obs-check">Modus:
      <select id="voice-mode">
        <option value="handsfree" ${rt.mode === "handsfree" ? "selected" : ""}>Hands-free (automatische pauze)</option>
        <option value="ptt" ${rt.mode === "ptt" ? "selected" : ""}>Push-to-Talk (knop of Spatiebalk)</option>
      </select>
    </label>
    <label class="obs-check">Spraakpauze:
      <select id="voice-pause" ${rt.mode === "ptt" ? "disabled" : ""}>
        ${PAUSE_OPTIONS.map(p => `<option value="${p.value}" ${Number(rt.pauseMs) === p.value ? "selected" : ""}>${esc(p.label)}</option>`).join("")}
      </select>
    </label>
    <label class="obs-check">Tempo:
      <select id="voice-rate">
        ${VOICE_RATES.map(r => `<option value="${r.value}" ${Math.abs(Number(rt.rate) - r.value) < 0.01 ? "selected" : ""}>${esc(r.label)}</option>`).join("")}
      </select>
    </label>
    <label class="obs-check"><input type="checkbox" id="voice-autospeak" ${rt.autoSpeak !== false ? "checked" : ""}> Antwoorden automatisch voorlezen</label>
  </div>
  <div class="conn-row" style="margin-top:10px">
    <label class="obs-check">Taal:
      <select id="voice-lang">
        <option value="nl-BE" ${rt.lang === "nl-BE" ? "selected" : ""}>Nederlands (België)</option>
        <option value="nl-NL" ${rt.lang === "nl-NL" ? "selected" : ""}>Nederlands (Nederland)</option>
        <option value="en-US" ${rt.lang === "en-US" ? "selected" : ""}>English</option>
      </select>
    </label>
    <label class="obs-check">Stem:
      <select id="voice-select" ${shownVoices.length ? "" : "disabled"}>
        ${shownVoices.length ? shownVoices.map(v => `<option value="${esc(v.name)}" ${rt.voiceName === v.name ? "selected" : ""}>${esc(v.name)} (${esc(v.lang)})</option>`).join("") : `<option>Standaard systeemstem</option>`}
      </select>
    </label>
    <label class="obs-check">Microfoon:
      <select id="voice-device" ${rt.devices.length ? "" : "disabled"}>
        ${rt.devices.length ? rt.devices.map(d => `<option value="${esc(d.deviceId)}" ${rt.deviceId === d.deviceId ? "selected" : ""}>${esc(d.label || "Microfoon")}</option>`).join("") : `<option>Standaard microfoon</option>`}
      </select>
    </label>
  </div>
</div>
${localCard}
<div class="panel">
  <h3>Spreek of typ een voice-vraag</h3>
  <form id="voice-text-form" class="chat-compose" style="border:0;padding:8px 0 0;background:transparent">
    <textarea id="voice-text-input" rows="2" placeholder="Typ hier een bericht (Enter = versturen en voorlezen, Shift+Enter = nieuwe regel)…">${esc(rt.draftText)}</textarea>
    <div>
      <small>Geen audio-opname opgeslagen op schijf. Top-3 specialisten checken elkaar op fouten vóór het uitspreken.</small>
      <button class="primary" type="submit" ${rt.busy ? "disabled" : ""}>${rt.busy ? "Bezig…" : "Stuur en lees voor"}</button>
    </div>
  </form>
</div>
<div class="panel">
  <div class="paneltitle"><h3>Live transcript (${rt.transcript.length})</h3><div class="conn-row"><button id="voice-copy-transcript" ${rt.transcript.length ? "" : "disabled"}>📋 Kopieer gesprek</button><button class="reject" id="voice-clear-transcript" ${rt.transcript.length ? "" : "disabled"}>🗑️ Wis</button></div></div>
  <div class="activity-list">
    ${rt.transcript.length
      ? rt.transcript.map(t => `<article><small>${esc(t.at)} · ${esc(t.who)}${t.meta ? " · " + esc(t.meta) : ""}</small><div class="message-body">${t.who === "The Council" ? renderMarkdown(t.text, esc) : esc(t.text)}</div>${t.critique ? `<details class="council-details"><summary>🔍 Foutencontrole door Top-3 Voice-team (${esc(t.checker || "specialist")})</summary><div class="council-answer"><div class="message-body">${renderMarkdown(t.critique, esc)}</div></div></details>` : ""}</article>`).join("")
      : `<p class="obs-muted">Nog geen gesproken beurten in deze sessie.</p>`}
  </div>
</div>`;
}

export function bindVoice({ getData, rt, connectionRuntime, invoke, askAssistant, recordMetric, logMessage, addLog, save, rerender }) {
  const $ = s => document.querySelector(s);
  if (typeof getData === "function") {
    const d = getData();
    if (d?.preferences?.voice && !rt._prefsLoaded) syncVoicePrefsToRuntime(d, rt);
  }
  const persistPrefs = () => {
    if (typeof getData === "function") {
      saveVoicePrefs(getData(), rt);
      save?.();
    }
  };

  const sendUtterance = async (text, { bevestigd = false } = {}) => {
    const clean = String(text || "").trim();
    if (!clean) return;
    // Zonder expliciete bevestiging gebeurt er niets (PRO_ROADMAP A1).
    if (!bevestigd) {
      rt.pendingConfirm = clean;
      rt.status = "Ik wacht op jouw bevestiging";
      rerender();
      return;
    }
    rt.pendingConfirm = "";
    if (rt.busy) {
      // Bewaar een nieuwe zin tijdens een lopend antwoord in plaats van hem te verliezen.
      rt.pendingUtterance = mergeUtteranceBuffer(rt.pendingUtterance, clean);
      return;
    }
    clearPauseTimer(rt);
    rt.pendingUtterance = "";
    rt.interim = "";
    cancelSpeech(rt); // Barge-in
    rt.busy = true;
    rt.error = "";
    rt.status = "Top-3 Voice-team overlegt…";
    rt.transcript.unshift({ at: new Date().toLocaleTimeString("nl-BE"), who: "Jij", text: clean });
    rerender();
    try {
      const data = getData();
      const team = ensureSpecialistTeams(data).voice;
      let reply = "", critique = "", checker = "", meta = "";
      if (team.length >= 2 && invoke && connectionRuntime) {
        if (!connectionRuntime.loaded) await refreshConnections(connectionRuntime, invoke);
        const keys = Object.fromEntries(connectionRuntime.providers.map(p => [p.id, !!p.has_key]));
        const claudeAvail = !!connectionRuntime.cli.find(c => c.tool === "claude")?.available;
        const usable = team.filter(m => m.kind === "cli" ? claudeAvail : !!keys[m.provider]);
        if (usable.length >= 2) {
          const res = await runSpecialistCollaboration({
            roleId: "voice",
            question: clean,
            systemGuard:
              "Je bent lid van het Top-3 Voice-team van The Council. Antwoord vlot, natuurlijk en helder in gesproken Nederlands (Engelse vaktermen mogen) zonder overbodige opmaak, zodat het prettig klinkt als het wordt voorgelezen.",
            specialists: usable,
            ask: makeAsk(invoke),
            onProgress: s => { rt.status = s; rerender(); },
          });
          reply = res.final;
          critique = res.critique;
          checker = res.checker;
          const okCount = res.answers.filter(a => a.ok).length;
          meta = `Top-3 Voice (${okCount}/${res.answers.length} · 1 stem: ${res.synthesizer}${checker ? ` · controle: ${checker}` : ""})`;
          for (const a of res.answers) {
            recordMetric?.({ kind: "voice", provider: a.member.provider || "cli", model: a.member.model || "claude", ok: a.ok, ms: a.ms, error: a.error });
          }
          logMessage?.("user", `[Voice] ${clean}`);
          logMessage?.("assistant", reply);
          addLog?.(`Council Voice Top-3: ${okCount}/${res.answers.length} specialisten + foutencontrole`);
        }
      }
      if (!reply) {
        reply = await askAssistant(clean);
      }
      if (reply) {
        rt.lastReply = reply;
        rt.transcript.unshift({ at: new Date().toLocaleTimeString("nl-BE"), who: "The Council", text: reply, critique, checker, meta });
        if (rt.autoSpeak !== false) {
          rt.status = rt.active ? (rt.muted ? "Gedempt" : "Spreekt antwoord voor…") : "Antwoord voorgelezen.";
          speakText(rt, reply, () => {
            if (!rt.speaking && rt.active) rt.status = rt.muted ? "Gedempt" : "Luistert…";
            rerender();
          });
        } else {
          rt.status = rt.active ? "Antwoord klaar (voorlezen staat uit)." : "Antwoord ontvangen.";
        }
      }
    } catch (e) {
      rt.error = String(e?.message ?? e);
      rt.status = "Fout bij beantwoorden.";
    } finally {
      rt.busy = false;
      const queued = takeQueuedUtterance(rt);
      if (queued) sendUtterance(queued);
      else rerender();
    }
  };

  const scheduleSendBuffered = () => {
    clearPauseTimer(rt);
    const delay = Math.max(0, Number(rt.pauseMs) || 0);
    if (delay === 0) {
      const text = rt.pendingUtterance;
      if (text) sendUtterance(text);
      return;
    }
    rt.pauseTimer = setTimeout(() => {
      rt.pauseTimer = null;
      const text = rt.pendingUtterance;
      if (text && !rt.pttHeld) sendUtterance(text);
    }, delay);
  };

  const startRecognition = ({ ptt = false } = {}) => {
    const Ctor = recognitionCtor();
    if (!Ctor) { rt.error = "Spraakherkenning wordt niet ondersteund door deze WebView."; rerender(); return; }
    if (rt.recognition) {
      try { rt.recognition.onend = null; rt.recognition.stop(); } catch { /* noop */ }
      rt.recognition = null;
    }
    const rec = new Ctor();
    rec.lang = rt.lang || "nl-BE";
    rec.continuous = !ptt;
    rec.interimResults = true;
    rec.onstart = () => { rt.listening = true; rt.status = ptt ? "Push-to-Talk: spreek nu…" : "Luistert in " + rec.lang + "…"; rerender(); };
    rec.onspeechstart = () => { if (rt.speaking) { cancelSpeech(rt); rt.status = "Onderbroken — ik luister…"; rerender(); } };
    rec.onresult = event => {
      if (rt.muted) return;
      let interim = "", finalText = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) finalText += res[0].transcript + " ";
        else interim += res[0].transcript;
      }
      rt.interim = interim.trim();
      if (finalText.trim()) {
        rt.pendingUtterance = mergeUtteranceBuffer(rt.pendingUtterance, finalText.trim());
        rt.interim = "";
        if (!ptt) scheduleSendBuffered();
      }
      rerender();
    };
    rec.onerror = event => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      rt.error = formatVoiceError(event.error);
      rerender();
    };
    rec.onend = () => {
      rt.listening = false;
      if (ptt) {
        const spoken = mergeUtteranceBuffer(rt.pendingUtterance, rt.interim);
        rt.active = false;
        rt.pttHeld = false;
        stopMicMeter(rt);
        if (spoken) sendUtterance(spoken);
        else { rt.status = "Push-to-Talk klaar."; rerender(); }
        return;
      }
      if (rt.active && !rt.muted) {
        setTimeout(() => { if (rt.active && !rt.muted) try { rec.start(); } catch { /* noop */ } }, 350);
      }
    };
    rt.recognition = rec;
    rt.active = true;
    rt.muted = false;
    rt.pttHeld = ptt;
    rt.pendingUtterance = "";
    rt.interim = "";
    rt.error = "";
    const updateMeterDom = level => {
      const fill = document.querySelector("#voice-meter-fill");
      const lbl = document.querySelector("#voice-meter-label");
      const wrap = fill?.closest?.("[role='meter']");
      if (fill) fill.style.width = `${level}%`;
      if (lbl) lbl.textContent = rt.active && !rt.muted ? `${level}%` : "uit";
      if (wrap) wrap.setAttribute("aria-valuenow", String(level));
    };
    try {
      rec.start();
      startMicMeter(rt, updateMeterDom);
      addLog(ptt ? "Council Voice Push-to-Talk gestart" : "Council Voice gestart (" + rec.lang + ")");
    } catch (e) { stopVoiceSession(rt); rt.error = "Kon microfoon niet starten: " + String(e); }
    rerender();
  };

  const releasePtt = () => {
    if (!rt.pttHeld) return;
    rt.pttHeld = false;
    try { rt.recognition?.stop(); } catch { /* noop */ }
    rerender();
  };

  const start = $("#voice-start");
  if (start) start.onclick = () => startRecognition({ ptt: false });
  const stop = $("#voice-stop");
  if (stop) stop.onclick = () => { stopVoiceSession(rt); addLog("Council Voice gestopt"); rerender(); };
  const pttBtn = $("#voice-ptt");
  if (pttBtn) {
    pttBtn.onpointerdown = e => { e.preventDefault(); if (!rt.busy) startRecognition({ ptt: true }); };
    pttBtn.onpointerup = releasePtt;
    pttBtn.onpointercancel = releasePtt;
    pttBtn.onpointerleave = releasePtt;
  }
  if (typeof rt._keyCleanup === "function") {
    try { rt._keyCleanup(); } catch { /* noop */ }
    rt._keyCleanup = null;
  }
  if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
    const onKeyDown = e => {
      if (!document.querySelector("#voice-mode")) {
        rt._keyCleanup?.();
        rt._keyCleanup = null;
        return;
      }
      if (!shouldTriggerSpacePtt(e, rt)) return;
      e.preventDefault();
      if (!rt.pttHeld) startRecognition({ ptt: true });
    };
    const onKeyUp = e => {
      if ((e.code === "Space" || e.key === " ") && rt.pttHeld) {
        e.preventDefault();
        releasePtt();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    rt._keyCleanup = () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }
  const mute = $("#voice-mute");
  if (mute) mute.onclick = () => {
    rt.muted = !rt.muted;
    if (rt.muted) {
      rt.interim = "";
      clearPauseTimer(rt);
      rt.status = "Microfoon gedempt.";
      try { rt.recognition?.stop(); } catch { /* noop */ }
    } else {
      rt.status = "Luistert opnieuw…";
      try { rt.recognition?.start(); } catch { /* noop */ }
    }
    rerender();
  };
  const interrupt = $("#voice-interrupt");
  if (interrupt) interrupt.onclick = () => { cancelSpeech(rt); rt.status = rt.active ? "Onderbroken — ik luister…" : "Voorlezen gestopt."; rerender(); };
  const replay = $("#voice-replay");
  if (replay) replay.onclick = () => {
    if (!rt.lastReply) return;
    rt.status = "Herhaalt laatste antwoord…";
    speakText(rt, rt.lastReply, () => {
      if (!rt.speaking) rt.status = rt.active ? (rt.muted ? "Gedempt" : "Luistert…") : "Voorlezen klaar.";
      rerender();
    });
    rerender();
  };

  const devBtn = $("#voice-devices-refresh");
  if (devBtn) devBtn.onclick = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) { rt.error = "Apparaatlijst niet beschikbaar."; rerender(); return; }
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      rt.devices = list.filter(d => d.kind === "audioinput");
      if (!rt.deviceId && rt.devices[0]) rt.deviceId = rt.devices[0].deviceId;
      rt.error = "";
    } catch (e) { rt.error = "Microfoons ophalen mislukt: " + String(e); }
    rerender();
  };
  const modeSel = $("#voice-mode");
  if (modeSel) modeSel.onchange = () => { stopVoiceSession(rt); rt.mode = modeSel.value === "ptt" ? "ptt" : "handsfree"; rt.status = rt.mode === "ptt" ? "Push-to-Talk klaar." : "Microfoon staat uit."; persistPrefs(); rerender(); };
  const pauseSel = $("#voice-pause");
  if (pauseSel) pauseSel.onchange = () => { rt.pauseMs = Number(pauseSel.value) || 0; persistPrefs(); rerender(); };
  const rateSel = $("#voice-rate");
  if (rateSel) rateSel.onchange = () => { rt.rate = Number(rateSel.value) || 1.0; persistPrefs(); rerender(); };
  const autoSpeak = $("#voice-autospeak");
  if (autoSpeak) autoSpeak.onchange = () => { rt.autoSpeak = autoSpeak.checked; if (!rt.autoSpeak) cancelSpeech(rt); persistPrefs(); rerender(); };
  const lang = $("#voice-lang");
  if (lang) lang.onchange = () => { rt.lang = lang.value; persistPrefs(); if (rt.active && rt.mode === "handsfree") { stopVoiceSession(rt); startRecognition({ ptt: false }); } else rerender(); };
  const vSel = $("#voice-select");
  if (vSel) vSel.onchange = () => { rt.voiceName = vSel.value; persistPrefs(); };
  const dSel = $("#voice-device");
  if (dSel) dSel.onchange = () => { rt.deviceId = dSel.value; };

  const copyBtn = $("#voice-copy-transcript");
  if (copyBtn) copyBtn.onclick = async () => {
    const md = formatTranscriptMarkdown(rt.transcript);
    if (!md) return;
    if (typeof navigator?.clipboard?.writeText !== "function") {
      rt.error = "Klembord is niet beschikbaar in deze omgeving.";
      rerender();
      return;
    }
    try {
      await navigator.clipboard.writeText(md);
      rt.error = "";
      rt.status = "Spraakgesprek gekopieerd naar klembord.";
    } catch {
      rt.error = "Kopiëren naar klembord mislukt.";
    }
    rerender();
  };
  const clearBtn = $("#voice-clear-transcript");
  if (clearBtn) clearBtn.onclick = () => {
    rt.transcript = [];
    rt.lastReply = "";
    rt.status = "Spraakgesprek gewist.";
    rerender();
  };

  const draft = $("#voice-text-input");
  if (draft) {
    draft.oninput = () => { rt.draftText = draft.value; };
    draft.onkeydown = e => {
      if (isSubmitEnter(e)) {
        e.preventDefault();
        $("#voice-text-form")?.requestSubmit();
      }
    };
  }
  const form = $("#voice-text-form");
  if (form) form.onsubmit = async e => {
    e.preventDefault();
    const text = (rt.draftText || "").trim();
    if (!text) return;
    rt.draftText = "";
    await sendUtterance(text);
  };
  // Bevestigingskaart: pas na "Ja" gaat de verstane tekst naar het Voice-team.
  const confirmYes = $("#voice-confirm-yes");
  if (confirmYes) confirmYes.onclick = () => {
    const text = rt.pendingConfirm || "";
    rt.pendingConfirm = "";
    if (text) sendUtterance(text, { bevestigd: true });
    else rerender();
  };
  const confirmNo = $("#voice-confirm-no");
  if (confirmNo) confirmNo.onclick = () => { rt.pendingConfirm = ""; rt.status = "Geannuleerd."; rerender(); };
  const confirmEdit = $("#voice-confirm-edit");
  if (confirmEdit) confirmEdit.onclick = () => {
    rt.draftText = rt.pendingConfirm || "";
    rt.pendingConfirm = "";
    rt.status = "Pas je tekst aan en verstuur.";
    rerender();
  };

  // Lokale spraakherkenning met whisper.cpp (geen cloud).
  if (!rt.localStt && invoke) invoke("stt_status").then(s => { rt.localStt = s; rerender(); }).catch(e => { rt.localStt = { ready: false, error: String(e?.message ?? e) }; rerender(); });
  const sttInstall = $("#stt-install");
  if (sttInstall) sttInstall.onclick = async () => {
    rt.localBusy = true; rt.installProgress = "Voorbereiden…"; rt.error = ""; rerender();
    const unlisten = await listen("stt-progress", event => {
      const p = event.payload || {};
      const mb = n => (Number(n) / 1048576).toFixed(1);
      rt.installProgress = p.total ? `${p.label}: ${mb(p.downloaded)} / ${mb(p.total)} MB` : `${p.label}: ${mb(p.downloaded)} MB`;
      rerender();
    }).catch(() => null);
    try { rt.localStt = await invoke("stt_prepare"); rt.installProgress = "Klaar."; }
    catch (e) { rt.error = String(e?.message ?? e); rt.installProgress = ""; }
    if (typeof unlisten === "function") unlisten();
    rt.localBusy = false; rerender();
  };
  let recorder = null;
  const sttRecord = $("#stt-record");
  if (sttRecord) sttRecord.onclick = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const node = ctx.createScriptProcessor(4096, 1, 1);
      const chunks = [];
      node.onaudioprocess = e => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      source.connect(node); node.connect(ctx.destination);
      recorder = { stream, ctx, node, chunks };
      rt.localBusy = true; rt.status = "Opnemen… klik op Stop en herken"; rerender();
    } catch (e) { rt.error = "Microfoon kon niet starten: " + String(e?.message ?? e); rerender(); }
  };
  const sttStop = $("#stt-stop");
  if (sttStop) sttStop.onclick = async () => {
    if (!recorder) return;
    const { stream, ctx, node, chunks } = recorder; recorder = null;
    node.disconnect(); stream.getTracks().forEach(t => t.stop());
    const rate = ctx.sampleRate; await ctx.close().catch(() => {});
    const total = chunks.reduce((n, c) => n + c.length, 0);
    const samples = new Float32Array(total); let offset = 0;
    for (const chunk of chunks) { samples.set(chunk, offset); offset += chunk.length; }
    const { wav } = prepareAudio(samples, rate);
    let binary = ""; const step = 0x8000;
    for (let i = 0; i < wav.length; i += step) binary += String.fromCharCode(...wav.subarray(i, i + step));
    rt.status = "Lokale AI herkent spraak…"; rerender();
    try {
      const raw = await invoke("stt_transcribe", { wavBase64: btoa(binary) });
      const text = parseWhisperOutput(raw);
      rt.localBusy = false;
      if (text) await sendUtterance(text);
      else { rt.status = "Niets verstaan; probeer opnieuw."; rerender(); }
    } catch (e) { rt.localBusy = false; rt.error = String(e?.message ?? e); rerender(); }
  };
}
