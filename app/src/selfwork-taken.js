import { SELFWORK_TRACKS, hasAnyAgent } from "./selfwork-ui.js";
import { enqueueSelfImprovementProposal, processTasks } from "./selfwork-takenrij.js";
import { isQueued, isRunningFlagStale, markStuckTasks, queueBlocker, retryStuckTask } from "./selfwork-queue-health.js";
import { ANSI_LEFTOVER_RE, CLI_NOISE_INLINE, CLI_NOISE_RE, GEMINI_UNTRUSTED_MESSAGE, GEMINI_UNTRUSTED_RE, USAGE_LIMIT_RE, ensureSoundPrefs, playTaskTone } from "./selfwork-uitvoering.js";

// Schone CLI-foutmeldingen, checkpoint-herstel, wachtrij-helpers (auto-hervatten) en het
// koppelen van de taakrij-knoppen aan de pagina.
/** Maakt een CLI-fout leesbaar: verwijdert ANSI-codes en ruis en bewaart het EINDE, waar de fout staat. */
export function cleanCliError(message, max = 600) {
  const raw = String(message ?? "");
  if (GEMINI_UNTRUSTED_RE.test(raw)) return GEMINI_UNTRUSTED_MESSAGE;
  const lines = raw
    .replace(/\u001b\[[0-9;]*[A-Za-z]/g, "")
    .replace(ANSI_LEFTOVER_RE, "")
    .replace(CLI_NOISE_INLINE, "")
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !CLI_NOISE_RE.test(line));
  const clean = lines.join("\n").trim() || raw.trim();
  return clean.length > max ? "…" + clean.slice(-(max - 1)) : clean;
}

export function isUsageLimitError(msg) {
  return USAGE_LIMIT_RE.test(String(msg || ""));
}

