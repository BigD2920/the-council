const OWNER_INPUT_PREFIX = "[owner-input]";
const REGISTRY_POLL_MS = 60_000;
const TERMINAL_STATUSES = new Set(["done", "failed", "cancelled"]);
const TASK_STATES = {
  claimed: ["Geclaimd", "tk-wait"],
  in_progress: ["Bezig", "tk-busy"],
  blocked: ["Geblokkeerd", "tk-err"],
  done: ["Klaar", "tk-done"],
  failed: ["Mislukt", "tk-err"],
  cancelled: ["Geannuleerd", "tk-wait"],
};

const safeRepoUrl = url => /^https:\/\/github\.com\/BigD2920\/the-council\/pull\/\d+$/.test(String(url || ""));
const cleanText = value => String(value || "").trim().replace(/\s+/g, " ");
const isOwnerInput = blocker => String(blocker || "").startsWith(OWNER_INPUT_PREFIX);

export function hasOwnerInputRequest(task) {
  return Array.isArray(task?.blockers) && task.blockers.some(isOwnerInput);
}

export function shouldNotifyInput(previousTask, nextTask, soundEnabled) {
  const alreadyWaiting = typeof previousTask === "boolean"
    ? previousTask
    : hasOwnerInputRequest(previousTask);
  return soundEnabled && hasOwnerInputRequest(nextTask) && !alreadyWaiting;
}

export function taskNeedsAttention(task, now = Date.now(), maxAgeMs = 4 * 60 * 60 * 1000) {
  if (TERMINAL_STATUSES.has(task.status)) return false;
  if (task.status === "blocked") return true;
  const heartbeat = Number(task.heartbeat_at) * 1000;
  return !Number.isFinite(heartbeat) || now - heartbeat > maxAgeMs;
}

function taskStatus(task) {
  if (hasOwnerInputRequest(task)) return ["Jouw input nodig", "tk-ask"];
  return TASK_STATES[task.status] || TASK_STATES.claimed;
}

function formatHeartbeat(value) {
  const timestamp = Number(value) * 1000;
  return Number.isFinite(timestamp) && timestamp > 0
    ? new Date(timestamp).toLocaleString("nl-BE")
    : "onbekend";
}

