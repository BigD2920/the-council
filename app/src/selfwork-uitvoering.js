import { TASK_MILESTONES, hasAnyAgent, planPrompt, requireOwnerConfirmation, runPrompt } from "./selfwork-ui.js";

// Uitvoeren van een zelfwerkplan, eerlijke voortgang (7 mijlpalen), optionele geluidssignalen
// en de opmaak van voortgangsbalken.
export function bindSelfWork({ rt, invoke, addLog, rerender }) {
  const $ = s => document.querySelector(s);
  const load = async () => { try { rt.status = await invoke("self_status"); } catch (e) { rt.message = String(e?.message ?? e); } rerender(); };
  if (!rt.status && !rt.loading) { rt.loading = true; load().finally(() => { rt.loading = false; }); }
  const task = $("#sw-task"); if (task) task.oninput = () => { rt.task = task.value; };
  const agentSel = $("#sw-agent"); if (agentSel) agentSel.onchange = () => { rt.preferredAgent = agentSel.value || "auto"; };
  const cloudSel = $("#sw-cloud-model"); if (cloudSel) cloudSel.onchange = () => { rt.preferredCloud = cloudSel.value || ""; rerender(); };
  if (!rt.cloudLoaded) {
    rt.cloudLoaded = true;
    (async () => {
      try {
        const localModels = await invoke("ollama_list_models").catch(() => []);
        rt.cloudOptions = (Array.isArray(localModels) ? localModels : [])
          .filter(m => m?.name && !/cloud/i.test(m.name))
          .map(m => ({ value: "ollama|" + m.name, label: "Ollama lokaal · " + m.name }));
        const providers = await invoke("provider_list");
        const eligible = (Array.isArray(providers) ? providers : []).filter(p => p?.has_key && ["groq", "gemini", "openrouter", "cerebras", "mistral"].includes(p.id));
        const lists = await Promise.all(eligible.map(async p => {
          try {
            const models = await invoke("cloud_list_models", { provider: p.id });
            return (Array.isArray(models) ? models : []).map(model => ({ value: p.id + "|" + model, label: p.label + " · " + model }));
          } catch { return []; }
        }));
        rt.cloudOptions = [...rt.cloudOptions, ...lists.flat()];
        if (rt.preferredCloud && !rt.cloudOptions.some(o => o.value === rt.preferredCloud)) rt.preferredCloud = "";
      } catch (e) { rt.cloudError = String(e?.message ?? e); }
      rerender();
    })();
  }
  const run = async (busy, fn) => {
    if (rt.busy) return;
    rt.busy = busy; rt.message = ""; rerender();
    try { await fn(); } catch (e) { rt.message = String(e?.message ?? e); }
    rt.busy = ""; rerender();
  };
  const re = $("#sw-recheck"); if (re) re.onclick = () => { rt.status = null; rt.cloudLoaded = false; rt.cloudOptions = []; rt.cloudError = ""; load(); };
  const prep = $("#sw-prepare"); if (prep) prep.onclick = () => run("prep", async () => {
    await invoke("self_prepare"); rt.status = await invoke("self_status");
    rt.message = "Repo staat klaar."; addLog("Zelfwerk: repo opgehaald/bijgewerkt");
  });
  const plan = $("#sw-plan"); if (plan) plan.onclick = () => run("plan", async () => {
    if (!rt.task.trim()) throw new Error("Beschrijf eerst wat er moet veranderen.");
    if (rt.preferredCloud && !rt.preferredCloud.startsWith("ollama|") && !(await requireOwnerConfirmation("Het gekozen cloudmodel ontvangt de opdracht en geselecteerde repo-context. Controleer zelf dat het account van deze provider op een gratis (€0) plan staat; The Council kan facturering niet controleren. Er is geen betaalde fallback. Doorgaan?"))) return;
    rt.output = "";
    rt.plan = await invoke("self_work", {
      prompt: planPrompt(rt.task.trim()),
      mode: "plan",
      taskTitle: rt.task.trim().slice(0, 120),
      preferredAgent: rt.preferredAgent || "auto",
      cloudProvider: rt.preferredCloud ? rt.preferredCloud.split("|")[0] : null,
      cloudModel: rt.preferredCloud ? rt.preferredCloud.split("|").slice(1).join("|") : null,
    });
    addLog("Zelfwerk: plan gemaakt");
  });
  const go = $("#sw-run"); if (go) go.onclick = () => run("run", async () => {
    if (!hasAnyAgent(rt.status) && !rt.preferredCloud) throw new Error("Kies een lokale coding-CLI of een reeds verbonden gratis cloudmodel.");
    const cloudSelected = Boolean(rt.preferredCloud);
    const localModelSelected = rt.preferredCloud.startsWith("ollama|");
    const approvalText = localModelSelected
      ? "Het gekozen Ollama-model draait lokaal op deze pc. Alleen de goedgekeurde bestanden worden lokaal gelezen en aangepast; er wordt geen repo-code naar een externe provider gestuurd. De app controleert de patch en opent een PR. Er wordt niets gemerged. Doorgaan?"
      : cloudSelected
        ? "Het gekozen cloudmodel ontvangt de opdracht, het goedgekeurde plan en maximaal 4 geselecteerde repo-bestanden. Controleer zelf dat het account van deze provider op een gratis (€0) plan staat; The Council kan facturering niet controleren. De app controleert de patch, past alleen toegestane bestanden toe en opent een PR. Er wordt niets gemerged. Doorgaan?"
        : "De lokale AI-agent past nu de code aan op een nieuwe branch en opent een pull request. Er wordt niets gemerged. Doorgaan?";
    if (!(await requireOwnerConfirmation(approvalText))) return;
    rt.output = await invoke("self_work", {
      prompt: runPrompt(rt.task.trim(), rt.plan),
      mode: "uitvoeren",
      taskTitle: rt.task.trim().slice(0, 120),
      preferredAgent: rt.preferredAgent || "auto",
      cloudProvider: rt.preferredCloud ? rt.preferredCloud.split("|")[0] : null,
      cloudModel: rt.preferredCloud ? rt.preferredCloud.split("|").slice(1).join("|") : null,
    });
    rt.message = "Klaar. Bekijk de pull request op GitHub en merge als je tevreden bent."; addLog("Zelfwerk: uitgevoerd, pull request geopend");
  });
}

