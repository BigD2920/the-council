// Koppelt de Council-ronde aan het Chat-scherm. Houdt main.js zo klein mogelijk gewijzigd.
import { refreshConnections } from "./connections.js";
import { messagesForProject } from "./project-chat.js";
import { readContextFiles, buildFileContext, ensureLibraryData } from "./library.js";
import { ensureCouncilPrefs, roundMembers, runCouncilRound, messagesToPrompt, memberLabel, clip, MAX_QUESTION_CHARS, applyRoundHealth } from "./council-round.js";
import { devTeamFor, DEV_ROLES, ensureApps } from "./apps.js";
import { knowledgeContext, memoryConsentFor, rememberFromMessage } from "./personal-memory.js";
import { SPECIALIST_ROLES, ensureSpecialistTeams, runSpecialistCollaboration, entryLabel, SCREEN_INJECTION_GUARD, isVisionModel, specialistRunView } from "./specialist-teams.js";

import { progressPanel as sharedProgressPanel } from "./ui/progress.js";

export const councilStatus = { text: "", members: [], timeline: [], running: false, specialistRun: null };

export const ACTIVITY_STATES = {
  wacht: { label: "Wacht", cls: "st-wait" },
  bezig: { label: "Denkt na", cls: "st-busy" },
  kritiek: { label: "Controleert", cls: "st-critic" },
  voorzitter: { label: "Voorzitter", cls: "st-chair" },
  klaar: { label: "Klaar", cls: "st-done" },
  fout: { label: "Fout", cls: "st-error" },
};

/** Houdt per AI de laatste status bij plus een korte tijdlijn (nieuwste bovenaan). */
export function recordActivity(status, label, state, text, bloc = "") {
  const entry = status.members.find(m => m.label === label);
  if (entry) Object.assign(entry, { state, text, bloc: bloc || entry.bloc });
  else status.members.push({ label, state, text, bloc });
  status.timeline.unshift({ at: new Date().toLocaleTimeString("nl-BE"), label, state, text });
  status.timeline.length = Math.min(status.timeline.length, 30);
}

export function activityPanel(esc) {
  const s = councilStatus;
  const cards = s.members.map(m => {
    const st = ACTIVITY_STATES[m.state] || ACTIVITY_STATES.wacht;
    return `<div class="act-member ${st.cls}"><div><i class="act-dot"></i><b>${esc(m.label)}</b></div><small>${esc(st.label)}${m.bloc ? " · " + esc(m.bloc) : ""}</small><p>${esc(m.text)}</p></div>`;
  }).join("");
  const timeline = s.timeline.slice(0, 12).map(t => `<li class="${(ACTIVITY_STATES[t.state] || ACTIVITY_STATES.wacht).cls}"><small>${esc(t.at)}</small> <b>${esc(t.label.split(" · ")[0])}</b>: ${esc(t.text)}</li>`).join("");
  const steps = s.members.map(m => ({ label: m.label.split(" · ")[0], state: m.state === "klaar" ? "klaar" : m.state === "fout" ? "fout" : m.state === "bezig" ? "bezig" : "wacht" }));
  const used = [...new Set(s.members.map(m => m.label.split(" · ")[0]))];
  return `<aside class="act-panel"><div class="conn-head"><b>Live activiteit</b><span class="pill ${s.running ? "st-busy" : "st-done"}">${s.running ? "● Bezig" : "Rust"}</span></div>
${s.text ? `<p class="act-phase">${esc(s.text)}</p>` : ""}
${s.specialistRun ? specialistRunView(s.specialistRun, esc) : ""}
${cards || `<p class="act-empty">Stel een vraag in Council-ronde. Hier zie je dan per AI wat die doet.</p>`}
${timeline ? `<h4>Tijdlijn</h4><ol class="act-timeline">${timeline}</ol>` : ""}
${sharedProgressPanel({ steps, used, title: "Stappen", usedTitle: "Gebruikt in deze sessie", footer: "" })}</aside>`;
}

