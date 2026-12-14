// Koppelt de Council-ronde aan het Chat-scherm. Houdt main.js zo klein mogelijk gewijzigd.
import { refreshConnections } from "./connections.js";
import { messagesForProject } from "./project-chat.js";
import { readContextFiles, buildFileContext, ensureLibraryData } from "./library.js";
import { ensureCouncilPrefs, roundMembers, runCouncilRound, messagesToPrompt, memberLabel, clip, MAX_QUESTION_CHARS, applyRoundHealth } from "./council-round.js";

export const councilStatus = { text: "", members: [], timeline: [], running: false };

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
  return `<aside class="act-panel"><div class="conn-head"><b>Live activiteit</b><span class="pill ${s.running ? "st-busy" : "st-done"}">${s.running ? "● Bezig" : "Rust"}</span></div>
${s.text ? `<p class="act-phase">${esc(s.text)}</p>` : ""}
${cards || `<p class="act-empty">Stel een vraag in Council-ronde. Hier zie je dan per AI wat die doet.</p>`}
${timeline ? `<h4>Tijdlijn</h4><ol class="act-timeline">${timeline}</ol>` : ""}</aside>`;
}

export function makeAsk(invoke) {
  return (member, messages) => member.kind === "cli"
    ? invoke("cli_chat", { tool: member.tool, prompt: messagesToPrompt(messages) })
    : invoke("cloud_chat", { provider: member.provider, model: member.model, messages });
}

/** Projectcontext (naam, beschrijving, instructies). */
export function projectContext(project) {
  if (!project) return "";
  return clip(`Project: ${project.name || ""}\nBeschrijving: ${project.description || ""}\nInstructies van de gebruiker: ${project.instructions || ""}`, 3000);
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
  const memories = (Array.isArray(data.memory) ? data.memory : []).slice(0, 20).map(m => `• ${m.category || "Algemeen"}: ${m.text || ""}`);
  if (!fields.length && !memories.length) return "";
  if (sharing === "ask" && !(typeof confirmFn === "function" && confirmFn("Mag de raad je profiel en herinneringen gebruiken voor deze vraag? (Zet 'Standaard delen' in Mijn profiel op 'Relevante profielvelden delen' om dit niet meer te vragen.)"))) return "";
  return clip(["Over de gebruiker (alleen gebruiken als het relevant is):", ...fields, ...(memories.length ? ["Herinneringen:", ...memories] : [])].join("\n"), 3000);
}

export function chatModeBar(data, esc) {
  const prefs = ensureCouncilPrefs(data);
  return `<div class="mode-bar"><label>Antwoord van: <select id="chat-mode"><option value="council" ${prefs.chatMode === "council" ? "selected" : ""}>Council-ronde (gratis AI's${prefs.claudeRole !== "uit" ? " + Claude" : ""})</option><option value="local" ${prefs.chatMode === "local" ? "selected" : ""}>Lokaal model (Ollama)</option></select></label>${ensureLibraryData(data).preferences.contextFiles.length && prefs.chatMode === "council" ? `<small>📎 ${data.preferences.contextFiles.length} bestand(en) uit de bibliotheek als context</small>` : ""}${councilStatus.text ? `<small class="council-status">${esc(councilStatus.text)}</small>` : ""}</div>`;
}

export function councilDetails(m, esc) {
  const c = m.council;
  if (!c || !Array.isArray(c.answers)) return "";
  const answers = c.answers.map(a => `<div class="council-answer ${a.ok ? "" : "err"}"><small>${esc(a.label)}${a.ms ? " · " + (a.ms / 1000).toFixed(1) + " s" : ""}</small><p>${esc(a.ok ? a.text : "Geen antwoord: " + a.error)}</p></div>`).join("");
  return `<details class="council-details"><summary>Bekijk het overleg · ${c.answers.filter(a => a.ok).length}/${c.answers.length} antwoorden · eindantwoord door ${esc(c.chair || "?")}</summary>${answers}${c.critique ? `<div class="council-answer"><small>Kritiek door ${esc(c.critic || "?")}</small><p>${esc(c.critique)}</p></div>` : ""}${(c.notes || []).map(n => `<small class="council-note">${esc(n)}</small>`).join("")}</details>`;
}

export async function councilSubmit({ data, text, invoke, runtime, activeProject, logMessage, addLog, recordMetric, save, shell, setBusy }) {
  const at = () => new Date().toLocaleString("nl-BE");
  const projectId = data.activeProjectId;
  const question = clip(text, MAX_QUESTION_CHARS);
  if (text.length > MAX_QUESTION_CHARS) data.chat.push({ role: "system", projectId, text: `Je bericht was langer dan ${MAX_QUESTION_CHARS} tekens en is ingekort.`, at: at() });
  const history = messagesForProject(data.chat, projectId)
    .filter(m => m.role === "user" || m.role === "assistant")
    .slice(-6).map(m => ({ role: m.role, content: m.text }));
  data.chat.push({ role: "user", text, projectId, at: at() });
  logMessage("user", text);
  setBusy(true);
  councilStatus.text = "Verbindingen controleren…";
  councilStatus.members = []; councilStatus.timeline = []; councilStatus.running = true;
  shell();
  let finalReply = "";
  try {
    await refreshConnections(runtime, invoke);
    const keys = Object.fromEntries(runtime.providers.map(p => [p.id, !!p.has_key]));
    const claudeAvailable = !!runtime.cli.find(s => s.tool === "claude")?.available;
    const { members, claudeChair, substitutes } = roundMembers(data, { keys, claudeAvailable });
    const personal = personalContext(data, typeof globalThis.confirm === "function" ? m => globalThis.confirm(m) : null);
    const files = await readContextFiles(data, invoke);
    const fileContext = buildFileContext(files);
    const result = await runCouncilRound({
      question, context: [projectContext(activeProject()), personal, fileContext].filter(Boolean).join("\n\n"), history, members, claudeChair,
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
  return finalReply;
}
