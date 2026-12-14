// Council Voice — Nederlandse spraakchat (één actieve spreker, barge-in/onderbreken,
// microfoonkeuze, mute, live transcript). Microfoon blijft strikt UIT tot gebruikersactie.
// Provider-neutrale interface: standaard gratis Web Speech API; realtime adapters later inplugbaar.
import { ensureCouncilPrefs } from "./council-round.js";
import { renderMarkdown } from "./chat-render.js";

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

export function createVoiceRuntime() {
  return {
    active: false,
    listening: false,
    speaking: false,
    muted: false,
    lang: "nl-BE",
    voiceName: "",
    deviceId: "",
    devices: [],
    rate: 1.0,
    interim: "",
    status: "Microfoon staat uit.",
    error: "",
    transcript: [],
    recognition: null,
    draftText: "",
    busy: false,
  };
}

export function cancelSpeech(rt) {
  try { window.speechSynthesis?.cancel(); } catch { /* noop */ }
  rt.speaking = false;
}

export function stopVoiceSession(rt) {
  rt.active = false;
  rt.listening = false;
  rt.interim = "";
  if (rt.recognition) {
    try { rt.recognition.onend = null; rt.recognition.stop(); } catch { /* noop */ }
    rt.recognition = null;
  }
  cancelSpeech(rt);
  rt.status = "Microfoon staat uit.";
}

export function speakText(rt, text, onStateChange = () => {}) {
  if (!window.speechSynthesis || !text) return;
  cancelSpeech(rt); // Nooit twee modellen tegelijk laten spreken
  const spoken = markdownToSpeechText(text).slice(0, 2500);
  if (!spoken) return;
  const utter = new SpeechSynthesisUtterance(spoken);
  const voice = pickDutchVoice(window.speechSynthesis.getVoices?.() || [], rt.voiceName);
  if (voice) utter.voice = voice;
  utter.lang = voice?.lang || rt.lang || "nl-BE";
  utter.rate = Math.max(0.7, Math.min(1.5, Number(rt.rate) || 1.0));
  utter.onstart = () => { rt.speaking = true; onStateChange(); };
  utter.onend = () => { rt.speaking = false; onStateChange(); };
  utter.onerror = () => { rt.speaking = false; onStateChange(); };
  rt.speaking = true;
  window.speechSynthesis.speak(utter);
}

function recognitionCtor() {
  return globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null;
}

export function voiceView({ data, rt, esc }) {
  const prefs = ensureCouncilPrefs(data);
  const hasStt = !!recognitionCtor();
  const hasTts = typeof globalThis.speechSynthesis !== "undefined";
  const voices = hasTts ? (globalThis.speechSynthesis.getVoices?.() || []) : [];
  const dutchVoices = voices.filter(v => /^nl/i.test(v.lang));
  const shownVoices = dutchVoices.length ? dutchVoices : voices.slice(0, 12);

  return `<div class="intro">
  <div><h2>Council Voice (Nederlands)</h2><p>Één actieve sprekende stem met direct onderbreken (barge-in). Antwoorden komen uit je actieve ${prefs.chatMode === "council" ? "Council-ronde" : "lokale Ollama-model"} en worden opgeslagen in je projectchat.</p></div>
  <b class="pill ${rt.active ? (rt.muted ? "st-chair" : "st-busy") : ""}">${rt.active ? (rt.muted ? "● Gedempt" : rt.speaking ? "🔊 Spreekt" : "🎙️ Luistert") : "○ Uitgeschakeld"}</b>
</div>
${rt.error ? `<div class="conn-result err"><p>${esc(rt.error)}</p></div>` : ""}
<div class="panel">
  <div class="voice-controls">
    <div class="voice-orb small-voice-orb ${rt.active && !rt.muted ? "live" : ""}">${rt.speaking ? "🔊" : "◖"}</div>
    <div class="voice-meta">
      <b>${esc(rt.status)}</b>
      ${rt.interim ? `<p class="voice-interim">“${esc(rt.interim)}”</p>` : `<small>${hasStt ? "Spraakherkenning beschikbaar (Web Speech API, €0)." : "Spraakherkenning niet ondersteund in deze WebView; spraakuitvoer + typen werken wel. Realtime providers (Gemini Live / OpenAI Realtime) passen later in dezelfde adapter."}</small>`}
      <div class="conn-row" style="margin-top:10px">
        ${!rt.active
          ? `<button class="primary" id="voice-start" ${!hasStt ? "disabled title=\"Spraakherkenning niet beschikbaar\"" : ""}>● Start voicechat</button>`
          : `<button class="reject" id="voice-stop">■ Stop voicechat</button><button id="voice-mute">${rt.muted ? "🎙️ Dempen opheffen" : "🔇 Dempen"}</button>`}
        <button id="voice-interrupt" ${rt.speaking ? "" : "disabled"}>✋ Onderbreken (barge-in)</button>
        <button id="voice-devices-refresh">Microfoons zoeken</button>
      </div>
    </div>
  </div>
  <div class="conn-row" style="margin-top:14px">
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
<div class="panel">
  <h3>Spreek of typ een voice-vraag</h3>
  <form id="voice-text-form" class="chat-compose" style="border:0;padding:8px 0 0;background:transparent">
    <textarea id="voice-text-input" rows="2" placeholder="Typ hier een bericht als alternatief voor de microfoon; The Council antwoordt met tekst én stem…">${esc(rt.draftText)}</textarea>
    <div>
      <small>Geen audio-opname opgeslagen op schijf. Alleen het teksttranscript gaat naar je gekozen AI-modus.</small>
      <button class="primary" type="submit" ${rt.busy ? "disabled" : ""}>${rt.busy ? "Bezig…" : "Stuur en lees voor"}</button>
    </div>
  </form>
</div>
<div class="panel">
  <h3>Live transcript (${rt.transcript.length})</h3>
  <div class="activity-list">
    ${rt.transcript.length
      ? rt.transcript.map(t => `<article><small>${esc(t.at)} · ${esc(t.who)}</small><div class="message-body">${t.who === "The Council" ? renderMarkdown(t.text, esc) : esc(t.text)}</div></article>`).join("")
      : `<p class="obs-muted">Nog geen gesproken beurten in deze sessie.</p>`}
  </div>
</div>`;
}

