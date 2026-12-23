// Gezondheid van de takenrij (issue #324): eerlijke tellers, "Vastgelopen"-detectie en een zichtbare
// reden wanneer de rij niet start. Alleen pure functies: geen DOM, geen invoke, volledig testbaar.

/** Een taak die zo lang niet vooruitgaat, heet Vastgelopen. */
export const STUCK_AFTER_MS = 30 * 60_000;
/** Een taak in de rij moet binnen deze tijd starten, of er moet een zichtbare reden staan. */
export const START_WITHIN_MS = 5 * 60_000;
export const DEFAULT_MAX_ACTIVE = 1;

const RUNNING_STATES = ["plannen", "bezig"];
const QUEUED_STATES = ["nieuw", "goedgekeurd"];

export const isRunning = t => RUNNING_STATES.includes(t?.state);
export const isQueued = t => QUEUED_STATES.includes(t?.state);

/** Instelbaar aantal gelijktijdige taken (standaard 1, hoogstens 5). */
export function ensureQueuePrefs(data) {
  data.selfWorkMaxActive = Math.min(5, Math.max(1, Math.floor(Number(data.selfWorkMaxActive)) || DEFAULT_MAX_ACTIVE));
  return { maxActive: data.selfWorkMaxActive };
}

/** "Actief" = echt lopend. Wachtend op de eigenaar of in de rij telt niet mee. */
export function queueCounts(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  return {
    active: list.filter(isRunning).length,
    queued: list.filter(isQueued).length,
    waitingForOwner: list.filter(t => t.state === "wacht").length,
    stuck: list.filter(t => t.state === "vastgelopen").length,
    done: list.filter(t => t.state === "klaar").length,
    total: list.length,
  };
}

/** Moment van de laatste voortgang van een taak (ms), 0 als onbekend. */
export function lastProgressAt(t) {
  return Math.max(Number(t?.progressAt) || 0, Number(t?.startedAt) || 0, Number(t?.waitingSince) || 0);
}

/**
 * Zet lopende taken zonder voortgang op "vastgelopen", met reden. Raakt niets anders aan.
 * Geeft de gewijzigde taken terug.
 */
export function markStuckTasks(tasks, now = Date.now(), stuckAfterMs = STUCK_AFTER_MS) {
  const changed = [];
  for (const t of Array.isArray(tasks) ? tasks : []) {
    if (!isRunning(t)) continue;
    const since = lastProgressAt(t);
    if (!since || now - since < stuckAfterMs) continue;
    const minutes = Math.round((now - since) / 60_000);
    t.stuckFrom = t.state;
    t.state = "vastgelopen";
    t.error = `Geen voortgang gedurende ${minutes} minuten (was: ${t.stuckFrom === "plannen" ? "plan maken" : "uitvoeren"}). Klik op Opnieuw proberen of Stoppen.`;
    t.finishedAt = now;
    t.transitionSeq = (t.transitionSeq || 0) + 1;
    changed.push(t);
  }
  return changed;
}

/** Zet een vastgelopen taak terug in de rij (met plan: goedgekeurd, anders nieuw). */
export function retryStuckTask(t) {
  if (!t || t.state !== "vastgelopen") return false;
  t.state = t.plan && t.stuckFrom === "bezig" ? "goedgekeurd" : "nieuw";
  t.error = "";
  t.finishedAt = 0;
  t.startedAt = 0;
  t.progressAt = 0;
  t.retryAfter = 0;
  return true;
}

/** Een proces dat de "bezig"-vlag vasthoudt zonder voortgang mag de rij niet voor altijd blokkeren. */
export function isRunningFlagStale(rt, now = Date.now(), stuckAfterMs = STUCK_AFTER_MS) {
  return Boolean(rt?.running) && Number(rt?.runningSince) > 0 && now - rt.runningSince >= stuckAfterMs;
}

/**
 * Waarom start de rij niet? Geeft null als er niets blokkeert, anders { code, message, action }.
 * `status` is het antwoord van self_status (git, agents, cloud) of null als nog onbekend.
 */
export function queueBlocker({ data, rt, status = null, hasAgent = false, now = Date.now() } = {}) {
  const tasks = Array.isArray(data?.selfTasks) ? data.selfTasks : [];
  if (!tasks.some(isQueued)) return null;
  if (isRunningFlagStale(rt, now)) {
    return { code: "stale-run", message: "Een eerdere taak hangt al meer dan 30 minuten en houdt de rij vast.", action: { id: "reset", label: "Vrijmaken en opnieuw starten" } };
  }
  if (rt?.running) return null;
  if (data?.selfWorkPaused === true) {
    return { code: "paused", message: "De takenrij staat gepauzeerd (door jou, een geweigerde bevestiging of een gebruikslimiet).", action: { id: "resume", label: "Takenrij hervatten" } };
  }
  if (status && status.git === false) {
    return { code: "no-git", message: "Git is niet gevonden op dit apparaat. Installeer Git om taken uit te voeren.", action: { id: "none", label: "" } };
  }
  if (status && !hasAgent && !rt?.preferredCloud) {
    return { code: "no-agent", message: "Geen raadslid met quota beschikbaar: koppel een AI in AI-verbindingen of kies een model bij Zelf verbeteren.", action: { id: "connections", label: "Naar AI-verbindingen" } };
  }
  return null;
}

/** Eén korte regel voor boven de takenlijst; leeg als alles gewoon loopt. */
export function queueStatusLine(blocker, counts) {
  if (blocker) return `⚠️ ${blocker.message}`;
  if (counts.stuck) return `⚠️ ${counts.stuck} taak/taken zijn vastgelopen.`;
  if (counts.active) return `▶ ${counts.active} taak bezig, ${counts.queued} in de rij.`;
  if (counts.queued) return `⏳ ${counts.queued} in de rij, start zo.`;
  return "";
}