// ---- Eerlijke voortgangsbalk & optionele Web Audio geluidssignalen (Issue #19) ----

/**
 * Berekent een eerlijke voortgangsstand op basis van 7 echte mijlpalen.
 * Verzint nooit kunstmatige percentages: toont stap X/7 + lopende status.
 */
export function taskProgress(task) {
  const total = TASK_MILESTONES.length;
  const state = task?.state || "nieuw";
  const hasPlan = Boolean(task?.plan);
  switch (state) {
    case "nieuw":
      return { step: 1, total, phaseLabel: "Wachtrij", indeterminate: false, tone: "wait", ariaText: `Stap 1 van ${total}: in de wachtrij` };
    case "plannen":
      return { step: 3, total, phaseLabel: "AI maakt plan…", indeterminate: true, tone: "busy", ariaText: `Stap 3 van ${total}: AI maakt plan` };
    case "wacht":
      return { step: 4, total, phaseLabel: "Wacht op jouw goedkeuring", indeterminate: false, tone: "ask", ariaText: `Stap 4 van ${total}: wacht op goedkeuring` };
    case "goedgekeurd":
      return { step: 4, total, phaseLabel: "Goedgekeurd · wacht op start", indeterminate: false, tone: "wait", ariaText: `Stap 4 van ${total}: goedgekeurd, wacht op uitvoering` };
    case "bezig":
      return { step: 5, total, phaseLabel: "AI werkt aan code & tests…", indeterminate: true, tone: "busy", ariaText: `Stap 5 van ${total}: AI voert opdracht uit` };
    case "overdracht":
      return { step: 5, total, phaseLabel: "Checkpoint bewaard voor overdracht", indeterminate: false, tone: "ask", ariaText: `Stap 5 van ${total}: gepauzeerd, checkpoint bewaard` };
    case "vastgelopen":
      return { step: 5, total, phaseLabel: "Vastgelopen · 30+ min zonder voortgang", indeterminate: false, tone: "err", ariaText: `Stap 5 van ${total}: vastgelopen` };
    case "klaar":
      return { step: 7, total, phaseLabel: "Klaar · Pull Request open", indeterminate: false, tone: "done", ariaText: `Stap 7 van ${total}: klaar en pull request geopend` };
    case "fout": {
      const step = hasPlan ? 5 : 3;
      return { step, total, phaseLabel: "Onderbroken door fout", indeterminate: false, tone: "err", ariaText: `Stap ${step} van ${total}: mislukt` };
    }
    case "gestopt": {
      const step = hasPlan ? 4 : 1;
      return { step, total, phaseLabel: "Gestopt", indeterminate: false, tone: "wait", ariaText: `Stap ${step} van ${total}: gestopt` };
    }
    default:
      return { step: 1, total, phaseLabel: "In de rij", indeterminate: false, tone: "wait", ariaText: `Stap 1 van ${total}: in de wachtrij` };
  }
}