export function makeAsk(invoke) {
  return (member, messages) => member.kind === "cli"
    ? invoke("cli_chat", { tool: member.tool, prompt: messagesToPrompt(messages) })
    : member.provider === "ollama"
      ? invoke("ollama_chat", { model: member.model, messages: messages.map(m => ({ role: m.role, content: String(m.content ?? "") })) })
      : invoke("cloud_chat", { provider: member.provider, model: member.model, messages });
}

/** Projectcontext (naam, beschrijving, instructies). */
export function projectContext(project) {
  if (!project) return "";
  return clip(`Project: ${project.name || ""}\nBeschrijving: ${project.description || ""}\nInstructies van de gebruiker: ${project.instructions || ""}`, 3000);
}

/**
 * Bibliotheekcontext voor de raad. Geeft de vraag mee zodat de lokale zoeker
 * de relevantste passages met bronregels kiest in plaats van altijd alle
 * geselecteerde bestanden vol te proppen.
 */
export function buildLibraryContext(files, question = "") {
  return buildFileContext(files, question);
}

/**
 * Profiel + herinneringen voor de raad, volgens "Standaard delen" in Mijn profiel:
 * "relevant" = altijd meesturen, "ask" = eerst vragen (confirmFn), "none" = nooit.
 * Eigenaar 2026-12-14: persoonlijke info mag gedeeld worden met de raad.
 */
export function personalContext(data, confirmFn) {
  const p = data.profile || {};
  const sharing = p.sharing || "ask";
  if (sharing === "none") return "";
  const fields = [["Naam", p.name], ["Woonplaats/regio", p.location], ["Werkervaring", p.workExperience], ["Opleiding", p.education], ["Vaardigheden", p.skills], ["Voorkeuren en doelen", p.preferences]]
    .filter(([, v]) => String(v || "").trim()).map(([k, v]) => `${k}: ${String(v).trim()}`);
  const memories = (Array.isArray(data.memory) ? data.memory : []).slice(0, 60).map(m => `• ${m.category || "Algemeen"}: ${m.text || ""}`);
  const knowledge = knowledgeContext(data);
  if (!fields.length && !memories.length && !knowledge) return "";
  if (sharing === "ask" && !(typeof confirmFn === "function" && confirmFn("Mag de raad je profiel en herinneringen gebruiken voor deze vraag? (Zet 'Standaard delen' in Mijn profiel op 'Relevante profielvelden delen' om dit niet meer te vragen.)"))) return "";
  return clip(["Over de gebruiker (gebruik dit zodat de gebruiker niets opnieuw hoeft uit te leggen; alleen wat relevant is voor de vraag):", ...fields, ...(memories.length ? ["Herinneringen:", ...memories] : []), ...(knowledge ? ["Kennisbestanden van de gebruiker:", knowledge] : [])].join("\n"), 14000);
}

export function chatModeBar(data, esc) {
  const prefs = ensureCouncilPrefs(data);
  const teams = ensureSpecialistTeams(data);
  const selectedTeam = prefs.chatTeam || "all";
  const teamOpts = [
    `<option value="all" ${selectedTeam === "all" ? "selected" : ""}>Alle raadsleden (standaard)</option>`,
    `<optgroup label="Raad: Top-3 teams">`,
    ...SPECIALIST_ROLES.map(r => `<option value="${esc(r.id)}" ${selectedTeam === r.id ? "selected" : ""}>${r.icon} Top-3 ${esc(r.label)} (${teams[r.id].length}/3)</option>`),
    `</optgroup><optgroup label="Ontwikkelteam (apps)">`,
    ...(ensureApps(data), DEV_ROLES.map(r => `<option value="${esc(r.id)}" ${selectedTeam === r.id ? "selected" : ""}>${r.icon} ${esc(r.label)} (${data.devTeam[r.id].length}/3)</option>`)),
    `</optgroup>`,
  ].join("");
  return `<div class="mode-bar"><label>Antwoord van: <select id="chat-mode"><option value="council" ${prefs.chatMode === "council" ? "selected" : ""}>Council-ronde (gratis AI's${prefs.claudeRole !== "uit" ? " + Claude" : ""})</option><option value="local" ${prefs.chatMode === "local" ? "selected" : ""}>Lokaal model (Ollama)</option></select></label>${prefs.chatMode === "council" ? `<label>Team/rol: <select id="chat-team">${teamOpts}</select></label>` : ""}${ensureLibraryData(data).preferences.contextFiles.length && prefs.chatMode === "council" ? `<small>📎 ${data.preferences.contextFiles.length} bestand(en) uit de bibliotheek</small>` : ""}${councilStatus.text ? `<small class="council-status">${esc(councilStatus.text)}</small>` : ""}</div>`;
}

