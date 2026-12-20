// Fleet board UI — startscherm-samenvatting (roadmap stap 8, Buffy-deel).
// Puur (geen IO): samenvatting uit echte taakgegevens.

import { boardColumn, BOARD_COLUMNS } from "./task-board.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function isToday(ts, now, windowMs) {
  if (!Number.isFinite(ts)) return false;
  return now - ts >= 0 && now - ts <= windowMs;
}

function teamScore(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  if (!list.length) return 0;
  const done = list.filter(t => boardColumn(t) === BOARD_COLUMNS.DONE).length;
  return Math.round((done / list.length) * 100);
}

export function homeSummary(tasks, { now = Date.now(), doneWindowMs = DAY_MS } = {}) {
  const list = Array.isArray(tasks) ? tasks : [];
  const busy = list.filter(t => boardColumn(t) === BOARD_COLUMNS.DOING).length;
  const waitingOnYou = list.filter(t => boardColumn(t) === BOARD_COLUMNS.WAITING).length;
  const doneToday = list.filter(t => {
    if (boardColumn(t) !== BOARD_COLUMNS.DONE) return false;
    const ts = t.completedAt || t.finishedAt || t.updatedAt;
    return isToday(Number(ts), now, doneWindowMs);
  }).length;
  const score = teamScore(list);
  const emptyStates = {
    noBusy: busy === 0,
    noWaiting: waitingOnYou === 0,
    noDoneToday: doneToday === 0,
    noTasks: list.length === 0,
  };
  return { busy, waitingOnYou, doneToday, teamScore: score, total: list.length, emptyStates };
}