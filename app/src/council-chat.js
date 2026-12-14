// Koppelt de Council-ronde aan het Chat-scherm. Houdt main.js zo klein mogelijk gewijzigd.
import { refreshConnections } from "./connections.js";
import { readContextFiles, buildFileContext, ensureLibraryData } from "./library.js";
import { ensureCouncilPrefs, roundMembers, runCouncilRound, messagesToPrompt, memberLabel, clip, MAX_QUESTION_CHARS } from "./council-round.js";

export const councilStatus = { text: "" };

export function makeAsk(invoke) {
  return (member, messages) => member.kind === "cli"
    ? invoke("cli_chat", { tool: member.tool, prompt: messagesToPrompt(messages) })
    : invoke("cloud_chat", { provider: member.provider, model: member.model, messages });
}

/** Projectcontext zonder profiel of persoonlijke herinneringen: die gaan niet naar cloud-AI's. */
export function projectContext(project) {
  if (!project) return "";
  return clip(`Project: ${project.name || ""}\nBeschrijving: ${project.description || ""}\nInstructies van de gebruiker: ${project.instructions || ""}`, 3000);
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

export async function councilSubmit({ data, text, invoke, runtime, activeProject, logMessage, addLog, save, shell, setBusy }) {
  const at = () => new Date().toLocaleString("nl-BE");
  const projectId = data.activeProjectId;
  const question = clip(text, MAX_QUESTION_CHARS);
  if (text.length > MAX_QUESTION_CHARS) data.chat.push({ role: "system", projectId, text: `Je bericht was langer dan ${MAX_QUESTION_CHARS} tekens en is ingekort.`, at: at() });
  const history = data.chat
    .filter(m => (m.role === "user" || m.role === "assistant") && (!m.projectId || m.projectId === projectId))
    .slice(-6).map(m => ({ role: m.role, content: m.text }));
  data.chat.push({ role: "user", text, projectId, at: at() });
  logMessage("user", text);
  setBusy(true);
  councilStatus.text = "Verbindingen controleren…";
  shell();
  try {
    await refreshConnections(runtime, invoke);
    const keys = Object.fromEntries(runtime.providers.map(p => [p.id, !!p.has_key]));
    const claudeAvailable = !!runtime.cli.find(s => s.tool === "claude")?.available;
    const { members, claudeChair } = roundMembers(data, { keys, claudeAvailable });
    const files = await readContextFiles(data, invoke);
    const fileContext = buildFileContext(files);
    const result = await runCouncilRound({
      question, context: [projectContext(activeProject()), fileContext].filter(Boolean).join("\n\n"), history, members, claudeChair,
      ask: makeAsk(invoke),
      onProgress: t => { councilStatus.text = t; shell(); },
    });
    for (const f of files) if (f.error) result.notes.push(`Contextbestand ${f.path} niet gelezen: ${f.error}`);
    if (files.some(f => f.text)) result.notes.push(`Context: ${files.filter(f => f.text).map(f => f.path).join(", ")}`);
    const council = {
      chair: memberLabel(result.chair),
      critic: result.critic ? memberLabel(result.critic) : "",
      critique: result.critique,
      notes: result.notes,
      answers: result.answers.map(a => ({ label: memberLabel(a.member), ok: a.ok, text: a.ok ? clip(a.text, 8000) : "", error: a.ok ? "" : clip(a.error, 500), ms: a.ms })),
    };
    data.chat.push({ role: "assistant", text: result.final, projectId, at: at(), council });
    logMessage("assistant", result.final);
    addLog(`Council-ronde: ${council.answers.filter(a => a.ok).length}/${council.answers.length} antwoorden, eindantwoord door ${council.chair}`);
  } catch (error) {
    const msg = String(error?.message ?? error);
    data.chat.push({ role: "system", text: "Council-fout: " + msg, projectId, at: at() });
    logMessage("error", msg);
    addLog("Council-ronde mislukt");
  } finally {
    councilStatus.text = "";
    setBusy(false);
    save();
    shell();
  }
}