function taskCard(task, esc) {
  const [label, stateClass] = taskStatus(task);
  const stale = taskNeedsAttention(task);
  const files = (task.claimed_paths || []).map(path => `<code>${esc(path)}</code>`).join(" ");
  const blockers = (task.blockers || []).map(blocker =>
    `<p class="${isOwnerInput(blocker) ? "coord-stale" : "obs-err"}">${esc(String(blocker).replace(OWNER_INPUT_PREFIX, "Input gevraagd:").trim())}</p>`
  ).join("");
  return `<article class="coord-card ${stale ? "coord-attention" : ""}">
    <div class="conn-head"><b>${esc(task.title || task.id)}</b><span class="pill ${stateClass}">${label}</span></div>
    <p>${esc(task.agent)} · ${esc(task.provider)}${task.issue_number ? ` · Issue #${esc(task.issue_number)}` : ""}</p>
    <small>Fase: ${esc(task.phase || "—")} · Heartbeat: ${esc(formatHeartbeat(task.heartbeat_at))}</small>
    ${stale && !hasOwnerInputRequest(task) ? `<small class="coord-stale">Heartbeat verlopen — controleer bij de agent voordat je werk opnieuw toewijst.</small>` : ""}
    ${task.branch ? `<small>Branch: <code>${esc(task.branch)}</code></small>` : ""}
    ${task.next_action ? `<small>Volgende actie: ${esc(task.next_action)}</small>` : ""}
    ${blockers}
    ${files ? `<details><summary>Geclaimde bestanden</summary><p>${files}</p></details>` : ""}
    ${safeRepoUrl(task.pull_request_url) ? `<a href="${esc(task.pull_request_url)}" target="_blank" rel="noopener noreferrer">Pull request bekijken ↗</a>` : ""}
    ${!TERMINAL_STATUSES.has(task.status) ? `<div class="backup-actions">
      <button data-task-progress="${esc(task.id)}">Fase bijwerken</button>
      <button data-task-input="${esc(task.id)}">🔔 Vraag input</button>
      <button data-task-block="${esc(task.id)}">Blokkade melden</button>
      <button data-task-release="done" data-task-id="${esc(task.id)}">Afronden</button>
      <button class="reject" data-task-release="cancelled" data-task-id="${esc(task.id)}">Vrijgeven</button>
    </div>` : ""}
  </article>`;
}

export function collaborationView(data, runtime, esc) {
  const tasks = Array.isArray(runtime.board?.tasks) ? runtime.board.tasks : [];
  const active = tasks.filter(task => !TERMINAL_STATUSES.has(task.status));
  const sortedTasks = [...tasks].sort((a, b) => Number(b.updated_at || 0) - Number(a.updated_at || 0));
  return `<div class="intro"><div><h2>Raad + App Builder: samen verbeteren</h2><p>Dit bord is de gedeelde taakregistratie voor agents. De Raad kan onderzoek, plannen en kritiek bundelen; het App Builder-ontwikkelteam voert goedgekeurd codewerk uit via geïsoleerde branches en PR's. Jij blijft eigenaar van goedkeuring en merge.</p></div><button id="coord-refresh" ${runtime.loading ? "disabled" : ""}>${runtime.loading ? "Vernieuwen…" : "↻ Vernieuwen"}</button></div>
  <div class="panel">
    <div class="paneltitle"><h3>Gedeelde registratie</h3><span class="pill ${runtime.loaded ? "conn-ok" : "conn-off"}">${runtime.loaded ? `${active.length} actieve taak/taken` : "Niet verbonden"}</span></div>
    <p>Taken staan in <code>coordination/tasks.json</code> in je privé-datarepo. De app gebruikt de bestaande GitHub-sleutel uit <b>Instellingen → Updates en synchronisatie</b>; die heeft <b>Contents: Read and write</b> nodig op uitsluitend <b>BigD2920/the-council-data</b>. De registry bevat alleen taakmetadata, nooit privéchats of sleutels.</p>
    <p>Agent/provider-identiteiten zijn zelf opgegeven, geen geverifieerde accounts. Claims overlappen op exacte bestanden of mappen; afgeronde, mislukte of geannuleerde taken geven hun claim vrij. Verlopen heartbeats worden alleen gemarkeerd.</p>
    ${runtime.error ? `<div class="conn-result err"><p>${esc(runtime.error)}</p></div>` : ""}
    ${runtime.message ? `<div class="conn-result ${runtime.messageIsError ? "err" : "ok"}"><p>${esc(runtime.message)}</p></div>` : ""}
  </div>
  <div class="panel">
    <div class="paneltitle"><h3>Werk veilig claimen</h3><span class="pill">Eerst claimen, dan edits</span></div>
    <p>Gebruik alleen een korte, veilige taaksamenvatting en exacte repo-paden. Geen privéchat, persoonlijke gegevens, API-sleutels of screenshots.</p>
    <div class="coord-form">
      <label>Agent<input id="coord-agent" maxlength="80" placeholder="Bijv. Copilot"></label>
      <label>Provider<input id="coord-provider" maxlength="80" placeholder="Bijv. GitHub Copilot"></label>
      <label class="coord-wide">Taak<textarea id="coord-task" maxlength="240" rows="2" placeholder="Korte omschrijving van het werk"></textarea></label>
      <label>Issue (optioneel)<input id="coord-issue" type="number" min="1" max="999999" placeholder="20"></label>
      <label>Branch (optioneel)<input id="coord-branch" maxlength="240" placeholder="ai/copilot/korte-taak"></label>
      <label class="coord-wide">Exacte bestanden (één repo-pad per regel)<textarea id="coord-files" maxlength="8000" rows="3" placeholder="app/src/collaboration.js"></textarea></label>
    </div>
    <button class="primary" id="coord-claim" ${runtime.busy ? "disabled" : ""}>${runtime.busy ? "Claim controleren…" : "＋ Claim werk"}</button>
    <div class="conn-row coord-sound">
      <label class="obs-check"><input id="coord-sound-enabled" type="checkbox" ${data.preferences?.coordinationSound === false ? "" : "checked"}> Geluid als een taak om mijn input vraagt</label>
      <button id="coord-sound-test">Test geluid</button>
      ${runtime.soundError ? `<small class="obs-err">${esc(runtime.soundError)}</small>` : ""}
    </div>
  </div>
  <h3 class="conn-section">Gedeelde taken (${tasks.length})</h3>
  <div class="coord-grid">${sortedTasks.map(task => taskCard(task, esc)).join("") || `<p class="obs-muted">${runtime.loaded ? "Nog geen gedeelde taken." : "Verbind de bestaande GitHub-sleutel in Instellingen en vernieuw."}</p>`}</div>
  <small class="obs-muted">De registry coördineert werk, maar start geen agents of provider-aanroepen. Council + App Builder-automatisering blijft een aparte volgende stap; er gebeurt nooit een automatische merge.</small>`;
}

function playTone(runtime) {
  if (!runtime.audioContext || runtime.audioContext.state !== "running") return false;
  const now = runtime.audioContext.currentTime;
  const oscillator = runtime.audioContext.createOscillator();
  const gain = runtime.audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(660, now);
  oscillator.frequency.setValueAtTime(880, now + 0.12);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
  oscillator.connect(gain);
  gain.connect(runtime.audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.3);
  return true;
}

function flushPendingAlerts(runtime) {
  for (const taskId of runtime.pendingInputAlerts) {
    if (runtime.seen.get(taskId) && playTone(runtime)) runtime.pendingInputAlerts.delete(taskId);
  }
}

export function createCollaborationRuntime() {
  return {
    board: null, loaded: false, loading: false, busy: false, error: "", message: "",
    messageIsError: false, seen: new Map(), pendingInputAlerts: new Set(),
    audioContext: null, refreshTimer: null, monitorStarted: false,
    audioUnlockInstalled: false, soundError: "",
  };
}

async function refreshRegistry({ data, runtime, invoke }) {
  if (runtime.loading) return;
  runtime.loading = true;
  runtime.error = "";
  try {
    const board = await invoke("task_registry_pull");
    const tasks = Array.isArray(board?.tasks) ? board.tasks : [];
    for (const task of tasks) {
      const previous = runtime.seen.get(task.id);
      if (!hasOwnerInputRequest(task)) runtime.pendingInputAlerts.delete(task.id);
      if (shouldNotifyInput(previous, task, data.preferences?.coordinationSound !== false)) {
        runtime.pendingInputAlerts.add(task.id);
      }
      runtime.seen.set(task.id, hasOwnerInputRequest(task));
    }
    for (const taskId of runtime.pendingInputAlerts) {
      if (!tasks.some(task => task.id === taskId && hasOwnerInputRequest(task))) runtime.pendingInputAlerts.delete(taskId);
    }
    runtime.board = board;
    runtime.loaded = true;
    if (data.preferences?.coordinationSound !== false) flushPendingAlerts(runtime);
  } catch (error) {
    runtime.error = String(error?.message ?? error);
    runtime.loaded = false;
  } finally {
    runtime.loading = false;
  }
}

export function startCollaborationMonitor({ data, runtime, invoke, rerender }) {
  if (!runtime.monitorStarted) {
    runtime.monitorStarted = true;
    void refreshRegistry({ data, runtime, invoke }).then(() => {
      if (document.querySelector("#coord-refresh")) rerender();
    });
  }
  if (!runtime.refreshTimer) {
    runtime.refreshTimer = setInterval(() => {
      if (runtime.loaded && document.visibilityState === "visible") {
        void refreshRegistry({ data, runtime, invoke }).then(() => {
          if (document.querySelector("#coord-refresh")) rerender();
        });
      }
    }, REGISTRY_POLL_MS);
  }
  if (!runtime.audioUnlockInstalled) {
    runtime.audioUnlockInstalled = true;
    const unlockAudio = () => {
      if (data.preferences?.coordinationSound === false || runtime.audioContext?.state === "running") return;
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContext) return;
      try {
        runtime.audioContext ||= new AudioContext();
        void runtime.audioContext.resume().then(() => flushPendingAlerts(runtime)).catch(error => {
          runtime.soundError = String(error?.message ?? error);
          if (document.querySelector("#coord-sound-test")) rerender();
        });
      } catch (error) {
        runtime.soundError = String(error?.message ?? error);
      }
    };
    document.addEventListener("pointerdown", unlockAudio);
    document.addEventListener("keydown", unlockAudio);
  }
}

export function bindCollaboration({ data, runtime, invoke, save, addLog, rerender }) {
  const refresh = async () => {
    await refreshRegistry({ data, runtime, invoke });
    if (document.querySelector("#coord-refresh")) rerender();
  };
  startCollaborationMonitor({ data, runtime, invoke, rerender });
  void refresh();

  const refreshButton = document.querySelector("#coord-refresh");
  if (refreshButton) refreshButton.onclick = () => refresh();

  const claimButton = document.querySelector("#coord-claim");
  if (claimButton) claimButton.onclick = async () => {
    const agent = cleanText(document.querySelector("#coord-agent")?.value);
    const provider = cleanText(document.querySelector("#coord-provider")?.value);
    const title = cleanText(document.querySelector("#coord-task")?.value);
    const files = (document.querySelector("#coord-files")?.value || "").split(/\r?\n/).map(path => path.trim()).filter(Boolean);
    const issueValue = document.querySelector("#coord-issue")?.value || "";
    const issueNumber = issueValue ? Number(issueValue) : null;
    const branch = cleanText(document.querySelector("#coord-branch")?.value);
    if (!agent || !provider || !title || !files.length) {
      runtime.error = "Vul agent, provider, taak en minstens één exact bestandspad in.";
      rerender();
      return;
    }
    if (issueNumber !== null && (!Number.isSafeInteger(issueNumber) || issueNumber < 1)) {
      runtime.error = "Het issue-nummer moet een positief geheel getal zijn.";
      rerender();
      return;
    }
    runtime.busy = true;
    runtime.error = "";
    runtime.message = "";
    rerender();
    try {
      runtime.board = await invoke("task_registry_claim", { task: {
        id: crypto.randomUUID(),
        agent,
        provider,
        title,
        issue_number: issueNumber,
        branch,
        pull_request_url: null,
        status: "claimed",
        claimed_paths: files,
        phase: "Claim geregistreerd",
        dependencies: [],
        blockers: [],
        next_action: "Maak een geïsoleerde branch en start het goedgekeurde werk.",
      } });
      runtime.loaded = true;
      runtime.message = "Claim staat in de gedeelde registry. Maak nu je geïsoleerde branch.";
      addLog("Gedeelde taak geclaimd: " + title);
    } catch (error) {
      runtime.error = String(error?.message ?? error);
    } finally {
      runtime.busy = false;
      rerender();
    }
  };

  const updateTask = async (taskId, updates) => {
    const existing = runtime.board?.tasks?.find(task => task.id === taskId);
    if (!existing) return;
    runtime.busy = true;
    runtime.error = "";
    try {
      runtime.board = await invoke("task_registry_update", { task: { ...existing, ...updates } });
      runtime.loaded = true;
      runtime.message = "Taakstatus bijgewerkt in de gedeelde registry.";
      if (updates.blockers?.some(isOwnerInput)) addLog("Een agent vraagt om input van de eigenaar");
    } catch (error) {
      runtime.error = String(error?.message ?? error);
    } finally {
      runtime.busy = false;
      rerender();
    }
  };

  document.querySelectorAll("[data-task-progress]").forEach(button => button.onclick = () => {
    const task = runtime.board?.tasks?.find(item => item.id === button.dataset.taskProgress);
    if (!task) return;
    const phase = prompt("Wat is de huidige fase?", task.phase || "");
    if (!phase?.trim()) return;
    const nextAction = prompt("Wat is de volgende concrete stap?", task.next_action || "");
    if (!nextAction?.trim()) return;
    const pullRequest = prompt("PR-link (optioneel):", task.pull_request_url || "");
    const url = pullRequest?.trim() || null;
    if (url && !safeRepoUrl(url)) {
      alert("Gebruik een PR-link uit BigD2920/the-council.");
      return;
    }
    void updateTask(task.id, {
      status: task.status === "claimed" || task.status === "blocked" ? "in_progress" : task.status,
      phase: cleanText(phase),
      next_action: cleanText(nextAction),
      pull_request_url: url,
      blockers: (task.blockers || []).filter(blocker => !isOwnerInput(blocker)),
    });
  });

  document.querySelectorAll("[data-task-input]").forEach(button => button.onclick = () => {
    const taskId = button.dataset.taskInput;
    const question = prompt("Welke concrete input is nodig? Deel geen wachtwoorden, sleutels of privéchat.");
    if (!question?.trim()) return;
    const task = runtime.board?.tasks?.find(item => item.id === taskId);
    if (!task) return;
    const blockers = (task.blockers || []).filter(blocker => !isOwnerInput(blocker));
    blockers.push(`${OWNER_INPUT_PREFIX} ${cleanText(question)}`);
    void updateTask(taskId, { status: "blocked", blockers });
  });

  document.querySelectorAll("[data-task-block]").forEach(button => button.onclick = () => {
    const taskId = button.dataset.taskBlock;
    const blocker = prompt("Beschrijf kort de blokkade, zonder privégegevens.");
    if (!blocker?.trim()) return;
    const task = runtime.board?.tasks?.find(item => item.id === taskId);
    if (!task) return;
    void updateTask(taskId, { status: "blocked", blockers: [...(task.blockers || []).filter(item => !isOwnerInput(item)), cleanText(blocker)] });
  });

  document.querySelectorAll("[data-task-release]").forEach(button => button.onclick = () => {
    const taskId = button.dataset.taskId;
    const status = button.dataset.taskRelease;
    if (!confirm(status === "done" ? "Deze taak als afgerond markeren en de claim vrijgeven?" : "Deze taak annuleren en de claim vrijgeven?")) return;
    void updateTask(taskId, { status, blockers: [] });
  });

  const sound = document.querySelector("#coord-sound-enabled");
  if (sound) sound.onchange = () => {
    data.preferences.coordinationSound = sound.checked;
    if (!sound.checked) runtime.pendingInputAlerts.clear();
    save();
  };
  const testSound = document.querySelector("#coord-sound-test");
  if (testSound) testSound.onclick = async () => {
    runtime.soundError = "";
    try {
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContext) throw new Error("Deze Windows WebView ondersteunt geen Web Audio.");
      runtime.audioContext ||= new AudioContext();
      await runtime.audioContext.resume();
      flushPendingAlerts(runtime);
      if (!playTone(runtime)) throw new Error("Audio is niet actief; klik opnieuw op Test geluid.");
    } catch (error) {
      runtime.soundError = String(error?.message ?? error);
      rerender();
    }
  };
}
