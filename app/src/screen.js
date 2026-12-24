// Council Vision — Live schermdeling met OS-picker, zichtbare indicator, pauze/stop,
// best-effort redactie, veranderingsdetectie en Top-3 samenwerkende vision-specialisten
// die elkaar constant controleren op fouten en verbeteren.
// Scherminhoud wordt NOOIT opgeslagen in SQLite of op schijf zonder expliciete keuze.
import { CLOUD_PROVIDERS, refreshConnections } from "./connections.js";
import { isSubmitEnter } from "./a11y.js";
import { renderMarkdown } from "./chat-render.js";
import { clip } from "./council-round.js";
import { makeAsk } from "./council-chat.js";
import { ensureSpecialistTeams, runSpecialistCollaboration, entryId, entryLabel, SCREEN_INJECTION_GUARD, isVisionModel } from "./specialist-teams.js";
import { WATCH_LIMITS, createWatchState, setWatchEnabled, decideScreenWatch, watchStatusText } from "./screen-watch.js";

export { SCREEN_INJECTION_GUARD, isVisionModel };

export function availableVisionModels(runtime) {
  const out = [];
  for (const p of CLOUD_PROVIDERS) {
    const hasKey = !!runtime.providers.find(x => x.id === p.id)?.has_key;
    if (!hasKey) continue;
    for (const model of runtime.models[p.id] || []) {
      out.push({ provider: p.id, model, visionLikely: isVisionModel(model) });
    }
  }
  return out.sort((a, b) => Number(b.visionLikely) - Number(a.visionLikely) || a.model.localeCompare(b.model));
}

/** Eenvoudige genormaliseerde pixel-verschilscore (0..1) tussen twee RGBA-samples. */
export function computePixelDiff(prev, next) {
  if (!prev || !next || prev.length !== next.length || !prev.length) return 1;
  let total = 0;
  const count = Math.floor(prev.length / 4);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    total += (Math.abs(prev[o] - next[o]) + Math.abs(prev[o + 1] - next[o + 1]) + Math.abs(prev[o + 2] - next[o + 2])) / (3 * 255);
  }
  return total / count;
}

export function buildVisionMessages(question, imageDataUrl, { projectName = "", redactNote = "" } = {}) {
  const extra = [projectName ? `Actief project: ${projectName}` : "", redactNote].filter(Boolean).join("\n");
  return [
    { role: "system", content: SCREEN_INJECTION_GUARD + (extra ? "\n" + extra : "") },
    { role: "user", content: clip(String(question || "Beschrijf wat er op het scherm staat en help de gebruiker verder."), 4000), image_data_url: imageDataUrl },
  ];
}

const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export function hasUsableScreenFrame(rt) {
  return Boolean((rt?.active && !rt?.paused) || rt?.lastFrameDataUrl);
}

export function validateUploadedImage(file) {
  if (!file) return { ok: false, error: "Geen afbeelding geselecteerd." };
  const type = String(file.type || "").toLowerCase();
  if (!ALLOWED_IMAGE_TYPES.has(type)) {
    return { ok: false, error: "Alleen PNG, JPG of WebP screenshots worden ondersteund." };
  }
  if (Number(file.size) > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "Screenshot is groter dan 10 MB. Kies een kleinere afbeelding." };
  }
  return { ok: true, error: "" };
}

