// Fleet board UI — aandachtsmeldingen (roadmap stap 8, Buffy-deel).
// Puur (geen IO): aantal taken dat op jou wacht, titel/tekst melding,
// instelling aan/uit + geluid aan/uit (geluid standaard uit).

import { boardColumn, BOARD_COLUMNS } from "./task-board.js";
import { attentionInfo } from "./task-attention.js";

export const DEFAULT_SETTINGS = Object.freeze({ enabled: true, sound: false });

export function waitingTasks(tasks) {
  return (Array.isArray(tasks) ? tasks : []).filter(t => boardColumn(t) === BOARD_COLUMNS.WAITING);
}

export function waitingCount(tasks) {
  return waitingTasks(tasks).length;
}

export function notifyTitle(count) {
  const n = Number(count) || 0;
  if (n <= 0) return "Geen taken wachten op jou";
  if (n === 1) return "1 taak wacht op jou";
  return `${n} taken wachten op jou`;
}

export function notifyText(tasks) {
  const list = waitingTasks(tasks);
  if (!list.length) return "Alles is up-to-date.";
  return list.map(t => `- ${t.title || t.id || "taak"}`).join("\n");
}

export function normalizeSettings(settings) {
  const s = settings && typeof settings === "object" ? settings : {};
  return {
    enabled: s.enabled !== false,
    sound: s.sound === true, // standaard uit
  };
}

export function shouldNotify(tasks, settings) {
  const s = normalizeSettings(settings);
  if (!s.enabled) return false;
  return waitingCount(tasks) > 0;
}

export function notifyPayload(tasks, settings) {
  const s = normalizeSettings(settings);
  const count = waitingCount(tasks);
  return {
    enabled: s.enabled,
    sound: s.sound,
    shouldNotify: s.enabled && count > 0,
    count,
    title: notifyTitle(count),
    text: notifyText(tasks),
  };
}

export function attentionTasks(tasks) {
  return (Array.isArray(tasks) ? tasks : []).filter(t => attentionInfo(t) !== null);
}

export function maybeNotify(tasks, lastNotify = 0, now = Date.now(), { appName = "The Council", debounceMs = 30000 } = {}) {
  const list = Array.isArray(tasks) ? tasks : [];
  const att = attentionTasks(list);
  if (!att.length) return null;
  const ln = Number(lastNotify) || 0;
  if (now - ln < debounceMs) return null;
  return {
    appName,
    title: notifyTitle(att.length),
    body: notifyText(att),
    count: att.length,
    at: now,
  };
}