export function councilDetails(m, esc, showSteps = false) {
  const c = m.council;
  if (!c || !Array.isArray(c.answers)) return "";
  const okAnswers = c.answers.filter(a => a.ok);
  const contributors = okAnswers.map(a => a.label.split(" · ")[0]);
  const contribHint = contributors.length > 1
    ? ` · bijdragers: ${contributors.slice(0, 3).join(", ")}${contributors.length > 3 ? ` +${contributors.length - 3}` : ""}`
    : "";
  const answers = c.answers.map(a => `<div class="council-answer ${a.ok ? "" : "err"}"><small>${esc(a.label)}${a.ms ? " · " + (a.ms / 1000).toFixed(1) + " s" : ""}</small><p>${esc(a.ok ? a.text : "Afgewezen / geen geldig antwoord: " + a.error)}</p></div>`).join("");
  return `<details class="council-details"${showSteps ? " open" : ""}><summary>Bekijk het overleg · ${okAnswers.length}/${c.answers.length} geldige antwoorden${esc(contribHint)} · synthese door ${esc(c.chair || "?")}</summary>${answers}${c.critique ? `<div class="council-answer"><small>Kritiek & foutencontrole door ${esc(c.critic || "?")}</small><p>${esc(c.critique)}</p></div>` : ""}${(c.notes || []).map(n => `<small class="council-note">${esc(n)}</small>`).join("")}</details>`;
}

