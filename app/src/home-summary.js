// "Startscherm vullen" (deel a, home-summary): pure samenvatting voor het
// startscherm. Telt taken per status, geeft lege staten met uitleg en één knop.
// Geen DOM, geen verzonnen getallen.

const ACTIVE_STATES = new Set(["nieuw", "goedgekeurd", "bezig", "plannen", "wacht", "overdracht"]);
const WAITING_STATES = new Set(["wacht", "overdracht"]);
const DONE_STATE = "klaar";
const ERROR_STATE = "fout";
const STOPPED_STATE = "gestopt";

function stateOf(task) {
  return String(task?.state || task?.status || "nieuw").trim();
}

function isToday(isoOrDate) {
  if (!isoOrDate) return false;
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
}

export function countTasks(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  let total = list.length;
  let active = 0;
  let waiting = 0;
  let done = 0;
  let doneToday = 0;
  let failed = 0;
  let stopped = 0;

  for (const t of list) {
    const s = stateOf(t);
    if (ACTIVE_STATES.has(s)) active++;
    if (WAITING_STATES.has(s)) waiting++;
    if (s === DONE_STATE) {
      done++;
      const finished = t?.finishedAt || t?.updatedAt || t?.createdAt;
      if (isToday(finished)) doneToday++;
    }
    if (s === ERROR_STATE) failed++;
    if (s === STOPPED_STATE) stopped++;
  }

  return { total, active, waiting, done, doneToday, failed, stopped };
}

export function teamScore(stats) {
  if (!stats || typeof stats !== "object") return null;
  const merged = Number(stats.merged) || 0;
  const closed = Number(stats.closed) || 0;
  const reverted = Number(stats.reverted) || 0;
  const decided = merged + closed;
  if (decided < 3) return null;
  const mergeRate = merged / decided;
  const survival = merged > 0 ? 1 - Math.min(1, reverted / merged) : 0;
  const volume = Math.min(1, merged / 10);
  return Math.round(100 * (0.7 * mergeRate + 0.15 * survival + 0.15 * volume));
}

export function emptyState(title, explanation, buttonLabel, buttonAction) {
  return {
    title: String(title || "").trim(),
    explanation: String(explanation || "").trim(),
    button: buttonLabel ? { label: String(buttonLabel).trim(), action: String(buttonAction || "").trim() } : null,
  };
}

export function defaultEmptyStates() {
  return {
    noTasks: emptyState(
      "Nog geen taken",
      "The Council kan voor je werken aan de repo. Start met een zelfverbeteringsvoorstel of voeg een taak toe.",
      "🔎 Zoek zelf verbeterkansen",
      "self-improve"
    ),
    noActivity: emptyState(
      "Nog geen activiteit",
      "Zodra The Council aan het werk gaat, zie je hier wat er gebeurd is.",
      "🛠️ Open takenrij",
      "open-tasks"
    ),
    noTeam: emptyState(
      "Team nog niet actief",
      "Zodra een taak loopt, zie je hier welke rollen bezig zijn.",
      "➕ Nieuwe taak",
      "new-task"
    ),
  };
}

export function buildHomeSummary({ tasks = [], activity = [], stats = null, name = "" } = {}) {
  const counts = countTasks(tasks);
  const score = teamScore(stats);
  const empty = counts.total === 0 && (!Array.isArray(activity) || activity.length === 0);
  const emptyStates = defaultEmptyStates();

  return {
    name: String(name || "").trim(),
    counts,
    teamScore: score,
    activity: Array.isArray(activity) ? [...activity] : [],
    empty,
    emptyStates,
    indicators: [
      { id: "active", label: "Bezig", value: counts.active, icon: "🔧" },
      { id: "waiting", label: "Wacht op jou", value: counts.waiting, icon: "✋" },
      { id: "done-today", label: "Vandaag klaar", value: counts.doneToday, icon: "✅" },
      { id: "team-score", label: "Teamscore", value: score != null ? score : "–", icon: "⭐" },
    ],
  };
}

export function isDoneToday(task, now = Date.now()) {
  const s = stateOf(task);
  if (s !== DONE_STATE) return false;
  const finished = task?.finishedAt || task?.updatedAt || task?.createdAt;
  if (!finished) return false;
  const d = new Date(finished);
  if (Number.isNaN(d.getTime())) return false;
  const n = new Date(now);
  return d.getFullYear() === n.getFullYear() &&
    d.getMonth() === n.getMonth() &&
    d.getDate() === n.getDate();
}