export function formatElapsed(startedAt, finishedAt = 0, now = Date.now()) {
  if (!startedAt || startedAt <= 0) return "";
  const end = finishedAt && finishedAt >= startedAt ? finishedAt : now;
  const secs = Math.max(0, Math.floor((end - startedAt) / 1000));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const remS = secs % 60;
  if (mins < 60) return `${mins}m ${String(remS).padStart(2, "0")}s`;
  const hrs = Math.floor(mins / 60);
  const remM = mins % 60;
  return `${hrs}u ${String(remM).padStart(2, "0")}m`;
}

/** Zorgt voor veilige, standaard gedempte (opt-in) geluidsinstellingen. */
export function ensureSoundPrefs(data) {
  if (!data || typeof data !== "object") {
    return { enabled: false, volume: 0.35, onApproval: true, onDone: true, onHandoff: true, onFailed: true };
  }
  if (!data.selfWorkSounds || typeof data.selfWorkSounds !== "object") {
    data.selfWorkSounds = { enabled: false, volume: 0.35, onApproval: true, onDone: true, onHandoff: true, onFailed: true };
  }
  const s = data.selfWorkSounds;
  s.enabled = Boolean(s.enabled);
  const vol = Number(s.volume);
  s.volume = Number.isFinite(vol) ? Math.min(1, Math.max(0.05, vol)) : 0.35;
  if (typeof s.onApproval !== "boolean") s.onApproval = true;
  if (typeof s.onDone !== "boolean") s.onDone = true;
  if (typeof s.onHandoff !== "boolean") s.onHandoff = true;
  if (typeof s.onFailed !== "boolean") s.onFailed = true;
  return s;
}

export const SOUND_PATTERNS = {
  approval: [523.25, 659.25],
  done: [523.25, 659.25, 783.99],
  handoff: [440, 392],
  failed: [329.63, 261.63],
};

/** Speelt een kort, subtiel Web Audio geluidssignaal (€0, geen externe bestanden). */
export function playTaskTone(eventType, volume = 0.35) {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (typeof Ctx !== "function") return false;
  const freqs = SOUND_PATTERNS[eventType] || SOUND_PATTERNS.approval;
  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const gainPeak = Math.min(0.4, Math.max(0.02, Number(volume) * 0.25));
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.0001, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + i * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.17);
    });
    if (typeof ctx.close === "function") {
      setTimeout(() => { try { ctx.close(); } catch { /* noop */ } }, freqs.length * 140 + 250);
    }
    return true;
  } catch {
    return false;
  }
}

export const notifiedTransitions = new WeakMap();

/**
 * Stuurt maximaal één geluidssignaal per echte statusovergang (nooit dubbel bij rerenders).
 * Retourneert het event-type als er een signaal is afgegaan, anders null.
 */
export function notifyTaskTransition(data, task, nextState, playFn = playTaskTone) {
  const prefs = ensureSoundPrefs(data);
  if (!prefs.enabled || !task?.id) return null;
  const map = { wacht: ["approval", prefs.onApproval], klaar: ["done", prefs.onDone], overdracht: ["handoff", prefs.onHandoff], fout: ["failed", prefs.onFailed] };
  const entry = map[nextState];
  if (!entry) return null;
  const [eventType, allowed] = entry;
  if (!allowed) return null;
  let seen = notifiedTransitions.get(data);
  if (!seen) { seen = new Set(); notifiedTransitions.set(data, seen); }
  const key = `${task.id}:${nextState}:${task.transitionSeq || 0}`;
  if (seen.has(key)) return null;
  seen.add(key);
  playFn(eventType, prefs.volume);
  return eventType;
}