export async function councilSubmit({ data, text, imageDataUrl = null, invoke, runtime, activeProject, logMessage, addLog, recordMetric, save, shell, setBusy }) {
  const at = () => new Date().toLocaleString("nl-BE");
  const projectId = data.activeProjectId;
  const question = clip(text || (imageDataUrl ? "Analyseer deze schermafbeelding en help mij verder." : ""), MAX_QUESTION_CHARS);
  if (text.length > MAX_QUESTION_CHARS) data.chat.push({ role: "system", projectId, text: `Je bericht was langer dan ${MAX_QUESTION_CHARS} tekens en is ingekort.`, at: at() });
  const history = messagesForProject(data.chat, projectId)
    .filter(m => m.role === "user" || m.role === "assistant")
    .slice(-6).map(m => ({ role: m.role, content: m.text }));
  data.chat.push({ role: "user", text: question, projectId, at: at(), ...(imageDataUrl ? { hasImage: true } : {}) });
  logMessage("user", imageDataUrl ? `[Met screenshot] ${question}` : question);
  setBusy(true);
  councilStatus.text = "Verbindingen controleren…";
  councilStatus.members = []; councilStatus.timeline = []; councilStatus.running = true; councilStatus.specialistRun = null;
  shell();
  let finalReply = "";
  let rememberWith = [];
  let handledByTeam = false;
  // Buiten het try-blok, zodat het na de ronde nog beschikbaar is (ReferenceError-fix).
  let memoryConsent = null;
  try {
    await refreshConnections(runtime, invoke);
    const keys = Object.fromEntries(runtime.providers.map(p => [p.id, !!p.has_key]));
    const claudeAvailable = !!runtime.cli.find(s => s.tool === "claude")?.available;
    const prefs = ensureCouncilPrefs(data);
    rememberWith = [...prefs.councilMembers, ...prefs.bench].filter(m => m.kind !== "cli" && keys[m.provider]).slice(0, 2);
    const teams = ensureSpecialistTeams(data);
    const selectedTeam = imageDataUrl ? "screen" : (prefs.chatTeam || "all");

    memoryConsent = memoryConsentFor(data, typeof globalThis.confirm === "function" ? m => globalThis.confirm(m) : null);
    const personal = personalContext(data, () => memoryConsent);
    const files = await readContextFiles(data, invoke);
    const fileContext = buildLibraryContext(files, question);
    const combinedContext = [projectContext(activeProject()), personal, fileContext].filter(Boolean).join("\n\n");

    // Als een screenshot is bijgevoegd óf een specifiek Top-3 specialistenteam is gekozen:
    if (imageDataUrl || (selectedTeam && selectedTeam !== "all")) {
      const dev = devTeamFor(data, selectedTeam);
      let specialists = ((dev ? dev.members : teams[selectedTeam]) || []).filter(m => m.kind === "cli" ? (!imageDataUrl && claudeAvailable) : !!keys[m.provider]);
      if (imageDataUrl && !specialists.length) {
        // Val automatisch terug op top 3 verbonden vision-modellen
        const visionPool = [];
        for (const m of [...prefs.councilMembers, ...prefs.bench]) {
          if (keys[m.provider] && m.provider !== "ollama" && isVisionModel(m.model)) visionPool.push({ kind: "cloud", provider: m.provider, model: m.model });
        }
        for (const [prov, list] of Object.entries(runtime.models || {})) {
          if (!keys[prov] || prov === "ollama") continue;
          for (const model of list) if (isVisionModel(model) && !visionPool.some(x => x.provider === prov && x.model === model)) {
            visionPool.push({ kind: "cloud", provider: prov, model });
          }
        }
        specialists = visionPool.slice(0, 3);
      }
      if (specialists.length) {
        // Herinneringen laten trekken door een echt gebruikt teamlid, ook als de raad/bank leeg is.
        const teamRemember = specialists.filter(m => m.kind !== "cli" && keys[m.provider]).slice(0, 2);
        if (teamRemember.length) rememberWith = teamRemember;
        specialists.forEach(m => recordActivity(councilStatus, entryLabel(m), "bezig", imageDataUrl ? "Analyseert screenshot…" : "Werkt in Top-3 team…", m.bloc || ""));
        shell();
        const res = await runSpecialistCollaboration({
          roleId: selectedTeam,
          roleOverride: dev ? { ...dev.role, label: "Ontwikkelteam · " + dev.role.label } : null,
          leader: dev && claudeAvailable && prefs.claudeRole !== "uit" ? { kind: "cli", tool: "claude", label: "Claude (premium)", bloc: "Amerika's" } : null,
          question,
          systemGuard: imageDataUrl ? SCREEN_INJECTION_GUARD : "",
          imageDataUrl,
          context: combinedContext,
          specialists,
          ask: makeAsk(invoke),
          onProgress: t => { councilStatus.text = t; shell(); },
          onLive: run => { councilStatus.specialistRun = run; shell(); },
        });
        for (const a of res.answers) {
          recordActivity(councilStatus, a.label, a.ok ? "klaar" : "fout", a.ok ? `Klaar (${(a.ms / 1000).toFixed(1)} s)` : clip(a.error, 120), a.member.bloc || "");
          recordMetric?.({ kind: imageDataUrl ? "vision" : "team", provider: a.member.provider || "cli", model: a.member.model || "claude", ok: a.ok, ms: a.ms, error: a.error });
        }
        const council = {
          chair: res.synthesizer,
          critic: res.checker,
          critique: res.critique,
          notes: [`Top-3 team: ${res.role.icon} ${res.role.label}`, ...(res.notes || [])],
          answers: res.answers.map(a => ({ label: a.label, ok: a.ok, text: a.ok ? clip(a.text, 8000) : "", error: a.ok ? "" : clip(a.error, 500), ms: a.ms })),
        };
        finalReply = res.final;
        data.chat.push({ role: "assistant", text: res.final, projectId, at: at(), council });
        logMessage("assistant", res.final);
        addLog(`Top-3 ${res.role.label}: ${council.answers.filter(a => a.ok).length}/${council.answers.length} specialisten + foutencontrole`);
        handledByTeam = true;
      } else if (imageDataUrl) {
        throw new Error("Geen verbonden vision-model gevonden voor deze screenshot. Koppel een Gemini- of OpenRouter :free vision-model bij AI-verbindingen of wijs een Top-3 Schermteam toe bij Council-leden.");
      }
    }

    if (!handledByTeam) {
      const { members, claudeChair, substitutes, benchPool } = roundMembers(data, { keys, claudeAvailable });
      const result = await runCouncilRound({
        question, context: combinedContext, history, members, claudeChair, benchPool,
        ask: makeAsk(invoke),
        onProgress: t => { councilStatus.text = t; shell(); },
        onActivity: (label, state, text, bloc) => { recordActivity(councilStatus, label, state, text, bloc); shell(); },
      });
      if (substitutes) result.notes.push(`${substitutes} invaller(s) van de bank deden mee.`);
      for (const n of applyRoundHealth(data, result.answers)) { result.notes.push(n); addLog(n); }
      for (const a of result.answers) {
        recordMetric?.({ kind: "council", provider: a.member.provider || a.member.tool || "cli", model: a.member.model || a.member.label || "claude", ok: !!(a.ok && a.text), ms: a.ms || 0, error: a.ok ? "" : a.error });
      }
      for (const f of files) if (f.error) result.notes.push(`Contextbestand ${f.path} niet gelezen: ${f.error}`);
      if (files.some(f => f.text)) result.notes.push(`Context: ${files.filter(f => f.text).map(f => f.path).join(", ")}`);
      const council = {
        chair: memberLabel(result.chair),
        critic: result.critic ? memberLabel(result.critic) : "",
        critique: result.critique,
        notes: result.notes,
        answers: result.answers.map(a => ({ label: memberLabel(a.member), ok: a.ok, text: a.ok ? clip(a.text, 8000) : "", error: a.ok ? "" : clip(a.error, 500), ms: a.ms })),
      };
      finalReply = result.final;
      data.chat.push({ role: "assistant", text: result.final, projectId, at: at(), council });
      logMessage("assistant", result.final);
      addLog(`Council-ronde: ${council.answers.filter(a => a.ok).length}/${council.answers.length} antwoorden, eindantwoord door ${council.chair}`);
    }
  } catch (error) {
    if (error?.answers) {
      for (const n of applyRoundHealth(data, error.answers)) addLog(n);
      for (const a of error.answers) {
        recordMetric?.({ kind: "council", provider: a.member.provider || a.member.tool || "cli", model: a.member.model || a.member.label || "claude", ok: false, ms: a.ms || 0, error: a.error });
      }
    }
    const msg = String(error?.message ?? error);
    data.chat.push({ role: "system", text: "Council-fout: " + msg, projectId, at: at() });
    recordActivity(councilStatus, "The Council", "fout", clip(msg.split("\n")[0], 160));
    logMessage("error", msg);
    addLog("Council-ronde mislukt");
  } finally {
    councilStatus.text = "";
    councilStatus.running = false;
    setBusy(false);
    save();
    shell();
  }
  // Blijvende feiten uit de vraag onthouden (op de achtergrond, faalt stil).
  if (finalReply && !imageDataUrl) rememberFromMessage({ data, question, members: rememberWith, ask: makeAsk(invoke), save, memoryConsent })
    .then(f => { if (f.length) { addLog(`${f.length} nieuw(e) feit(en) onthouden in Mijn geheugen`); shell(); } });
  return finalReply;
}
