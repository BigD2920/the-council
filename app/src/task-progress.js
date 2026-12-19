// Achtergrondtaak-voortgang (Issue #19, eerste bouwsteen):
// eerlijke fase-mijlpalen, tijdmeting en geluidsbeleid zonder verzonnen percentages.
// Puur datamodel; de UI kan dit later gebruiken in de taakkaart.

export const TASK_MILESTONES = Object.freeze([
  { id: "queued", label: "In wachtrij" },
  { id: "prep", label: "Werkmap voorbereiden" },
  { id: "planning", label: "Plannen" },
  { id: "approval", label: "Goedkeuring eigenaar" },
  { id: "implementation", label: "Uitvoeren" },
  { id: "checks", label: "Automatische checks" },
  { id: "review", label: "Review / PR" },
]);

export const TASK_SOUND_EVENTS = Object.freeze(["completed", "failed", "needs_approval"]);

export const DEFAULT_TASK_SOUND_SETTINGS = Object.freeze({
  enabled: false,
  events: TASK_SOUND_EVENTS,
});

/** Geeft de mijlpalen in volgorde, met 'done' voor alles tot en met de huidige fase. */
export function taskMilestones(currentPhaseId) {
  const index = TASK_MILESTONES.findIndex(m => m.id === currentPhaseId);
  const activeIndex = index === -1 ? 0 : index;
  return TASK_MILESTONES.map((m, i) => ({
    id: m.id,
    label: m.label,
    done: i < activeIndex,
    active: i === activeIndex,
  }));
}

/**
 * Maakt een voortgangsobject aan. Een percentage is alleen 'measured' als de
 * aanroeper een echte meting doorgeeft (0-100). Anders blijft percent null en
 * moet de UI een onbepaalde animatie tonen: nooit een percentage verzinnen.
 */
function clampPercent(percent) {
  if (typeof percent !== "number" || !Number.isFinite(percent)) return null;
  return Math.max(0, Math.min(100, Math.round(percent)));
}

/**
 * Stelt een echte meting in. Een niet-numerieke waarde zet de meting eerlijk uit.
 * Voortgang mag nooit teruglopen binnen dezelfde taak. Werkt op een gewoon,
 * serialiseerbaar object (geen methoden op de taakstate).
 */
export function setMeasuredProgress(task, percent) {
  if (!task || typeof task !== "object") return task;
  const clamped = clampPercent(percent);
  if (clamped === null) {
    task.percent = null;
    task.measured = false;
    return task;
  }
  if (task.measured && task.percent !== null && clamped < task.percent) return task;
  task.percent = clamped;
  task.measured = true;
  return task;
}

export function createTaskProgress({ taskName = "", assigned = [], currentPhase = "queued", startedAt = Date.now(), measuredPercent = null } = {}) {
  const task = {
    taskName: String(taskName || "").trim(),
    assigned: Array.isArray(assigned) ? assigned.map(a => String(a)) : [],
    currentPhase: TASK_MILESTONES.some(m => m.id === currentPhase) ? currentPhase : "queued",
    startedAt: Number(startedAt) || Date.now(),
    milestones: taskMilestones(currentPhase),
    percent: null,
    measured: false,
  };
  if (measuredPercent !== null && measuredPercent !== undefined) setMeasuredProgress(task, measuredPercent);
  return task;
}

/**
 * Werkt een taak bij naar een nieuwe fase. Standaard alleen vooruit (monotoon),
 * zodat een herstart of late melding een taak niet terugzet. Met allowBackward
 * kan een aanroeper bewust terugzetten (bijvoorbeeld na een mislukte stap).
 */
export function advanceTaskPhase(task, phaseId, { allowBackward = false } = {}) {
  const currentIndex = task ? TASK_MILESTONES.findIndex(m => m.id === task.currentPhase) : -1;
  const nextIndex = TASK_MILESTONES.findIndex(m => m.id === phaseId);
  if (!task || nextIndex === -1 || nextIndex === currentIndex) return task;
  if (!allowBackward && currentIndex !== -1 && nextIndex < currentIndex) return task;
  task.currentPhase = phaseId;
  task.milestones = taskMilestones(phaseId);
  return task;
}

/** Korte, eerlijke verstreken tijd: "12 s", "3 min 05 s", "1 u 04 min". */
export function formatElapsed(startedAt, now = Date.now()) {
  const start = Number(startedAt) || 0;
  const seconds = Math.max(0, Math.floor((Number(now) - start) / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ${String(seconds % 60).padStart(2, "0")} s`;
  const hours = Math.floor(minutes / 60);
  return `${hours} u ${String(minutes % 60).padStart(2, "0")} min`;
}

/**
 * Bepaalt of een taakgebeurtenis een geluid mag spelen. Standaard uit (privacy/rust),
 * alleen expliciet ingeschakelde gebeurtenissen klinken.
 */
export function shouldPlayTaskSound(event, settings = DEFAULT_TASK_SOUND_SETTINGS) {
  if (!TASK_SOUND_EVENTS.includes(event)) return false;
  if (!settings || settings.enabled !== true) return false;
  const events = Array.isArray(settings.events) ? settings.events : TASK_SOUND_EVENTS;
  return events.includes(event);
}
