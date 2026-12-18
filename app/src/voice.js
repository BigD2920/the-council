// Council Voice — Nederlandse spraakchat met Top-3 samenwerkende Voice-specialisten
// (1 actieve sprekende stem + constante onderlinge foutencontrole en verbetering op de achtergrond,
// barge-in/onderbreken, microfoonkeuze, mute, live transcript). Microfoon blijft strikt UIT tot klik.
import { ensureCouncilPrefs } from "./council-round.js";
import { renderMarkdown } from "./chat-render.js";
import { makeAsk } from "./council-chat.js";
import { refreshConnections } from "./connections.js";
import { ensureSpecialistTeams, runSpecialistCollaboration, entryLabel, SLOT_ROLES } from "./specialist-teams.js";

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
  cancelSpeech(rt); // Nooit twee stemmen tegelijk laten spreken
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
  const voiceTeam = ensureSpecialistTeams(data).voice;
  const hasStt = !!recognitionCtor();
  const hasTts = typeof globalThis.speechSynthesis !== "undefined";
  const voices = hasTts ? (globalThis.speechSynthesis.getVoices?.() || []) : [];
  const dutchVoices = voices.filter(v => /^nl/i.test(v.lang));
  const shownVoices = dutchVoices.length ? dutchVoices : voices.slice(0, 12);

  const teamHtml = voiceTeam.length
    ? `<div class="role-slots">${voiceTeam.map((m, i) => `<span class="pill conn-ok">${esc(SLOT_ROLES[i] || `#${i + 1}`)}: <b>${esc(entryLabel(m))}</b></span>`).join("")}</div>`
    : `<p class="obs-muted">Nog geen vast Top-3 Voice-team ingesteld — gebruikt je actieve ${prefs.chatMode === "council" ? "Council-ronde" : "lokale Ollama-model"}. Wijs je Top-3 Voice-specialisten toe bij <b>Council-leden</b> of <b>Kandidaten</b>.</p>`;

  return `<div class="intro">
  <div><h2>Council Voice (Top-3 team · Nederlands)</h2><p>Één consistente Nederlandse stem spreekt het antwoord uit (met Engelse vaktermen), terwijl je Top-3 Voice-specialisten elkaar op de achtergrond controleren op fouten en verbeteren.</p></div>
  <b class="pill ${rt.active ? (rt.muted ? "st-chair" : "st-busy") : ""}">${rt.active ? (rt.muted ? "● Gedempt" : rt.speaking ? "🔊 Spreekt" : "🎙️ Luistert") : "○ Uitgeschakeld"}</b>
  ${rt.active && !rt.muted ? `<span class="voice-rec-indicator">● Opname bezig — spreek of typ</span>` : ""}
</div>
${rt.error ? `<div class="conn-result err"><p>${esc(rt.error)}</p></div>` : ""}
<div class="panel">
  <div class="paneltitle"><h3>🎙️ Actief Top-3 Voice-team (${voiceTeam.length}/3)</h3><button data-page="Council-leden">Beheer Top-3 rollen →</button></div>
  ${teamHtml}
</div>
<div class="panel">
  <div class="voice-controls">
    <div class="voice-orb small-voice-orb ${rt.active && !rt.muted ? "live" : ""}">${rt.speaking ? "🔊" : "◖"}</div>
    <div class="voice-meta">
      <b>${esc(rt.status)}</b>
      ${rt.interim ? `<p class="voice-interim">“${esc(rt.interim)}”</p>` : `<small>${hasStt ? "Spraakherkenning beschikbaar (Web Speech API, €0)." : "Spraakherkenning niet ondersteund in deze WebView; spraakuitvoer + typen werken wel. Realtime providers (Gemini Live / OpenAI Realtime) passen later in dezelfde adapter."}</small>`}
      <div class="conn-row" style="margin-top:10px">
        ${!rt.active
          ? `<button class="primary" id="voice-start" ${!hasStt ? "disabled title=\"Spraakherkenning niet beschikbaar\"" : ""}>● Start voicechat</button>`
          : `<button class="reject voice-stop-btn" id="voice-stop">■ Stop voicechat</button><button id="voice-mute">${rt.muted ? "🎙️ Dempen opheffen" : "🔇 Dempen"}</button>`}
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
    <textarea id="voice-text-input" rows="2" placeholder="Typ hier een bericht (Enter = versturen en voorlezen, Shift+Enter = nieuwe regel)…">${esc(rt.draftText)}</textarea>
    <div>
      <small>Geen audio-opname opgeslagen op schijf. Top-3 specialisten checken elkaar op fouten vóór het uitspreken.</small>
      <button class="primary" type="submit" ${rt.busy ? "disabled" : ""}>${rt.busy ? "Bezig…" : "Stuur en lees voor"}</button>
    </div>
  </form>
</div>
<div class="panel">
  <h3>Live transcript (${rt.transcript.length})</h3>
  <div class="activity-list">
    ${rt.transcript.length
      ? rt.transcript.map(t => `<article><small>${esc(t.at)} · ${esc(t.who)}${t.meta ? " · " + esc(t.meta) : ""}</small><div class="message-body">${t.who === "The Council" ? renderMarkdown(t.text, esc) : esc(t.text)}</div>${t.critique ? `<details class="council-details"><summary>🔍 Foutencontrole door Top-3 Voice-team (${esc(t.checker || "specialist")})</summary><div class="council-answer"><div class="message-body">${renderMarkdown(t.critique, esc)}</div></div></details>` : ""}</article>`).join("")
      : `<p class="obs-muted">Nog geen gesproken beurten in deze sessie.</p>`}
  </div>
</div>`;
}

export function bindVoice({ getData, rt, connectionRuntime, invoke, askAssistant, recordMetric, logMessage, addLog, rerender }) {
  const $ = s => document.querySelector(s);

  const sendUtterance = async text => {
    const clean = String(text || "").trim();
    if (!clean || rt.busy) return;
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
          meta = `Top-3 Voice (${res.answers.filter(a => a.ok).length}/${res.answers.length} · ${res.synthesizer})`;
          for (const a of res.answers) {
            recordMetric?.({ kind: "voice", provider: a.member.provider || "cli", model: a.member.model || "claude", ok: a.ok, ms: a.ms, error: a.error });
          }
          logMessage?.("user", `[Voice] ${clean}`);
          logMessage?.("assistant", reply);
          addLog?.(`Council Voice Top-3: ${res.answers.filter(a => a.ok).length}/${res.answers.length} specialisten + foutencontrole`);
        }
      }
      if (!reply) {
        reply = await askAssistant(clean);
      }
      if (reply) {
        rt.transcript.unshift({ at: new Date().toLocaleTimeString("nl-BE"), who: "The Council", text: reply, critique, checker, meta });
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
  if (draft) {
    draft.oninput = () => { rt.draftText = draft.value; };
    draft.onkeydown = e => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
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
}