export function renderProgressBar(task, esc) {
  const p = taskProgress(task);
  const colors = {
    wait: "#64748b",
    busy: "#38bdf8",
    ask: "#f59e0b",
    done: "#22c55e",
    err: "#ef4444",
  };
  const activeColor = colors[p.tone] || colors.wait;
  const segs = TASK_MILESTONES.map((name, idx) => {
    const num = idx + 1;
    const filled = num <= p.step;
    const current = num === p.step && p.indeterminate;
    const bg = filled ? activeColor : "rgba(148,163,184,0.22)";
    const opacity = current ? "0.75" : "1";
    const border = current ? `1px solid ${activeColor}` : "1px solid transparent";
    return `<span title="${esc(num + "/" + p.total + " " + name)}" style="flex:1;height:6px;border-radius:999px;background:${bg};opacity:${opacity};border:${border};transition:background 0.25s ease"></span>`;
  }).join("");
  const elapsed = formatElapsed(task.startedAt, task.finishedAt);
  return `<div class="tk-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${p.total}" aria-valuenow="${p.step}" aria-label="${esc(p.ariaText)}" style="margin:6px 0 4px">
<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.78rem;margin-bottom:4px">
  <span><b>Stap ${p.step}/${p.total}</b> · ${esc(p.phaseLabel)}${p.indeterminate ? " ⏳" : ""}</span>
  <span class="obs-muted">${elapsed ? `⏱ ${esc(elapsed)}` : ""}${task.agent ? `${elapsed ? " · " : ""}🤖 ${esc(task.agent)}` : ""}${task.updatedAt ? ` · bijgewerkt ${esc(task.updatedAt)}` : ""}</span>
</div>
<div style="display:flex;gap:3px;align-items:center">${segs}</div>
</div>`;
}

// ---- Taken op de achtergrond & doorlopende zelfontwikkeling (eigenaar 2026-12-15).
// Eén taak tegelijk in de repo; de chat blijft vrij; goedgekeurde stappen worden doorlopend afgewerkt.
export const TASK_STATES = {
  nieuw: ["In de rij", "tk-wait"], plannen: ["Maakt plan…", "tk-busy"], wacht: ["Wacht op jouw goedkeuring", "tk-ask"],
  goedgekeurd: ["Goedgekeurd, in de rij", "tk-wait"], bezig: ["Werkt eraan…", "tk-busy"], klaar: ["Klaar · pull request", "tk-done"],
  overdracht: ["Gepauzeerd (limiet) · checkpoint bewaard", "tk-ask"],
  vastgelopen: ["Vastgelopen · 30+ min zonder voortgang", "tk-err"],
  fout: ["Mislukt", "tk-err"], gestopt: ["Gestopt", "tk-wait"],
};

export const USAGE_LIMIT_RE = /usage|rate[_ ]?limit|quota|\b429\b|limit reached|credit|overloaded|capacity|duurde langer dan|timed? ?out|try again later|exhausted|too many requests/i;

// Ruis die een CLI op stderr zet vóór de echte fout: terminalwaarschuwingen, Node-deprecaties en
// "ripgrep niet gevonden". Zonder filter bestond de bewaarde fout (max. 600 tekens) alleen uit ruis.
export const CLI_NOISE_RE = /^(warning:|\(node:|\(use `node|ripgrep is not available|falling back to|deprecationwarning)/i;
export const CLI_NOISE_INLINE = /Warning:[^\n]*|Ripgrep is not available[^\n]*|\(node:\d+\)[^\n]*|\(Use `node --trace-deprecation[^\n]*/gi;

// Oudere opgeslagen fouten kunnen resten van ANSI-kleuren bevatten ("[31m ... [0m") doordat de
// escape eerder al was weggehaald. Die resten horen niet in de melding.
export const ANSI_LEFTOVER_RE = /\[(?:0|1|2|3[0-8]|4[0-8]|9[0-7])(?:;\d{1,2})*m/g;
export const GEMINI_UNTRUSTED_RE = /current folder is not trusted|not running in a trusted directory|GEMINI_CLI_TRUST_WORKSPACE/i;
export const GEMINI_UNTRUSTED_MESSAGE = "Gemini CLI vertrouwde de werkmap niet en stopte daarom. In de nieuwste versie van The Council start Gemini met --skip-trust en gebeurt dit niet meer. Werk The Council bij en klik op Opnieuw.";