export function bindVoice({ getData, rt, askAssistant, addLog, rerender }) {
  const $ = s => document.querySelector(s);

  const sendUtterance = async text => {
    const clean = String(text || "").trim();
    if (!clean || rt.busy) return;
    cancelSpeech(rt); // Barge-in
    rt.busy = true;
    rt.error = "";
    rt.status = "The Council denkt na…";
    rt.transcript.unshift({ at: new Date().toLocaleTimeString("nl-BE"), who: "Jij", text: clean });
    rerender();
    try {
      const reply = await askAssistant(clean);
      if (reply) {
        rt.transcript.unshift({ at: new Date().toLocaleTimeString("nl-BE"), who: "The Council", text: reply });
        rt.status = rt.active ? (rt.muted ? "Gedempt" : "Spreekt antwoord voor…") : "Antwoord voorgelezen.";
        speakText(rt, reply, () => {
          if (!rt.speaking && rt.active) rt.status = rt.muted ? "Gedempt" : "Luistert…";
          rerender();
        });
      }
    } catch (e) {
      rt.error = String(e?.message ?? e);
      rt.status = "Fout bij beantwoorden.";
    } finally {
      rt.busy = false;
      rerender();
    }
  };

  const startRecognition = () => {
    const Ctor = recognitionCtor();
    if (!Ctor) { rt.error = "Spraakherkenning wordt niet ondersteund door deze WebView."; rerender(); return; }
    const rec = new Ctor();
    rec.lang = rt.lang || "nl-BE";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onstart = () => { rt.listening = true; rt.status = "Luistert in " + rec.lang + "…"; rerender(); };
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
        rt.interim = "";
        sendUtterance(finalText.trim());
      } else {
        rerender();
      }
    };
    rec.onerror = event => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      rt.error = "Microfoon/spraakfout: " + event.error;
      rerender();
    };
    rec.onend = () => {
      rt.listening = false;
      if (rt.active && !rt.muted) {
        setTimeout(() => { if (rt.active && !rt.muted) try { rec.start(); } catch { /* noop */ } }, 350);
      }
    };
    rt.recognition = rec;
    rt.active = true;
    rt.muted = false;
    rt.error = "";
    try { rec.start(); addLog("Council Voice gestart (" + rec.lang + ")"); }
    catch (e) { stopVoiceSession(rt); rt.error = "Kon microfoon niet starten: " + String(e); }
    rerender();
  };

  const start = $("#voice-start");
  if (start) start.onclick = startRecognition;
  const stop = $("#voice-stop");
  if (stop) stop.onclick = () => { stopVoiceSession(rt); addLog("Council Voice gestopt"); rerender(); };
  const mute = $("#voice-mute");
  if (mute) mute.onclick = () => {
    rt.muted = !rt.muted;
    if (rt.muted) {
      rt.interim = "";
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
  const lang = $("#voice-lang");
  if (lang) lang.onchange = () => { rt.lang = lang.value; if (rt.active) { stopVoiceSession(rt); startRecognition(); } else rerender(); };
  const vSel = $("#voice-select");
  if (vSel) vSel.onchange = () => { rt.voiceName = vSel.value; };
  const dSel = $("#voice-device");
  if (dSel) dSel.onchange = () => { rt.deviceId = dSel.value; };

  const draft = $("#voice-text-input");
  if (draft) draft.oninput = () => { rt.draftText = draft.value; };
  const form = $("#voice-text-form");
  if (form) form.onsubmit = async e => {
    e.preventDefault();
    const text = (rt.draftText || "").trim();
    if (!text) return;
    rt.draftText = "";
    await sendUtterance(text);
  };
}