/** Vervangt uitgevallen/rate-limited vision-modellen door andere beschikbare vision-specialisten (liefst andere provider). */
export function pickFallbackVisionModels(models, currentKeys = [], failedKeys = [], limit = 3) {
  const failed = new Set(failedKeys);
  const kept = currentKeys.filter(k => !failed.has(k));
  const used = new Set([...kept, ...failed]);
  const usedProviders = new Set(kept.map(k => k.split("|")[0]));
  const candidates = (models || [])
    .filter(m => !used.has(`${m.provider}|${m.model}`))
    .sort((a, b) => {
      const aVision = Number(!!a.visionLikely), bVision = Number(!!b.visionLikely);
      if (bVision !== aVision) return bVision - aVision;
      const aFreshProv = Number(!usedProviders.has(a.provider)), bFreshProv = Number(!usedProviders.has(b.provider));
      if (bFreshProv !== aFreshProv) return bFreshProv - aFreshProv;
      return a.model.localeCompare(b.model);
    });
  const next = [...kept];
  for (const c of candidates) {
    if (next.length >= limit) break;
    const key = `${c.provider}|${c.model}`;
    if (!next.includes(key)) {
      next.push(key);
      usedProviders.add(c.provider);
    }
  }
  return next.slice(0, limit);
}

export function createScreenRuntime() {
  return {
    active: false,
    paused: false,
    stream: null,
    sourceLabel: "",
    uploadedName: "",
    lastFrameDataUrl: "",
    lastFrameAt: "",
    lastSample: null,
    lastDiff: 0,
    redactTop: false,
    redactBottom: true,
    selectedModels: [],
    question: "",
    busy: false,
    progress: "",
    error: "",
    collabResult: null,
    results: [],
    watch: createWatchState(),
    watchTimer: null,
    watchNote: "",
  };
}

export function clearVolatileFrame(rt) {
  if (!rt) return;
  rt.uploadedName = "";
  rt.lastFrameDataUrl = "";
  rt.lastFrameAt = "";
  rt.lastSample = null;
  rt.lastDiff = 0;
}

export function stopScreenCapture(rt) {
  if (rt.stream) {
    try { rt.stream.getTracks().forEach(t => t.stop()); } catch { /* noop */ }
  }
  if (rt.watchTimer) { clearInterval(rt.watchTimer); rt.watchTimer = null; }
  rt.watch = setWatchEnabled(rt.watch, false);
  rt.watchNote = "";
  rt.stream = null;
  rt.active = false;
  rt.paused = false;
  rt.sourceLabel = "";
  clearVolatileFrame(rt);
}

export function screenCaptureBanner(rt, esc) {
  if (!rt?.active) return "";
  return `<div class="capture-banner ${rt.paused ? "paused" : ""}" role="status">
  <span>${rt.paused ? "Ⅱ Schermdeling gepauzeerd" : "● Schermdeling actief"}${rt.sourceLabel ? " · " + esc(rt.sourceLabel) : ""} · geen automatische opslag</span>
  <div>
    <button id="banner-screen-pause">${rt.paused ? "▶ Hervatten" : "Ⅱ Pauzeren"}</button>
    <button class="reject" id="banner-screen-stop">■ Stoppen</button>
  </div>
</div>`;
}

