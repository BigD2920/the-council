import { AGENT_OPTIONS, SELFWORK_TRACKS, SELF_IMPROVEMENT_TASK, extractAgentLabel, hasAnyAgent, planPrompt, runPrompt } from "./selfwork-ui.js";
import { TASK_STATES, ensureSoundPrefs, notifyTaskTransition, playTaskTone, renderProgressBar } from "./selfwork-uitvoering.js";
import { COOLDOWN_OPTIONS, addTask, buildHandoffPrompt, cleanCliError, ensureAutoResumePrefs, ensureTasks, formatCooldownRemaining, isUsageLimitError, parseCheckpointError, prLink } from "./selfwork-taken.js";
import { resetImprovementCycleProposals } from "./improvement.js";
import { taskErrorCard } from "./error-card.js";
import { attentionInfo, attentionStrip, formatWaiting, sortTasksForAttention } from "./task-attention.js";
import { taskTimelineHtml } from "./task-timeline.js";
import { maybeNotify, attentionTasks } from "./attention-notify.js";
import { whoIsBusy, teamSummary } from "./team-view.js";
import { boardSummary } from "./task-board.js";
import { inputCardHtml, buildInputCard } from "./input-card.js";

// De doorlopende takenrij: de takenlijst (tasksPanel), doorlopende verwerking (processTasks)
// en het toevoegen van een zelfverbeteringsvoorstel.
/** Zet een zelfverbeteringsvoorstel als taak in de wachtrij (wacht op eigenaar-goedkeuring). */
export function enqueueSelfImprovementProposal(data) {
  return addTask(data, SELF_IMPROVEMENT_TASK, { track: "self-improvement-proposal" });
}

/** Zet de zelfverbetering op 0: wist oude zelfverbeter-taken en open cyclusvoorstellen. */
export function resetSelfImprovement(data) {
  if (!data || typeof data !== "object") return { tasks: 0, proposals: 0 };
  const tasks = Array.isArray(data.selfTasks) ? data.selfTasks : [];
  const kept = tasks.filter(t => t.track !== "self-improvement-proposal");
  const removedTasks = tasks.length - kept.length;
  data.selfTasks = kept;
  const removedProposals = resetImprovementCycleProposals(data);
  data.selfWorkPaused = false;
  return { tasks: removedTasks, proposals: removedProposals };
}