/** Leest het automatische `[COUNCIL_CHECKPOINT]`-blok uit een onderbroken zelfwerk-fout. */
export function parseCheckpointError(rawError) {
  const text = String(rawError || "");
  const m = text.match(/\[COUNCIL_CHECKPOINT\]([\s\S]*?)\[\/COUNCIL_CHECKPOINT\]/);
  const cleanMessage = text.replace(/\[COUNCIL_CHECKPOINT\][\s\S]*?\[\/COUNCIL_CHECKPOINT\]/g, "").trim();
  if (!m) {
    return { hasCheckpoint: false, branch: "", commit: "", draftPr: "", files: [], reason: cleanMessage, cleanMessage };
  }
  const fields = {};
  for (const line of m[1].split(/\r?\n/)) {
    const idx = line.indexOf("=");
    if (idx > 0) fields[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  const files = fields.FILES ? fields.FILES.split(",").map(s => s.trim()).filter(Boolean) : [];
  return {
    hasCheckpoint: !!(fields.BRANCH && (fields.COMMIT || fields.DRAFT_PR)),
    branch: fields.BRANCH || "",
    commit: fields.COMMIT || "",
    draftPr: fields.DRAFT_PR || "",
    files,
    reason: fields.REASON || cleanMessage,
    cleanMessage: cleanMessage || fields.REASON || "Taak onderbroken; checkpoint bewaard.",
  };
}

/** Genereert een complete overdrachtsprompt zodat een andere AI (Antigravity, ChatGPT, Copilot, Gemini of Claude later) naadloos verderwerkt. */
export function buildHandoffPrompt(task) {
  const lines = [
    "Ga verder met deze onderbroken The Council-taak (de vorige AI viel uit door usage/limiet; het werk is veilig opgeslagen).",
    "Lees eerst AGENTS.md en behoud alle bestaande commits op de branch.",
    "",
    `Taak: ${String(task?.text || "").trim()}`,
  ];
  if (task?.checkpointBranch) {
    lines.push(`Checkpoint-branch: ${task.checkpointBranch}`);
    lines.push(`Git-commando om direct verder te werken: git fetch origin ${task.checkpointBranch} && git checkout ${task.checkpointBranch}`);
  }
  if (task?.checkpointCommit) lines.push(`Laatste checkpoint-commit: ${task.checkpointCommit}`);
  if (task?.draftPr) lines.push(`Draft / WIP Pull Request: ${task.draftPr}`);
  if (Array.isArray(task?.changedFiles) && task.changedFiles.length) {
    lines.push(`Al gewijzigde bestanden: ${task.changedFiles.join(", ")}`);
  }
  if (task?.error) lines.push(`Reden van onderbreking: ${task.error}`);
  if (task?.plan) {
    lines.push("", "Goedgekeurd plan (werk af wat nog openstaat):", String(task.plan).trim().slice(0, 3500));
  }
  lines.push("", "Regels: gooi eerdere commits niet weg, force-push nooit, draai relevante tests, en merge nooit zelf.");
  return lines.join("\n");
}

// Herstel onderbroken taken één keer per geladen workspace-object. Deze functie wordt
// ook tijdens iedere render aangeroepen; statusmigratie mag lopende taken dus nooit
// opnieuw in de wachtrij zetten of hun zichtbare activiteit terugdraaien.
export const recoveredTaskStores = new WeakSet();

/** Genormaliseerde sleutel: kleine letters, witruimte samengevouwen. */
export function normalizeTaskText(text) {
  return String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
}

const CLOSED_TASK_STATES = new Set(["klaar", "gestopt", "fout", "samengevoegd"]);

/** Zoekt een nog niet afgeronde taak met dezelfde genormaliseerde titel + spoor. */
export function findOpenDuplicate(tasks, text, track = "") {
  const key = normalizeTaskText(text);
  const tr = String(track || "");
  return (tasks || []).find(t => !CLOSED_TASK_STATES.has(t.state) && String(t.track || "") === tr && normalizeTaskText(t.text) === key) || null;
}

/**
 * Voegt dubbele openstaande taken samen: de oudste blijft, de rest wordt "samengevoegd"
 * (blijft bewaard, verwijst naar de bewaarde taak). Geeft het aantal samengevoegde taken terug.
 */
export function mergeDuplicateTasks(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  // Nieuwste staat vooraan (unshift), dus de oudste is de laatste in de lijst.
  const keep = new Map();
  let merged = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    const t = list[i];
    if (CLOSED_TASK_STATES.has(t.state) || !normalizeTaskText(t.text)) continue;
    const k = String(t.track || "") + "\u0000" + normalizeTaskText(t.text);
    const first = keep.get(k);
    if (!first) { keep.set(k, t); continue; }
    if (t.state === "bezig") continue; // nooit een lopende taak wegzetten
    t.mergedInto = first.id;
    t.state = "samengevoegd";
    t.finishedAt = Date.now();
    merged++;
  }
  return merged;
}

export function ensureTasks(data) {
  if (!Array.isArray(data.selfTasks)) data.selfTasks = [];
  if (!recoveredTaskStores.has(data)) {
    for (const t of data.selfTasks) if (t.state === "bezig") t.state = "goedgekeurd";
    data.selfTasksMerged = (Number(data.selfTasksMerged) || 0) + mergeDuplicateTasks(data.selfTasks);
    for (const t of data.selfTasks) {
      if (t.state === "plannen") t.state = "nieuw";
      else if (t.state === "bezig") t.state = "goedgekeurd";
      // Oude Gemini-trustfouten zijn inmiddels opgelost (--skip-trust). Zet zo'n taak één keer
      // automatisch terug in de wachtrij, zodat hij niet voor altijd als "Mislukt" blijft staan.
      else if (t.state === "fout" && !t.autoRetried && GEMINI_UNTRUSTED_RE.test(String(t.error || ""))) {
        t.autoRetried = true;
        t.state = t.plan ? "goedgekeurd" : "nieuw";
        t.error = "";
        t.finishedAt = 0;
      }
    }
    recoveredTaskStores.add(data);
  }
  return data.selfTasks;
}

export const MAX_TASKS = 60;

/**
 * Houdt de takenlijst op `max` zonder open werk te verliezen. Eerst verdwijnen de oudste
 * samengevoegde dubbels, dan de oudste afgeronde taken. Een open taak wordt nooit gewist,
 * ook niet als de lijst daardoor langer blijft dan `max`.
 */
export function trimTasks(tasks, max = MAX_TASKS) {
  const removeOldest = canGo => {
    // Nieuwste staat vooraan, dus de oudste is de laatste in de lijst.
    for (let i = tasks.length - 1; i >= 0 && tasks.length > max; i--) if (canGo(tasks[i])) tasks.splice(i, 1);
  };
  removeOldest(t => t.state === "samengevoegd");
  removeOldest(t => CLOSED_TASK_STATES.has(t.state));
  return tasks;
}

let taskSeq = 0;

export function addTask(data, text, { track = "" } = {}) {
  const tasks = ensureTasks(data);
  const clean = String(text).trim().slice(0, 8000);
  const dup = findOpenDuplicate(tasks, clean, track);
  if (dup) { dup.duplicateHits = (dup.duplicateHits || 0) + 1; return dup; }
  const t = {
    id: "t" + Date.now().toString(36) + (taskSeq++).toString(36),
    text: clean,
    track: String(track || ""),
    state: "nieuw",
    plan: "",
    output: "",
    error: "",
    agent: "",
    checkpointBranch: "",
    checkpointCommit: "",
    draftPr: "",
    changedFiles: [],
    startedAt: 0,
    finishedAt: 0,
    updatedAt: "",
    transitionSeq: 0,
    at: new Date().toLocaleString("nl-BE"),
  };
  tasks.unshift(t);
  trimTasks(tasks);
  return t;
}

/** Voegt alle stappen van een voorgedefinieerd doorlopend ontwikkelspoor toe (zonder duplicaten). */
export function enqueueTrack(data, trackId) {
  const track = SELFWORK_TRACKS.find(t => t.id === trackId);
  if (!track) return { added: 0, track: null };
  const tasks = ensureTasks(data);
  let added = 0;
  let skipped = 0;
  // Voeg in volgorde toe zodat stap 1 als eerste wordt uitgevoerd (processTasks neemt oudste eerst via reverse()).
  for (const step of track.steps) {
    if (findOpenDuplicate(tasks, step, track.id)) { skipped++; continue; }
    addTask(data, step, { track: track.id });
    added++;
  }
  return { added, skipped, track };
}

/** Keurt alle taken met een klaarstaand plan in één keer goed voor doorlopende uitvoering. */
export function approveAllPlannedTasks(data) {
  const tasks = ensureTasks(data);
  let count = 0;
  for (const t of tasks) {
    if (t.state === "wacht" && t.plan && t.track !== "self-improvement-proposal") {
      t.state = "goedgekeurd";
      count++;
    }
  }
  return count;
}

export const COOLDOWN_OPTIONS = [15, 30, 60];

/** Instellingen voor automatisch hervatten na usage-limiet afkoelperiode (standaard opt-in uit). */
export function ensureAutoResumePrefs(data) {
  if (!data || typeof data !== "object") return { enabled: false, cooldownMin: 30, maxRetries: 3 };
  if (!data.selfWorkAutoResume || typeof data.selfWorkAutoResume !== "object") {
    data.selfWorkAutoResume = { enabled: false, cooldownMin: 30, maxRetries: 3 };
  }
  const ar = data.selfWorkAutoResume;
  ar.enabled = Boolean(ar.enabled);
  const mins = Number(ar.cooldownMin);
  ar.cooldownMin = COOLDOWN_OPTIONS.includes(mins) ? mins : 30;
  ar.maxRetries = Math.min(5, Math.max(1, Number(ar.maxRetries) || 3));
  return ar;
}

export function formatCooldownRemaining(retryAfter, now = Date.now()) {
  if (!retryAfter || retryAfter <= now) return "";
  const remMin = Math.max(1, Math.ceil((retryAfter - now) / 60_000));
  return `hervat automatisch over ~${remMin} min`;
}

/**
 * Zoekt de eerstvolgende `overdracht`-taak waarvan de afkoelperiode verstreken is en
 * zet die (tot maxRetries) automatisch terug klaar vanaf zijn bewaarde checkpoint-branch.
 */
export function pickDueAutoResumeTask(data, now = Date.now()) {
  const ar = ensureAutoResumePrefs(data);
  if (!ar.enabled) return null;
  const tasks = ensureTasks(data);
  const due = tasks.slice().reverse().find(t =>
    t.state === "overdracht" &&
    Number(t.retryAfter) > 0 &&
    now >= Number(t.retryAfter) &&
    (Number(t.autoRetryCount) || 0) < ar.maxRetries
  );
  if (!due) return null;
  due.autoRetryCount = (Number(due.autoRetryCount) || 0) + 1;
  due.retryAfter = 0;
  due.error = "";
  due.state = due.plan ? "goedgekeurd" : "nieuw";
  data.selfWorkPaused = false;
  return due;
}

export const prLink = text => (String(text || "").match(/https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/) || [])[0] || "";

/**
 * Start de watchdog die taken na hun afkoelperiode hervat (max. 1 timer per runtime).
 * Het hoofdvenster roept dit bij het opstarten aan, zodat hervatten niet afhangt van welke
 * pagina open is. Geeft true terug als deze aanroep de timer gestart heeft.
 */
export function startTaskWatchdog(ctx, { every = 30_000, setTimer = globalThis.setInterval, run = processTasks } = {}) {
  const { getData, rt, save, addLog, rerender } = ctx;
  if (!rt || rt.watchdogTimer || typeof setTimer !== "function") return false;
  rt.watchdogTimer = setTimer(() => {
    // Gezondheidscontrole eerst: een hangende taak of "bezig"-vlag mag de rij nooit eeuwig vasthouden (#324).
    const stuck = markStuckTasks(ensureTasks(getData()));
    if (isRunningFlagStale(rt)) {
      rt.running = false; rt.runningSince = 0;
      addLog?.("Takenrij vrijgemaakt: een eerdere taak hing al meer dan 50 minuten");
    }
    if (stuck.length) { addLog?.(`${stuck.length} taak/taken vastgelopen (geen voortgang)`); save(); rerender(); }
    if (rt.running) return;
    const due = pickDueAutoResumeTask(getData());
    if (due) {
      addLog?.(`Watchdog hervat taak automatisch vanaf checkpoint na afkoelperiode (poging ${due.autoRetryCount})`);
      save(); rerender(); run(ctx);
      return;
    }
    if (ctx.invoke) queueTick(ctx, { run }).catch(() => {});
  }, every);
  return true;
}

/**
 * Start wachtende taken zelf (binnen één watchdog-ronde) of laat zien waarom dat niet kan.
 * Zo blijft een taak nooit stil 60 uur in "Wachtrij" staan (#324).
 */
export async function queueTick(ctx, { run = processTasks } = {}) {
  const { getData, rt, invoke, rerender } = ctx;
  const data = getData();
  if (!ensureTasks(data).some(isQueued)) { if (rt.blocker) { rt.blocker = null; rerender(); } return "leeg"; }
  try { rt.lastStatus = await invoke("self_status"); } catch { /* status blijft onbekend; start gewoon proberen */ }
  const blocker = queueBlocker({ data, rt, status: rt.lastStatus || null, hasAgent: rt.lastStatus ? hasAnyAgent(rt.lastStatus) : true });
  const before = rt.blocker?.code || "";
  rt.blocker = blocker;
  if (blocker) { if ((blocker.code || "") !== before) rerender(); return blocker.code; }
  if (before) rerender();
  run(ctx);
  return "gestart";
}

export function bindTasks(ctx) {
  const { getData, rt, save, addLog, rerender } = ctx;
  const find = id => ensureTasks(getData()).find(t => t.id === id);
  const d0 = getData();
  if (d0?.selfWorkAgent && rt) rt.preferredAgent = d0.selfWorkAgent;

  const soundOn = document.querySelector("#tk-sound-enabled");
  if (soundOn) soundOn.onchange = () => { ensureSoundPrefs(getData()).enabled = soundOn.checked; save(); rerender(); };
  const soundVol = document.querySelector("#tk-sound-vol");
  if (soundVol) soundVol.oninput = () => { ensureSoundPrefs(getData()).volume = Number(soundVol.value); save(); };
  const bindSoundFlag = (sel, key) => {
    const el = document.querySelector(sel);
    if (el) el.onchange = () => { ensureSoundPrefs(getData())[key] = el.checked; save(); };
  };
  bindSoundFlag("#tk-sound-approval", "onApproval");
  bindSoundFlag("#tk-sound-done", "onDone");
  bindSoundFlag("#tk-sound-handoff", "onHandoff");
  bindSoundFlag("#tk-sound-failed", "onFailed");
  const testBtn = document.querySelector("#tk-sound-test");
  if (testBtn) testBtn.onclick = () => { playTaskTone("done", ensureSoundPrefs(getData()).volume); };
  const agentSel = document.querySelector("#tk-agent-select");
  if (agentSel) agentSel.onchange = () => {
    const val = agentSel.value || "auto";
    getData().selfWorkAgent = val;
    if (rt) rt.preferredAgent = val;
    save(); rerender();
  };
  const arOn = document.querySelector("#tk-autoresume-enabled");
  if (arOn) arOn.onchange = () => { ensureAutoResumePrefs(getData()).enabled = arOn.checked; save(); rerender(); };
  const arMin = document.querySelector("#tk-autoresume-min");
  if (arMin) arMin.onchange = () => { ensureAutoResumePrefs(getData()).cooldownMin = Number(arMin.value) || 30; save(); rerender(); };

  document.querySelectorAll("[data-task-track]").forEach(b => b.onclick = () => {
    const { added, skipped, track } = enqueueTrack(getData(), b.dataset.taskTrack);
    if (track) addLog?.(added ? `Ontwikkelspoor toegevoegd: ${track.label} (${added} nieuwe stappen${skipped ? `, ${skipped} stonden al in de rij` : ""})` : `Staat al in de rij: ${track.label}`);
    getData().selfWorkPaused = false;
    save(); rerender(); processTasks(ctx);
  });
  const discover = document.querySelector("#tk-self-improve");
  if (discover) discover.onclick = () => {
    if (rt?.running) return;
    const before = ensureTasks(getData()).length;
    const task = enqueueSelfImprovementProposal(getData());
    getData().selfWorkPaused = false;
    addLog?.(ensureTasks(getData()).length === before && task ? "Staat al in de rij: zelfverbeteringsvoorstel" : "Zelfverbeteringsvoorstel toegevoegd aan de goedkeuringswachtrij");
    save(); rerender(); processTasks(ctx);
  };
  const approveAll = document.querySelector("#tk-approve-all");
  if (approveAll) approveAll.onclick = () => {
    const n = approveAllPlannedTasks(getData());
    if (n) addLog?.(`${n} geplande zelfwerk-stappen goedgekeurd voor doorlopende uitvoering`);
    getData().selfWorkPaused = false;
    save(); rerender(); processTasks(ctx);
  };
  const pauseBtn = document.querySelector("#tk-toggle-pause");
  if (pauseBtn) pauseBtn.onclick = () => {
    const d = getData();
    d.selfWorkPaused = !d.selfWorkPaused;
    addLog?.(d.selfWorkPaused ? "Doorlopende takenrij gepauzeerd" : "Doorlopende takenrij hervat");
    save(); rerender();
    if (!d.selfWorkPaused) processTasks(ctx);
  };
  document.querySelectorAll("[data-task-ok]").forEach(b => b.onclick = () => { const t = find(b.dataset.taskOk); if (t) { t.state = "goedgekeurd"; getData().selfWorkPaused = false; save(); rerender(); processTasks(ctx); } });
  document.querySelectorAll("[data-task-resume]").forEach(b => b.onclick = () => {
    const t = find(b.dataset.taskResume);
    if (!t) return;
    t.state = t.plan ? "goedgekeurd" : "nieuw";
    t.error = "";
    t.retryAfter = 0;
    getData().selfWorkPaused = false;
    addLog?.(`Taak hervat vanaf checkpoint${t.checkpointBranch ? " (" + t.checkpointBranch + ")" : ""}`);
    save(); rerender(); processTasks(ctx);
  });
  document.querySelectorAll("[data-task-copy-handoff]").forEach(b => b.onclick = async () => {
    const t = find(b.dataset.taskCopyHandoff);
    if (!t) return;
    const text = buildHandoffPrompt(t);
    try {
      await globalThis.navigator?.clipboard?.writeText?.(text);
      b.textContent = "✓ Gekopieerd!";
      setTimeout(() => rerender(), 1500);
    } catch {
      b.textContent = "Open het vak hieronder om te kopiëren";
    }
  });
  document.querySelectorAll("[data-task-stop]").forEach(b => b.onclick = () => { const t = find(b.dataset.taskStop); if (t) { t.state = "gestopt"; t.finishedAt = Date.now(); t.retryAfter = 0; save(); rerender(); } });
  document.querySelectorAll("[data-task-unstick]").forEach(b => b.onclick = () => { const t = find(b.dataset.taskUnstick); if (t && retryStuckTask(t)) { getData().selfWorkPaused = false; rt.running = false; rt.runningSince = 0; save(); rerender(); processTasks(ctx); } });
  document.querySelectorAll("[data-task-goto]").forEach(b => b.onclick = () => {
    const row = document.getElementById("tk-row-" + b.dataset.taskGoto);
    if (row) { row.scrollIntoView?.({ block: "center", behavior: "smooth" }); row.classList?.add("tk-flash"); }
  });
  document.querySelectorAll("[data-task-fix]").forEach(b => b.onclick = () => {
    const fix = b.dataset.taskFix;
    if (fix === "resume" || fix === "reset") { getData().selfWorkPaused = false; if (fix === "reset") { rt.running = false; rt.runningSince = 0; } rt.blocker = null; save(); rerender(); processTasks(ctx); }
    else if (fix === "connections") { rt.message = "Open AI-verbindingen en koppel een gratis AI; de takenrij start dan vanzelf."; rerender(); }
  });
  document.querySelectorAll("[data-task-retry]").forEach(b => b.onclick = () => { const t = find(b.dataset.taskRetry); if (t) { t.state = t.plan ? "goedgekeurd" : "nieuw"; t.error = ""; t.retryAfter = 0; getData().selfWorkPaused = false; save(); rerender(); processTasks(ctx); } });
  processTasks(ctx);
}
