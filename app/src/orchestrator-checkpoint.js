// Orchestrator checkpoints (roadmap stap 1, SELF_DEVELOPMENT_BLUEPRINT P0).
// Een checkpoint is een momentopname van een taak, zodat uitvoering hervat kan
// worden na een crash, kwotaverlies of herstart. Puur (geen bestandssysteem
// of netwerk); de app slaat de JSON op waar zij wil (SQLite, appdata). Een
// voltooide of geannuleerde taak wordt bij herstel overgeslagen.

import { createTask } from "./orchestrator-state.js";

export const CHECKPOINT_VERSION = 1;

export function toCheckpoint(task, { by = null, reason = "" } = {}) {
  if (!task || !task.id) return null;
  return {
    version: CHECKPOINT_VERSION,
    taskId: String(task.id),
    state: task.state,
    previousState: task.previousState ?? null,
    goal: task.goal ?? "",
    retries: task.retries ?? 0,
    maxRetries: task.maxRetries ?? 2,
    assignedTo: task.assignedTo ?? null,
    claimedPaths: [...(task.claimedPaths || [])],
    blockedReason: task.blockedReason ?? null,
    cancelReason: task.cancelReason ?? null,
    failReason: task.failReason ?? null,
    retryReason: task.retryReason ?? null,
    history: [...(task.history || [])],
    idempotencyKeys: [...(task.idempotencyKeys || [])],
    createdAt: task.createdAt ?? Date.now(),
    updatedAt: task.updatedAt ?? Date.now(),
    checkpointedAt: Date.now(),
    checkpointedBy: by,
    checkpointReason: reason || "",
    ...Object.fromEntries(
      Object.entries(task).filter(([k]) =>
        !["id","state","previousState","goal","retries","maxRetries","assignedTo",
          "claimedPaths","blockedReason","cancelReason","failReason","retryReason",
          "history","idempotencyKeys","createdAt","updatedAt"].includes(k)
      )
    ),
  };
}

export function serializeCheckpoint(checkpoint) {
  if (!checkpoint) return null;
  try {
    return JSON.stringify(checkpoint);
  } catch {
    return null;
  }
}

export function parseCheckpoint(text) {
  if (text == null) return null;
  let obj;
  try {
    obj = typeof text === "string" ? JSON.parse(text) : text;
  } catch {
    return null;
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
  if (obj.version !== CHECKPOINT_VERSION) return null;
  if (!obj.taskId) return null;
  return obj;
}

export const TERMINAL_CHECKPOINT_STATES = new Set(["completed", "cancelled", "failed"]);

export function isRestorable(checkpoint) {
  const cp = (typeof checkpoint === "string") ? parseCheckpoint(checkpoint) : checkpoint;
  if (!cp) return false;
  return !TERMINAL_CHECKPOINT_STATES.has(cp.state);
}

export function restoreCheckpoint(checkpoint) {
  const cp = (typeof checkpoint === "string") ? parseCheckpoint(checkpoint) : checkpoint;
  if (!cp) return null;
  if (!isRestorable(cp)) return null;
  const task = createTask({ id: cp.taskId, goal: cp.goal, maxRetries: cp.maxRetries });
  task.state = cp.state;
  task.previousState = cp.previousState;
  task.retries = cp.retries;
  task.assignedTo = cp.assignedTo;
  task.claimedPaths = [...(cp.claimedPaths || [])];
  task.blockedReason = cp.blockedReason;
  task.cancelReason = cp.cancelReason;
  task.failReason = cp.failReason;
  task.retryReason = cp.retryReason;
  task.history = [...(cp.history || [])];
  task.idempotencyKeys = [...(cp.idempotencyKeys || [])];
  task.createdAt = cp.createdAt;
  task.updatedAt = cp.checkpointedAt || cp.updatedAt;
  for (const [k, v] of Object.entries(cp)) {
    if (["version","taskId","state","previousState","goal","retries","maxRetries",
         "assignedTo","claimedPaths","blockedReason","cancelReason","failReason",
         "retryReason","history","idempotencyKeys","createdAt","updatedAt",
         "checkpointedAt","checkpointedBy","checkpointReason"].includes(k)) continue;
    task[k] = v;
  }
  return task;
}

export function forkCheckpoint(checkpoint, newId, { reason = "fork" } = {}) {
  const cp = (typeof checkpoint === "string") ? parseCheckpoint(checkpoint) : checkpoint;
  if (!cp) return null;
  const base = restoreCheckpoint(cp);
  if (!base) return null;
  const forked = createTask({ id: newId || `${cp.taskId}-fork`, goal: base.goal, maxRetries: base.maxRetries });
  forked.state = base.state;
  forked.previousState = base.previousState;
  forked.retries = base.retries;
  forked.assignedTo = null;
  forked.claimedPaths = [];
  forked.history = [...base.history, {
    from: base.state, to: base.state, at: Date.now(),
    reason: `fork: ${reason}`, by: null, key: `fork:${Date.now()}`,
  }];
  forked.idempotencyKeys = [...base.idempotencyKeys];
  forked.createdAt = Date.now();
  forked.updatedAt = Date.now();
  return forked;
}

export function checkpointSummary(checkpoint) {
  const cp = (typeof checkpoint === "string") ? parseCheckpoint(checkpoint) : checkpoint;
  if (!cp) return null;
  return {
    taskId: cp.taskId,
    state: cp.state,
    retries: cp.retries,
    checkpointedAt: cp.checkpointedAt,
    historyLength: (cp.history || []).length,
    restorable: isRestorable(cp),
  };
}