/** Handmatige start vanaf 0: wis de oude zoektocht en zet één nieuwe kritische zelfanalyse klaar. */
export function startSelfImprovementFromZero(data) {
  const reset = resetSelfImprovement(data);
  const task = enqueueSelfImprovementProposal(data);
  return { reset, task };
}
export function tasksPanel(data, rt, esc, { open = false } = {}) {
  const tasks = ensureTasks(data);
  const sounds = ensureSoundPrefs(data);
  const autoRes = ensureAutoResumePrefs(data);
  const paused = data.selfWorkPaused === true;
  const active = tasks.filter(t => !["klaar", "fout", "gestopt", "overdracht"].includes(t.state)).length;
  const handoffCount = tasks.filter(t => t.state === "overdracht").length;
  const doneCount = tasks.filter(t => t.state === "klaar").length;
  const waitingCount = tasks.filter(t => t.state === "wacht" && t.plan).length;
  const attentionCount = attentionTasks(tasks).length;
  const prefAgent = data.selfWorkAgent || rt?.preferredAgent || "auto";
  const agentOpts = AGENT_OPTIONS.map(([val, lbl]) => `<option value="${val}" ${prefAgent === val ? "selected" : ""}>${esc(lbl)}</option>`).join("");
  const trackButton = tr =>
    `<button data-task-track="${esc(tr.id)}" title="${esc(tr.description)}">${tr.icon} ${esc(tr.label)} (${tr.steps.length})</button>`;
  const primaryTracks = SELFWORK_TRACKS.slice(0, 4).map(trackButton).join("");
  const moreTracks = SELFWORK_TRACKS.slice(4).map(trackButton).join("");
  const soundControls = `<details style="margin:6px 0"><summary style="cursor:pointer;font-size:0.84rem">🔔 Geluidssignalen (${sounds.enabled ? `aan · ${Math.round(sounds.volume * 100)}%` : "uit / gedempt"}) · 🤖 AI-keuze · 🔄 Auto-hervat (${autoRes.enabled ? `${autoRes.cooldownMin}m` : "uit"})</summary>
<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:6px;font-size:0.84rem">
  <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="tk-sound-enabled" ${sounds.enabled ? "checked" : ""}> Geluid bij taak-mijlpalen</label>
  <label style="display:inline-flex;align-items:center;gap:4px">Volume <input type="range" id="tk-sound-vol" min="0.1" max="1" step="0.05" value="${sounds.volume}"></label>
  <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="tk-sound-approval" ${sounds.onApproval ? "checked" : ""}> Goedkeuring</label>
  <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="tk-sound-done" ${sounds.onDone ? "checked" : ""}> Klaar</label>
  <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="tk-sound-handoff" ${sounds.onHandoff ? "checked" : ""}> Overdracht</label>
  <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="tk-sound-failed" ${sounds.onFailed ? "checked" : ""}> Fout</label>
  <button type="button" id="tk-sound-test">🔊 Test geluid</button>
  <label style="display:inline-flex;align-items:center;gap:4px">Lokale AI: <select id="tk-agent-select">${agentOpts}</select></label>
  <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="tk-autoresume-enabled" ${autoRes.enabled ? "checked" : ""}> 🔄 Automatisch hervatten na limiet</label>
  <label style="display:inline-flex;align-items:center;gap:4px">Wachttijd: <select id="tk-autoresume-min">${COOLDOWN_OPTIONS.map(m => `<option value="${m}" ${autoRes.cooldownMin === m ? "selected" : ""}>${m} min</option>`).join("")}</select></label>
</div></details>`;
  const rows = sortTasksForAttention(tasks).slice(0, 15).map(t => {
    const [label, cls] = TASK_STATES[t.state] || TASK_STATES.nieuw;
    const att = attentionInfo(t);
    const waitNote = att && att.since ? formatWaiting(att.since) : "";
    const pr = prLink(t.output) || t.draftPr || "";
    const cooldownNote = t.state === "overdracht" && autoRes.enabled ? formatCooldownRemaining(t.retryAfter) : "";
    const errorText = t.error ? cleanCliError(t.error) : "";
    const handoffBlock = (t.state === "overdracht" || t.checkpointBranch)
      ? `<div class="conn-result ok"><small>🛟 Werk niet verloren — bewaard voor overdracht${t.checkpointBranch ? ` op branch <code>${esc(t.checkpointBranch)}</code>` : ""}${t.checkpointCommit ? ` (commit <code>${esc(t.checkpointCommit)}</code>)` : ""}${t.changedFiles?.length ? ` · ${t.changedFiles.length} bestand(en)` : ""}${cooldownNote ? ` · 🔄 ${esc(cooldownNote)}` : ""}</small>${errorText ? `<p>${esc(errorText)}</p>` : ""}<div class="backup-actions"><button class="primary" data-task-resume="${t.id}">▶ Verderwerken vanaf checkpoint</button><button data-task-copy-handoff="${t.id}">📋 Kopieer overdrachtsprompt voor andere AI</button>${t.draftPr ? `<a class="obs-get-link" href="${esc(t.draftPr)}" target="_blank" rel="noopener noreferrer">Draft PR bekijken ↗</a>` : ""}</div><details><summary>Overdrachtsprompt bekijken (voor Antigravity / ChatGPT / Copilot / Gemini / andere pc)</summary><pre class="sw-pre">${esc(buildHandoffPrompt(t))}</pre></details></div>`
      : "";
    return `<li class="tk ${cls}"><div class="tk-head"><i></i><b>${esc(t.text.split("\n")[0].slice(0, 120))}</b><span>${label}</span></div>
${renderProgressBar(t, esc)}
<small class="obs-muted">${esc(t.at)}${waitNote ? ` · wacht al ${esc(waitNote)}` : ""}${t.track ? ` · spoor: ${esc(t.track)}` : ""}${pr ? ` · <a href="${esc(pr)}" target="_blank" rel="noopener noreferrer">${t.state === "overdracht" ? "draft PR ↗" : "pull request ↗"}</a>` : ""}</small>
${t.state === "wacht" ? `<details open><summary>Plan</summary><pre class="sw-pre">${esc(t.plan)}</pre></details><div class="backup-actions"><button class="primary" data-task-ok="${t.id}">✓ Goedkeuren en uitvoeren</button><button class="reject" data-task-stop="${t.id}">Niet doen</button></div>` : ""}
${t.state === "overdracht" ? handoffBlock : ""}
${t.state === "klaar" && t.output ? `<details><summary>Resultaat</summary><pre class="sw-pre">${esc(t.output)}</pre></details>` : ""}
${taskTimelineHtml(t, esc)}
${t.state === "fout" ? `${taskErrorCard(t, errorText, esc)}${t.checkpointBranch ? handoffBlock : ""}` : ""}
${t.state === "gestopt" ? `<small class="obs-muted">Gestopt.</small> <button data-task-retry="${t.id}">Opnieuw</button>` : ""}
${["nieuw", "goedgekeurd"].includes(t.state) ? `<button class="reject" data-task-stop="${t.id}">Stoppen</button>` : ""}</li>`;
  }).join("");
  return `<details class="panel tk-panel" ${open || active || handoffCount ? "open" : ""}><summary><b>🛠️ Doorlopende takenrij</b> <span class="pill ${active && !paused ? "st-busy" : ""}">${paused ? "gepauzeerd" : `${active} actief`}${handoffCount ? ` · 🛟 ${handoffCount} overdracht` : ""} · ${doneCount} klaar · ${tasks.length} totaal${attentionCount > 0 ? ` · 🔔 ${attentionCount} aandacht` : ""}</span></summary>
<p class="obs-muted">The Council werkt stap voor stap aan de repo; bij een limiet neemt de tweede AI over en blijft het werk bewaard.</p>
<p class="obs-muted">Zelfverbetering start alleen wanneer jij klikt en begint steeds vanaf 0: oude zelfverbeter-taken en open cyclusvoorstellen worden eerst gewist${data.selfImproveStartedAt ? ` · laatst gestart: ${esc(data.selfImproveStartedAt)}` : ""}.</p>
${attentionStrip(tasks, esc)}
<p class="obs-muted" style="margin:4px 0;font-size:0.84rem">👥 ${esc(whoIsBusy(tasks))} · 📋 Bord: ${boardSummary(tasks).columns.map(c => `${c.label} ${c.count}`).join(", ")}</p>
<div class="tk-start-grid"><button class="primary" id="tk-self-improve">🔄 Zoek zelf verbeterkansen vanaf 0 (manueel)</button>${primaryTracks}${waitingCount > 1 ? `<button class="primary" id="tk-approve-all">✓ Alle ${waitingCount} plannen goedkeuren</button>` : ""}<button id="tk-toggle-pause">${paused ? "▶ Hervat takenrij" : "⏸ Pauzeer takenrij"}</button></div>
${moreTracks ? `<details class="tk-more"><summary>Meer stappenplannen (${SELFWORK_TRACKS.length - 4})</summary><div class="tk-start-grid">${moreTracks}</div></details>` : ""}
${soundControls}
${rows ? `<ul class="tk-list">${rows}</ul>` : `<p class="obs-muted">Nog geen taken. Kies hierboven een doorlopend ontwikkelspoor (bijv. 🎙️ Voicechat) of stuur een bericht met <b>🛠️ Als taak</b> in de chat.</p>`}</details>`;
}