function captureFrameFromVideo(video, rt) {
  if (!video || !video.videoWidth || !video.videoHeight) return null;
  const maxW = 1280;
  const scale = Math.min(1, maxW / video.videoWidth);
  const w = Math.max(1, Math.round(video.videoWidth * scale));
  const h = Math.max(1, Math.round(video.videoHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(video, 0, 0, w, h);
  ctx.fillStyle = "#0b0f18";
  if (rt.redactTop) ctx.fillRect(0, 0, w, Math.round(h * 0.06));
  if (rt.redactBottom) ctx.fillRect(0, Math.round(h * 0.92), w, Math.round(h * 0.08));
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = 32; sampleCanvas.height = 18;
  const sctx = sampleCanvas.getContext("2d");
  sctx.drawImage(canvas, 0, 0, 32, 18);
  const sample = sctx.getImageData(0, 0, 32, 18).data;
  const diff = computePixelDiff(rt.lastSample, sample);
  rt.lastSample = sample;
  rt.lastDiff = diff;
  rt.lastFrameDataUrl = canvas.toDataURL("image/jpeg", 0.82);
  rt.lastFrameAt = new Date().toLocaleTimeString("nl-BE");
  return rt.lastFrameDataUrl;
}

export function screenView({ data, rt, connectionRuntime, esc }) {
  const watch = rt.watch || createWatchState();
  const models = availableVisionModels(connectionRuntime);
  const team = ensureSpecialistTeams(data).screen.filter(m => m.kind === "cloud");
  const validKeys = new Set(models.map(m => m.provider + "|" + m.model));
  const chosen = rt.selectedModels.filter(k => validKeys.has(k));
  // Verwijderd/ongeldig model (bv. sleutel weg of provider uitgevallen) mag niet in de selectie blijven hangen.
  if (chosen.length !== rt.selectedModels.length) rt.selectedModels = chosen;
  if (!chosen.length) {
    const teamKeys = team.map(entryId).filter(k => validKeys.has(k));
    rt.selectedModels = (teamKeys.length ? teamKeys : models.slice(0, 3).map(m => m.provider + "|" + m.model)).slice(0, 3);
  }
  const teamBadge = team.length
    ? `Top-3 Schermteam: ${team.map(entryLabel).join(" · ")}`
    : "Nog geen vast Schermteam ingesteld (automatisch top 3 beschikbare vision-modellen gekozen).";

  const modelChecks = models.length
    ? models.slice(0, 12).map(m => {
        const key = m.provider + "|" + m.model;
        const checked = rt.selectedModels.includes(key);
        return `<label class="obs-check"><input type="checkbox" data-screen-model="${esc(key)}" ${checked ? "checked" : ""}> ${esc(m.model)} <small>(${esc(m.provider)}${m.visionLikely ? " · vision" : ""})</small></label>`;
      }).join("")
    : `<p class="obs-muted">Laad eerst modellen bij <b>AI-verbindingen</b> of klik op <b>Scan naar AI's</b> bij Kandidaten (bv. Gemini of OpenRouter <code>:free</code> vision-model).</p>`;

  const collab = rt.collabResult;
  const failedAnswers = collab ? collab.answers.filter(a => !a.ok) : [];
  const collabHtml = collab
    ? `<div class="panel">
      <div class="conn-head"><h3>Gecontroleerd eindoordeel (Top-3 samenwerking)</h3><span class="pill conn-ok">${collab.answers.filter(a => a.ok).length}/${collab.answers.length} specialisten · eindantwoord door ${esc(collab.synthesizer)}</span></div>
      ${failedAnswers.length ? `<div class="backup-actions" style="margin-top:8px"><button id="screen-swap-failed">🔄 Vervang ${failedAnswers.length} uitgevallen vision-specialist(en)</button></div>` : ""}
      <div class="message-body" style="margin-top:8px">${renderMarkdown(collab.final, esc)}</div>
      ${collab.critique ? `<details class="council-details" open><summary>🔍 Onderlinge foutencontrole door ${esc(collab.checker || "specialist")}</summary><div class="council-answer"><div class="message-body">${renderMarkdown(collab.critique, esc)}</div></div></details>` : ""}
      <details class="council-details"><summary>Bekijk afzonderlijke analyses van alle ${collab.answers.length} scherm-specialisten</summary>
        ${collab.answers.map(a => `<div class="council-answer ${a.ok ? "" : "err"}"><small>${esc(a.label)} · ${(a.ms / 1000).toFixed(1)} s</small><div class="message-body">${a.ok ? renderMarkdown(a.text, esc) : esc("Geen antwoord: " + a.error)}</div></div>`).join("")}
        ${(collab.notes || []).map(n => `<small class="council-note">${esc(n)}</small>`).join("")}
      </details>
    </div>`
    : "";

  const canAnalyze = hasUsableScreenFrame(rt);
  return `<div class="intro">
  <div><h2>Live schermdeling & Council Vision (Top-3 team)</h2><p>Deel je scherm op pc of upload/plak (<b>Ctrl+V</b>) een screenshot op pc &amp; gsm. Maximaal 3 vision-specialisten analyseren tegelijk, checken elkaars bevindingen op fouten en geven één verbeterd eindoordeel. Geen automatische opslag op schijf.</p></div>
  <b class="pill ${rt.active ? (rt.paused ? "st-chair" : "st-error") : rt.lastFrameDataUrl ? "conn-ok" : ""}">${rt.active ? (rt.paused ? "Ⅱ Gepauzeerd" : "● Opname actief") : rt.lastFrameDataUrl ? "🖼️ Screenshot geladen" : "○ Uitgeschakeld"}</b>
</div>
${rt.error ? `<div class="conn-result err"><p>${esc(rt.error)}</p></div>` : ""}
<div class="panel">
  <div class="conn-row">
    ${!rt.active
      ? `<button class="primary" id="screen-start">▣ Scherm of venster delen</button>`
      : `<button id="screen-pause">${rt.paused ? "▶ Hervatten" : "Ⅱ Pauzeren"}</button><button id="screen-snap" ${rt.paused ? "disabled" : ""}>📸 Momentopname maken</button><button class="reject" id="screen-stop">■ Stoppen</button>`}
    <button id="screen-upload-btn" title="Kies een screenshot op gsm of pc (of plak met Ctrl+V)">📎 Screenshot uploaden (gsm/pc)</button>
    <input id="screen-file-input" type="file" accept="image/png,image/jpeg,image/webp" hidden>
    ${!rt.active && rt.lastFrameDataUrl ? `<button class="reject" id="screen-clear-frame">🗑️ Beeld wissen</button>` : ""}
    <label class="obs-check"><input type="checkbox" id="screen-redact-bottom" ${rt.redactBottom ? "checked" : ""}> Taakbalk onderaan afdekken (best-effort)</label>
    <label class="obs-check"><input type="checkbox" id="screen-redact-top" ${rt.redactTop ? "checked" : ""}> Titelbalk bovenaan afdekken</label>
    ${rt.active ? `<label class="obs-check"><input type="checkbox" id="screen-watch-toggle" ${watch.enabled ? "checked" : ""}> 👁 Live meekijken (alleen bij schermverandering)</label>` : ""}
  </div>
  ${rt.active ? `<small class="obs-muted">${esc(watchStatusText(watch, Date.now()))}${rt.watchNote ? " · " + esc(rt.watchNote) : ""} — geen opslag; elke analyse is één gratis-quota-aanroep per specialist.</small>` : ""}
  ${rt.active
    ? `<div class="screen-preview-wrap"><video id="screen-video" autoplay playsinline muted></video>${rt.lastFrameAt ? `<small class="obs-muted">Laatste momentopname: ${esc(rt.lastFrameAt)} · verandering t.o.v. vorige: ${Math.round(rt.lastDiff * 100)}%</small>` : ""}</div>`
    : rt.lastFrameDataUrl
      ? `<div class="screen-preview-wrap" style="margin-top:10px"><img id="screen-uploaded-preview" src="${esc(rt.lastFrameDataUrl)}" alt="Geüploade screenshot" style="max-width:100%;max-height:280px;border-radius:10px;border:1px solid rgba(148,163,184,0.25)"><small class="obs-muted">🖼️ ${esc(rt.uploadedName || "Screenshot")} · geladen om ${esc(rt.lastFrameAt || "zojuist")} · alleen tijdelijk in RAM (nooit op schijf opgeslagen)</small></div>`
      : `<p class="obs-muted" style="margin-top:10px">Er wordt op dit moment geen scherminhoud vastgelegd of verzonden. Tip: op gsm of pc kun je ook direct een screenshot uploaden of plakken met <b>Ctrl+V</b>.</p>`}
</div>
<div class="panel">
  <div class="paneltitle"><h3>Stel een vraag aan je Top-3 scherm-specialisten</h3><button data-page="Council-leden">Beheer Top-3 rollen →</button></div>
  <small class="obs-muted">${esc(teamBadge)}</small>
  <div class="vision-models">${modelChecks}</div>
  ${rt.progress ? `<p class="council-status" style="margin:6px 0">${esc(rt.progress)}</p>` : ""}
  <form id="screen-ask-form" class="chat-compose" style="border:0;padding:10px 0 0;background:transparent">
    <textarea id="screen-question" rows="2" placeholder="Bijvoorbeeld: leg deze foutmelding uit of welke knop moet ik hier kiezen? (Enter = versturen, Shift+Enter = nieuwe regel, Ctrl+V = screenshot plakken)">${esc(rt.question)}</textarea>
    <div>
      <small>Onafhankelijke analyse (max 3) → onderlinge foutencontrole → verbeterd eindoordeel. Prompt-injectie-bescherming actief.</small>
      <button class="primary" type="submit" ${rt.busy || !canAnalyze ? "disabled" : ""}>${rt.busy ? "Team analyseert…" : "Analyseer met Top-3"}</button>
    </div>
  </form>
</div>
${collabHtml}`;
}

export function bindScreenBanner({ rt, addLog, rerender }) {
  const pause = document.querySelector("#banner-screen-pause");
  if (pause) pause.onclick = () => {
    rt.paused = !rt.paused;
    addLog(rt.paused ? "Schermdeling gepauzeerd" : "Schermdeling hervat");
    rerender();
  };
  const stop = document.querySelector("#banner-screen-stop");
  if (stop) stop.onclick = () => {
    stopScreenCapture(rt);
    addLog("Schermdeling gestopt en tijdelijk beeld gewist");
    rerender();
  };
}

export function bindScreen({ getData, rt, connectionRuntime, invoke, activeProject, recordMetric, logMessage, addLog, rerender }) {
  const $ = s => document.querySelector(s);
  if (!rt.watch) rt.watch = createWatchState();
  if (!connectionRuntime.loaded) refreshConnections(connectionRuntime, invoke).then(rerender);
  const video = $("#screen-video");
  if (video && rt.stream && video.srcObject !== rt.stream) {
    video.srcObject = rt.stream;
    video.play?.().catch(() => {});
  }

  const loadImageFile = file => {
    const check = validateUploadedImage(file);
    if (!check.ok) { rt.error = check.error; rerender(); return; }
    const reader = new FileReader();
    reader.onload = () => {
      rt.lastFrameDataUrl = String(reader.result || "");
      rt.uploadedName = file.name || "Geplakte screenshot";
      rt.lastFrameAt = new Date().toLocaleTimeString("nl-BE");
      rt.error = "";
      addLog?.("Council Vision: tijdelijke screenshot geladen (" + rt.uploadedName + ")");
      rerender();
    };
    reader.onerror = () => { rt.error = "Screenshot lezen mislukt."; rerender(); };
    reader.readAsDataURL(file);
  };

  const start = $("#screen-start");
  if (start) start.onclick = async () => {
    rt.error = "";
    if (!navigator.mediaDevices?.getDisplayMedia) {
      rt.error = "Live schermopname (getDisplayMedia) wordt hier niet ondersteund — gebruik '📎 Screenshot uploaden (gsm/pc)' of plak met Ctrl+V.";
      rerender();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: { cursor: "always" }, audio: false });
      const track = stream.getVideoTracks()[0];
      rt.stream = stream;
      rt.active = true;
      rt.paused = false;
      rt.uploadedName = "";
      rt.sourceLabel = track?.label || "Geselecteerd scherm";
      if (track) track.onended = () => { stopScreenCapture(rt); addLog("Schermdeling beëindigd via OS"); rerender(); };
      addLog("Schermdeling gestart: " + rt.sourceLabel);
    } catch (e) {
      rt.error = "Schermdeling geannuleerd of geweigerd: " + String(e?.message ?? e);
    }
    rerender();
  };
  const uploadBtn = $("#screen-upload-btn");
  const fileInput = $("#screen-file-input");
  if (uploadBtn && fileInput) {
    uploadBtn.onclick = () => fileInput.click();
    fileInput.onchange = () => {
      const file = fileInput.files?.[0];
      if (file) loadImageFile(file);
      fileInput.value = "";
    };
  }
  const clearBtn = $("#screen-clear-frame");
  if (clearBtn) clearBtn.onclick = () => { clearVolatileFrame(rt); addLog?.("Council Vision: tijdelijke screenshot gewist"); rerender(); };

  const swapBtn = $("#screen-swap-failed");
  if (swapBtn && rt.collabResult) swapBtn.onclick = () => {
    const models = availableVisionModels(connectionRuntime);
    const failedKeys = rt.collabResult.answers.filter(a => !a.ok).map(a => `${a.member.provider}|${a.member.model}`);
    const next = pickFallbackVisionModels(models, rt.selectedModels, failedKeys, 3);
    if (next.length) {
      rt.selectedModels = next;
      rt.error = "";
      addLog?.("Council Vision: uitgevallen specialist(en) vervangen door reserve-visionmodellen");
    } else {
      rt.error = "Geen andere vision-modellen beschikbaar om te vervangen.";
    }
    rerender();
  };

  const pause = $("#screen-pause");
  if (pause) pause.onclick = () => { rt.paused = !rt.paused; addLog(rt.paused ? "Schermdeling gepauzeerd" : "Schermdeling hervat"); rerender(); };
  const stop = $("#screen-stop");
  if (stop) stop.onclick = () => { stopScreenCapture(rt); addLog("Schermdeling gestopt en tijdelijk beeld gewist"); rerender(); };
  const snap = $("#screen-snap");
  if (snap) snap.onclick = () => {
    if (!captureFrameFromVideo($("#screen-video"), rt)) rt.error = "Video nog niet klaar voor een momentopname.";
    else rt.error = "";
    rerender();
  };
  const rb = $("#screen-redact-bottom");
  if (rb) rb.onchange = () => { rt.redactBottom = rb.checked; };
  const rtTop = $("#screen-redact-top");
  if (rtTop) rtTop.onchange = () => { rt.redactTop = rtTop.checked; };

  document.querySelectorAll("[data-screen-model]").forEach(cb => cb.onchange = () => {
    const key = cb.dataset.screenModel;
    if (cb.checked) {
      if (rt.selectedModels.length >= 3) { cb.checked = false; rt.error = "Maximaal 3 scherm-specialisten tegelijk."; rerender(); return; }
      if (!rt.selectedModels.includes(key)) rt.selectedModels.push(key);
    } else {
      rt.selectedModels = rt.selectedModels.filter(k => k !== key);
    }
    rt.error = "";
  });

  const qInput = $("#screen-question");
  if (qInput) {
    qInput.oninput = () => { rt.question = qInput.value; };
    qInput.onpaste = e => {
      const items = e.clipboardData?.items || [];
      for (const item of items) {
        if (item.type?.startsWith("image/")) {
          const file = item.getAsFile?.();
          if (file) { e.preventDefault(); loadImageFile(file); return; }
        }
      }
    };
    qInput.onkeydown = e => {
      if (isSubmitEnter(e)) {
        e.preventDefault();
        $("#screen-ask-form")?.requestSubmit();
      }
    };
  }

  const runAnalysis = async ({ auto = false } = {}) => {
    if (rt.busy || !hasUsableScreenFrame(rt)) return;
    const frame = (rt.active && !rt.paused ? captureFrameFromVideo($("#screen-video"), rt) : null) || rt.lastFrameDataUrl;
    if (!frame) { rt.error = "Geen schermbeeld beschikbaar. Klik op Momentopname maken of upload/plak een screenshot."; rerender(); return; }
    if (!rt.selectedModels.length) { rt.error = "Kies 1 tot 3 vision-modellen."; rerender(); return; }
    const question = (rt.question || "").trim() || "Beschrijf wat je ziet en wat de beste volgende stap is.";
    rt.busy = true; rt.error = ""; rt.collabResult = null;
    rt.progress = auto ? "Live meekijken: scherm veranderd — Top-3 starten…" : "Top-3 schermteam starten…";
    rerender();
    const specialists = rt.selectedModels.slice(0, 3).map(key => {
      const [provider, ...rest] = key.split("|");
      return { kind: "cloud", provider, model: rest.join("|") };
    });
    const extraCtx = [
      activeProject()?.name ? `Actief project: ${activeProject().name}` : "",
      (rt.redactBottom || rt.redactTop) ? "Sommige balken zijn best-effort afgedekt voor privacy." : "",
      auto ? "Automatisch gestart doordat het scherm veranderde (live meekijken)." : "",
    ].filter(Boolean).join("\n");
    try {
      const res = await runSpecialistCollaboration({
        roleId: "screen",
        question,
        systemGuard: SCREEN_INJECTION_GUARD,
        imageDataUrl: frame,
        context: extraCtx,
        specialists,
        ask: makeAsk(invoke),
        onProgress: p => { rt.progress = p; rerender(); },
      });
      rt.collabResult = res;
      rt.results = res.answers;
      for (const a of res.answers) {
        recordMetric?.({ kind: "vision", provider: a.member.provider, model: a.member.model, ok: a.ok, ms: a.ms, error: a.error });
      }
      logMessage("user", auto ? `[Live meekijken] ${question}` : `[Schermvraag] ${question}`);
      logMessage("assistant", res.final);
      addLog(`${auto ? "Live meekijken" : "Council Vision Top-3"}: ${res.answers.filter(a => a.ok).length}/${res.answers.length} specialisten + foutencontrole`);
      if (auto) rt.watchNote = `laatste analyse: ${new Date().toLocaleTimeString("nl-BE")}`;
    } catch (err) {
      rt.error = String(err?.message ?? err);
      addLog("Council Vision-analyse mislukt");
    } finally {
      rt.busy = false;
      rt.progress = "";
      rerender();
    }
  };

  if (rt.watchTimer) { clearInterval(rt.watchTimer); rt.watchTimer = null; }
  const watchToggle = $("#screen-watch-toggle");
  if (watchToggle) watchToggle.onchange = () => {
    rt.watch = setWatchEnabled(rt.watch, watchToggle.checked);
    rt.watchNote = rt.watch.enabled ? "alleen bij schermverandering" : "";
    addLog?.(rt.watch.enabled ? "Live meekijken aan" : "Live meekijken uit");
    rerender();
  };
  if (rt.watch?.enabled && rt.active && !rt.paused && !rt.busy) {
    rt.watchTimer = setInterval(async () => {
      if (!rt.watch?.enabled || !rt.active || rt.paused || rt.busy) return;
      if (!captureFrameFromVideo($("#screen-video"), rt)) return;
      const decision = decideScreenWatch(rt.watch, {
        now: Date.now(),
        diff: rt.lastDiff,
        paused: rt.paused,
        busy: rt.busy,
        hasFrame: hasUsableScreenFrame(rt),
      }, WATCH_LIMITS);
      rt.watch = decision.state;
      if (decision.action !== "analyze") return;
      rt.watchNote = "scherm veranderd — analyse loopt";
      addLog?.(`Live meekijken: scherm veranderd (${Math.round(rt.lastDiff * 100)}%), Top-3 analyseert`);
      await runAnalysis({ auto: true });
    }, WATCH_LIMITS.intervalMs);
  }

  const form = $("#screen-ask-form");
  if (form) form.onsubmit = e => {
    e.preventDefault();
    runAnalysis();
  };
}
