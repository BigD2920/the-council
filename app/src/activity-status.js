// Event-driven activity en eerlijke status (roadmap stap 7).
// Puur (geen IO): bepaalt uit een lijst van orchestrator-events (stap 1) plus
// heartbeat wanneer een taak live/idle/stale/blocked/awaiting_owner/finished is,
// of unknown als een externe AI geen events stuurt.

export const ACTIVITY_STATUSES = Object.freeze({
  LIVE: "live",
  IDLE: "idle",
  STALE: "stale",
  BLOCKED: "blocked",
  AWAITING_OWNER: "awaiting_owner",
  FINISHED: "finished",
  UNKNOWN: "unknown",
});

export const DEFAULT_HEARTBEAT_INTERVAL_MS = 30_000;
export const DEFAULT_IDLE_AFTER_MS = 60_000;
export const DEFAULT_STALE_AFTER_MS = 120_000;

const FINISHED_TYPES = new Set(["task_completed", "task_failed", "task_cancelled"]);

function toArray(events) {
  return Array.isArray(events) ? events : [];
}

function forTask(events, taskId) {
  const list = toArray(events);
  if (!taskId) return list;
  return list.filter(e => e && e.taskId === String(taskId));
}

function lastOf(list) {
  if (!list.length) return null;
  const copy = [...list].sort((a, b) => (a?.timestamp ?? 0) - (b?.timestamp ?? 0));
  return copy[copy.length - 1];
}

function lastHeartbeat(list) {
  const hb = list.filter(e => e && e.type === "heartbeat");
  return lastOf(hb);
}

export function determineActivityStatus(events, taskId = null, {
  now = Date.now(),
  heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS,
  idleAfterMs = DEFAULT_IDLE_AFTER_MS,
  staleAfterMs = DEFAULT_STALE_AFTER_MS,
} = {}) {
  const filtered = forTask(events, taskId);
  if (!filtered.length) {
    return {
      status: ACTIVITY_STATUSES.UNKNOWN,
      reason: "geen events ontvangen",
      taskId: taskId ? String(taskId) : null,
      lastEvent: null,
      lastHeartbeat: null,
      ageMs: null,
    };
  }
  const last = lastOf(filtered);
  const hb = lastHeartbeat(filtered);
  const referenceTime = hb ? hb.timestamp : last.timestamp;
  const ageMs = Math.max(0, now - referenceTime);

  if (FINISHED_TYPES.has(last.type)) {
    return {
      status: ACTIVITY_STATUSES.FINISHED,
      reason: last.type,
      taskId: taskId ? String(taskId) : null,
      lastEvent: last,
      lastHeartbeat: hb,
      ageMs,
    };
  }
  if (last.type === "blocker_added") {
    return {
      status: ACTIVITY_STATUSES.BLOCKED,
      reason: last.summary || "blokkade",
      taskId: taskId ? String(taskId) : null,
      lastEvent: last,
      lastHeartbeat: hb,
      ageMs,
    };
  }
  if (last.type === "owner_input_requested") {
    return {
      status: ACTIVITY_STATUSES.AWAITING_OWNER,
      reason: last.summary || "wacht op eigenaar",
      taskId: taskId ? String(taskId) : null,
      lastEvent: last,
      lastHeartbeat: hb,
      ageMs,
    };
  }

  if (ageMs <= idleAfterMs) {
    const activeTypes = new Set(["agent_started", "phase_changed", "tool_started", "test_started", "heartbeat", "task_claimed", "task_created"]);
    if (activeTypes.has(last.type) || (hb && ageMs <= heartbeatIntervalMs * 2)) {
      return {
        status: ACTIVITY_STATUSES.LIVE,
        reason: "recente activiteit",
        taskId: taskId ? String(taskId) : null,
        lastEvent: last,
        lastHeartbeat: hb,
        ageMs,
      };
    }
    return {
      status: ACTIVITY_STATUSES.IDLE,
      reason: "geen recente heartbeat",
      taskId: taskId ? String(taskId) : null,
      lastEvent: last,
      lastHeartbeat: hb,
      ageMs,
    };
  }
  if (ageMs <= staleAfterMs) {
    return {
      status: ACTIVITY_STATUSES.IDLE,
      reason: "activiteit vertraagd",
      taskId: taskId ? String(taskId) : null,
      lastEvent: last,
      lastHeartbeat: hb,
      ageMs,
    };
  }
  return {
    status: ACTIVITY_STATUSES.STALE,
    reason: "geen heartbeat te lang",
    taskId: taskId ? String(taskId) : null,
    lastEvent: last,
    lastHeartbeat: hb,
    ageMs,
  };
}

export function statusLabel(status) {
  switch (status) {
    case ACTIVITY_STATUSES.LIVE: return "Live";
    case ACTIVITY_STATUSES.IDLE: return "Inactief";
    case ACTIVITY_STATUSES.STALE: return "Verouderd";
    case ACTIVITY_STATUSES.BLOCKED: return "Geblokkeerd";
    case ACTIVITY_STATUSES.AWAITING_OWNER: return "Wacht op jou";
    case ACTIVITY_STATUSES.FINISHED: return "Klaar";
    case ACTIVITY_STATUSES.UNKNOWN: return "Onbekend";
    default: return "Onbekend";
  }
}

export function summarizeStatuses(events, { now = Date.now() } = {}) {
  const list = toArray(events);
  const taskIds = [...new Set(list.map(e => e?.taskId).filter(Boolean))];
  const perTask = taskIds.map(id => determineActivityStatus(list, id, { now }));
  const counts = {};
  for (const s of Object.values(ACTIVITY_STATUSES)) counts[s] = 0;
  for (const p of perTask) counts[p.status] = (counts[p.status] || 0) + 1;
  return { tasks: perTask, counts, total: perTask.length };
}