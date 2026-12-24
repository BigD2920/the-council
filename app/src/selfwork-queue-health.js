// Gezondheid van de takenrij (issue #324): eerlijke tellers, "Vastgelopen"-detectie en een zichtbare
// reden wanneer de rij niet start. Alleen pure functies: geen DOM, geen invoke, volledig testbaar.

/**
 * Een taak die zo lang niet vooruitgaat, heet Vastgelopen. Bewust langer dan RUN_TIMEOUT (45 min) in
 * selfwork.rs: anders start de rij een tweede taak terwijl de eerste nog in dezelfde kloon werkt.
 */
export const STUCK_AFTER_MS = 50 * 60_000;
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
    return { code: "stale-run", message: "Een eerdere taak hangt al meer dan 50 minuten en houdt de rij vast.", action: { id: "reset", label: "Vrijmaken en opnieuw starten" } };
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

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/**
 * Eén bron van waarheid voor wat de takenrij nu doet (issue #326). Teller, kopregel en tekst
 * komen allemaal hieruit, dus ze kunnen elkaar niet meer tegenspreken.
 * Geeft { headline, pill, parts, waiting, waitingTaskId, tone } terug. Alleen waarden > 0 staan in `parts`.
 * `busyNames` (optioneel) is wie er werkt, bv. "Claude".
 */
export function summarizeQueue(tasks, { blocker = null, paused = false, busyNames = "" } = {}) {
  const list = (Array.isArray(tasks) ? tasks : []).filter(t => t?.state !== "samengevoegd");
  const c = queueCounts(list);
  const waitingTasks = list.filter(t => t.state === "wacht" || t.state === "fout" || t.state === "overdracht");
  const counts = {
    bezig: c.active, rij: c.queued, vastgelopen: c.stuck, wacht: waitingTasks.length,
    klaar: c.done, gestopt: list.filter(t => t.state === "gestopt").length,
  };
  const parts = [];
  if (counts.bezig) parts.push(`${counts.bezig} bezig${busyNames ? ` (${busyNames})` : ""}`);
  if (counts.rij) parts.push(`${counts.rij} in de rij`);
  if (counts.vastgelopen) parts.push(plural(counts.vastgelopen, "vastgelopen", "vastgelopen"));
  if (counts.wacht) parts.push(`${counts.wacht} wacht op jou`);
  const base = { parts, counts, waiting: counts.wacht, waitingTaskId: waitingTasks[0]?.id || "", total: list.length };
  if (!list.length) return { ...base, tone: "idle", headline: "Nog geen taken.", pill: "leeg" };
  if (blocker) {
    return { ...base, tone: "blocked", headline: `Niets bezig: ${blocker.message}`, pill: paused ? "gepauzeerd" : "geblokkeerd" };
  }
  if (paused) {
    return { ...base, tone: "paused", headline: `Gepauzeerd${parts.length ? ` · ${parts.join(" · ")}` : ""}`, pill: "gepauzeerd" };
  }
  if (!parts.length) {
    return { ...base, tone: "idle", headline: `Niets te doen${counts.klaar ? ` · ${counts.klaar} klaar` : ""}`, pill: counts.klaar ? `${counts.klaar} klaar` : "rustig" };
  }
  const tone = counts.vastgelopen ? "stuck" : counts.bezig ? "busy" : counts.wacht ? "ask" : "queued";
  return { ...base, tone, headline: parts.join(" · "), pill: parts.join(" · ") };
}
