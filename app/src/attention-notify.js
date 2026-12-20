// "Meldingen als iemand je nodig heeft" (verbeterplan 10): zet een lijst van
// taken om in een korte notificatie-payload, en berekent of er genoeg tijd is
// verstreken sinds de laatste melding (debounce). Puur (geen DOM / geen
// Notification-API).

export const NOTIFY_MIN_INTERVAL_MS = 30000;
export const NOTIFY_BODY_MAX = 140;

function plain(s) {
  return String(s ?? "").replace(/\s+/g, " ").trim();
}

function taskLabel(t) {
  if (!t || typeof t !== "object") return "";
  const text = plain(t.text || t.title || t.name || "");
  return text;
}

/**
 * Bepaalt of er genoeg tijd is verstreken voor een nieuwe melding.
 * @param {number} now - huidige tijd in ms
 * @param {number} lastNotify - tijdstip van laatste melding in ms (0 = nooit)
 * @param {number} minIntervalMs - minimale tussenruimte
 */
export function shouldNotify(now, lastNotify, minIntervalMs = NOTIFY_MIN_INTERVAL_MS) {
  const n = Number(now);
  const l = Number(lastNotify);
  const m = Number(minIntervalMs);
  if (!Number.isFinite(n) || n < 0) return false;
  if (!Number.isFinite(l) || l <= 0) return true; // nooit eerder gemeld
  if (!Number.isFinite(m) || m <= 0) return true;
  return (n - l) >= m;
}

/**
 * Bouwt een notificatie-payload uit een lijst van taken die aandacht vragen.
 * @param {Array} tasks - taken die aandacht nodig hebben
 * @param {object} opts - { appName }
 */
export function buildNotificationPayload(tasks, opts = {}) {
  const list = Array.isArray(tasks) ? tasks : [];
  const ids = list.map(t => (t && (t.id || t.taskId)) || "").filter(Boolean);
  const count = list.length;

  const appName = String(opts.appName || "The Council").trim() || "The Council";

  let title;
  if (count === 0) title = appName;
  else if (count === 1) title = `${appName}: 1 taak wacht op je`;
  else title = `${appName}: ${count} taken wachten op je`;

  // Body: korte samenvatting, max 140 tekens, geen persoonsgegevens.
  let body = "";
  if (count === 1) {
    body = taskLabel(list[0]);
  } else if (count > 1) {
    const labels = list.slice(0, 3).map(taskLabel).filter(Boolean);
    body = labels.join(" · ");
  }
  if (!body) body = "Open The Council om verder te gaan.";
  if (body.length > NOTIFY_BODY_MAX) body = body.slice(0, NOTIFY_BODY_MAX - 1) + "…";

  return { title, body, count, taskIds: ids };
}

/**
 * Filtert taken die aandacht nodig hebben (wacht / fout / overdracht).
 */
export function attentionTasks(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  return list.filter(t => {
    if (!t || typeof t !== "object") return false;
    const s = String(t.state || t.status || "").trim();
    return s === "wacht" || s === "fout" || s === "overdracht" || s === "goedgekeurd";
  });
}

/**
 * Maakt een notificatie-payload alleen als er taken zijn die aandacht vragen
 * én de debounce het toelaat.
 */
export function maybeNotify(tasks, lastNotify, now, opts = {}) {
  const list = attentionTasks(tasks);
  if (list.length === 0) return null;
  if (!shouldNotify(now, lastNotify, opts.minIntervalMs)) return null;
  return buildNotificationPayload(list, opts);
}