/** Werkt de takenrij doorlopend af op de achtergrond (multi-AI, eerlijke voortgang, optionele geluiden en WIP-checkpoints). */
export async function processTasks({ getData, rt, invoke, save, addLog, rerender, playSound = playTaskTone }) {
  if (rt.running) return;
  if (getData()?.selfWorkPaused === true) return;
  const next = () => {
    const d = getData();
    if (d?.selfWorkPaused === true) return null;
    const list = ensureTasks(d).slice().reverse();
    return list.find(t => t.state === "goedgekeurd") || list.find(t => t.state === "nieuw") || null;
  };
  let t = next();
  if (!t) return;
  rt.running = true;
  try {
    while (t) {
      const planning = t.state === "nieuw";
      const dataRef = getData();
      t.state = planning ? "plannen" : "bezig";
      if (!t.startedAt) t.startedAt = Date.now();
      t.finishedAt = 0;
      t.updatedAt = new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
      save(); rerender();
      try {
        const st = await invoke("self_status");
        const cloudChoice = planning ? String(rt?.preferredCloud || "") : (t.cloudProvider && t.cloudModel ? `${t.cloudProvider}|${t.cloudModel}` : "");
        const cloudParts = cloudChoice ? cloudChoice.split("|") : [];
        const cloudProvider = cloudParts[0] || "";
        const cloudModel = cloudParts.slice(1).join("|");
        const cloudReady = Boolean(cloudProvider && cloudModel);
        if (!st?.git || (!hasAnyAgent(st) && !cloudReady)) throw new Error("Git of een gekozen lokale/cloud-AI ontbreekt. Kies een model bij Zelf verbeteren.");
        if (planning && cloudReady) {
          if (cloudProvider !== "ollama") {
            if (typeof globalThis.confirm !== "function") throw new Error("Cloud-uitvoering geblokkeerd: expliciete bevestiging is niet beschikbaar.");
            if (!globalThis.confirm("Het gekozen cloudmodel ontvangt de opdracht en geselecteerde repo-context voor een read-only voorstel. Controleer dat het account gratis (€0) is. Er is geen betaalde fallback. Doorgaan?")) {
              t.state = "nieuw"; dataRef.selfWorkPaused = true; save(); rerender(); return;
            }
          }
          t.cloudProvider = cloudProvider;
          t.cloudModel = cloudModel;
        }
        if (!planning && t.cloudProvider && t.cloudModel && t.cloudProvider !== "ollama") {
          if (typeof globalThis.confirm !== "function") throw new Error("Cloud-uitvoering geblokkeerd: expliciete bevestiging is niet beschikbaar.");
          if (!globalThis.confirm("Het goedgekeurde voorstel wordt uitgevoerd door het gekozen cloudmodel. Maximaal vier goedgekeurde bestanden en repo-context worden gedeeld. Controleer dat het account gratis (€0) is. Doorgaan?")) {
            t.state = "goedgekeurd"; dataRef.selfWorkPaused = true; save(); rerender(); return;
          }
        }
        if (!planning && st.gh_authenticated === false) throw new Error("GitHub CLI is niet aangemeld. Open een terminal en voer `gh auth login` uit.");
        if (!planning && st.repo_write_access === false) throw new Error("Je GitHub-account heeft geen schrijfrechten op BigD2920/the-council.");
        await invoke("self_prepare");
        const taskTitle = t.text.split("\n")[0].slice(0, 120);
        const preferredAgent = dataRef?.selfWorkAgent || rt?.preferredAgent || "auto";
        if (planning) {
          t.plan = await invoke("self_work", { prompt: planPrompt(t.text), mode: "plan", taskTitle, preferredAgent, cloudProvider: t.cloudProvider || null, cloudModel: t.cloudModel || null });
          const detected = extractAgentLabel(t.plan);
          if (detected) t.agent = detected;
          t.state = "wacht";
          t.waitingSince = Date.now();
          t.transitionSeq = (t.transitionSeq || 0) + 1;
          t.updatedAt = new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
          notifyTaskTransition(dataRef, t, "wacht", playSound);
          addLog("Taak: plan klaar, wacht op goedkeuring");
          const notif = maybeNotify(ensureTasks(dataRef), dataRef.lastNotify || 0, Date.now(), { appName: "The Council" });
          if (notif) {
            dataRef.lastNotify = Date.now();
            dataRef.pendingNotification = notif;
          }
        } else {
          const payload = { prompt: runPrompt(t.text, t.plan), mode: "uitvoeren", taskTitle, preferredAgent, cloudProvider: t.cloudProvider || null, cloudModel: t.cloudModel || null };
          if (t.checkpointBranch) payload.resumeBranch = t.checkpointBranch;
          t.output = await invoke("self_work", { ...payload });
          const detected = extractAgentLabel(t.output);
          if (detected) t.agent = detected;
          t.state = "klaar";
          t.finishedAt = Date.now();
          t.retryAfter = 0;
          t.transitionSeq = (t.transitionSeq || 0) + 1;
          t.updatedAt = new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
          t.error = "";
          notifyTaskTransition(dataRef, t, "klaar", playSound);
          addLog("Taak klaar" + (prLink(t.output) ? ": " + prLink(t.output) : ""));
        }
      } catch (e) {
        const parsed = parseCheckpointError(e?.message ?? e);
        if (parsed.branch) t.checkpointBranch = parsed.branch;
        if (parsed.commit) t.checkpointCommit = parsed.commit;
        if (parsed.draftPr) t.draftPr = parsed.draftPr;
        if (parsed.files.length) t.changedFiles = parsed.files;
        t.error = cleanCliError(parsed.cleanMessage);
        t.finishedAt = Date.now();
        t.transitionSeq = (t.transitionSeq || 0) + 1;
        t.updatedAt = new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
        const limitHit = isUsageLimitError(parsed.reason) || isUsageLimitError(parsed.cleanMessage);
        if (parsed.hasCheckpoint || limitHit) {
          t.state = "overdracht";
          const ar = ensureAutoResumePrefs(dataRef);
          if (limitHit) {
            dataRef.selfWorkPaused = true;
            if (ar.enabled && (Number(t.autoRetryCount) || 0) < ar.maxRetries) {
              t.retryAfter = Date.now() + ar.cooldownMin * 60_000;
            }
          }
          notifyTaskTransition(dataRef, t, "overdracht", playSound);
          const notifOver = maybeNotify(ensureTasks(dataRef), dataRef.lastNotify || 0, Date.now(), { appName: "The Council" });
          if (notifOver) { dataRef.lastNotify = Date.now(); dataRef.pendingNotification = notifOver; }
          addLog(
            parsed.hasCheckpoint
              ? `Taak gepauzeerd: checkpoint bewaard op ${parsed.branch}${parsed.draftPr ? " (" + parsed.draftPr + ")" : ""}`
              : "Taak gepauzeerd door usage-limiet (plan & voortgang bewaard voor overdracht)"
          );
        } else {
          t.state = "fout";
          notifyTaskTransition(dataRef, t, "fout", playSound);
          const notifErr = maybeNotify(ensureTasks(dataRef), dataRef.lastNotify || 0, Date.now(), { appName: "The Council" });
          if (notifErr) { dataRef.lastNotify = Date.now(); dataRef.pendingNotification = notifErr; }
          addLog("Taak mislukt");
        }
      }
      save(); rerender();
      t = next();
    }
  } finally { rt.running = false; }
}