// Orchestrator state machine (roadmap stap 1, SELF_DEVELOPMENT_BLUEPRINT P0).
// Typed, resumable development workflow: queued -> preflight -> ready -> claimed
// -> planning -> implementatie -> tests -> independent review -> owner approval
// -> merged -> release verification -> completed, met zijstaten. Puur (geen IO),
// zodat UI en tests hetzelfde gebruiken. Geen LangGraph/OpenHands dependency;
// een spike beslist later of een framework wordt overgenomen.

export const STATES = Object.freeze({
  QUEUED: "queued",
  PREFLIGHT: "preflight",
  READY: "ready",
  CLAIMED: "claimed",
  PLANNING: "planning",
  IMPLEMENTATION: "implementation",
  TESTS: "tests",
  INDEPENDENT_REVIEW: "independent_review",
  OWNER_APPROVAL: "owner_approval",
  MERGED: "merged",
  RELEASE_VERIFICATION: "release_verification",
  COMPLETED: "completed",
});

export const SIDE_STATES = Object.freeze({
  WAITING_CAPACITY: "waiting_capacity",
  BLOCKED_DEPENDENCY: "blocked_dependency",
  BLOCKED_OWNER: "blocked_owner",
  RETRY_WAIT: "retry_wait",
  CANCELLED: "cancelled",
  FAILED: "failed",
});

export const ALL_STATES = Object.freeze([
  ...Object.values(STATES),
  ...Object.values(SIDE_STATES),
]);

export const TERMINAL_STATES = Object.freeze([
  STATES.COMPLETED,
  SIDE_STATES.CANCELLED,
  SIDE_STATES.FAILED,
]);

const TRANSITIONS = {
  [STATES.QUEUED]: [STATES.PREFLIGHT, SIDE_STATES.CANCELLED, SIDE_STATES.FAILED],
  [STATES.PREFLIGHT]: [STATES.READY, SIDE_STATES.BLOCKED_DEPENDENCY, SIDE_STATES.CANCELLED, SIDE_STATES.FAILED],
  [STATES.READY]: [STATES.CLAIMED, SIDE_STATES.WAITING_CAPACITY, SIDE_STATES.CANCELLED],
  [STATES.CLAIMED]: [STATES.PLANNING, SIDE_STATES.BLOCKED_OWNER, SIDE_STATES.CANCELLED, SIDE_STATES.FAILED],
  [STATES.PLANNING]: [STATES.IMPLEMENTATION, SIDE_STATES.BLOCKED_OWNER, SIDE_STATES.CANCELLED, SIDE_STATES.FAILED],
  [STATES.IMPLEMENTATION]: [STATES.TESTS, SIDE_STATES.RETRY_WAIT, SIDE_STATES.BLOCKED_OWNER, SIDE_STATES.CANCELLED, SIDE_STATES.FAILED],
  [STATES.TESTS]: [STATES.INDEPENDENT_REVIEW, SIDE_STATES.RETRY_WAIT, SIDE_STATES.FAILED, SIDE_STATES.CANCELLED],
  [STATES.INDEPENDENT_REVIEW]: [STATES.OWNER_APPROVAL, SIDE_STATES.RETRY_WAIT, SIDE_STATES.FAILED, SIDE_STATES.CANCELLED],
  [STATES.OWNER_APPROVAL]: [STATES.MERGED, SIDE_STATES.BLOCKED_OWNER, SIDE_STATES.CANCELLED, SIDE_STATES.FAILED],
  [STATES.MERGED]: [STATES.RELEASE_VERIFICATION, SIDE_STATES.FAILED],
  [STATES.RELEASE_VERIFICATION]: [STATES.COMPLETED, SIDE_STATES.FAILED],
  [STATES.COMPLETED]: [],
  [SIDE_STATES.WAITING_CAPACITY]: [STATES.READY, SIDE_STATES.CANCELLED, SIDE_STATES.FAILED],
  [SIDE_STATES.BLOCKED_DEPENDENCY]: [STATES.PREFLIGHT, SIDE_STATES.CANCELLED, SIDE_STATES.FAILED],
  [SIDE_STATES.BLOCKED_OWNER]: [
    STATES.CLAIMED, STATES.PLANNING, STATES.IMPLEMENTATION, STATES.TESTS,
    STATES.INDEPENDENT_REVIEW, STATES.OWNER_APPROVAL, SIDE_STATES.CANCELLED, SIDE_STATES.FAILED,
  ],
  [SIDE_STATES.RETRY_WAIT]: [STATES.IMPLEMENTATION, STATES.TESTS, STATES.INDEPENDENT_REVIEW, SIDE_STATES.CANCELLED, SIDE_STATES.FAILED],
  [SIDE_STATES.CANCELLED]: [],
  [SIDE_STATES.FAILED]: [SIDE_STATES.RETRY_WAIT, SIDE_STATES.CANCELLED],
};

export function isTerminal(state) {
  return TERMINAL_STATES.includes(state);
}

export function isSideState(state) {
  return Object.values(SIDE_STATES).includes(state);
}

export function isActiveState(state) {
  return !isTerminal(state) && state !== SIDE_STATES.CANCELLED;
}

export function allowedTransitions(state) {
  return [...(TRANSITIONS[state] || [])];
}

export function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

export const DEFAULT_MAX_RETRIES = 2;

export function createTask({ id, goal = "", maxRetries = DEFAULT_MAX_RETRIES, ...rest } = {}) {
  const now = Date.now();
  return {
    id: id != null ? String(id) : `task-${now}`,
    goal: String(goal ?? ""),
    state: STATES.QUEUED,
    previousState: null,
    retries: 0,
    maxRetries: Number.isFinite(maxRetries) ? maxRetries : DEFAULT_MAX_RETRIES,
    history: [],
    idempotencyKeys: [],
    claimedPaths: [],
    assignedTo: null,
    blockedReason: null,
    cancelReason: null,
    failReason: null,
    retryReason: null,
    createdAt: now,
    updatedAt: now,
    ...rest,
  };
}

export function idempotencyKey(taskId, action, attempt = 0) {
  return `${taskId}:${action}:${attempt}`;
}

export function retryCount(task) {
  return task?.retries ?? 0;
}

export function canRetry(task, maxRetries = task?.maxRetries ?? DEFAULT_MAX_RETRIES) {
  if (!task) return false;
  return (task.retries ?? 0) < (maxRetries ?? DEFAULT_MAX_RETRIES);
}

function clone(task) {
  return {
    ...task,
    history: [...(task?.history || [])],
    idempotencyKeys: [...(task?.idempotencyKeys || [])],
    claimedPaths: [...(task?.claimedPaths || [])],
  };
}

export function transition(task, to, { reason = "", by = null, key = null } = {}) {
  if (!task) return { ok: false, error: "ontbrekende taak" };
  if (!ALL_STATES.includes(to)) return { ok: false, error: `onbekende doelstatus: ${to}` };
  if (isTerminal(task.state)) return { ok: false, error: `taak is terminaal (${task.state})` };
  if (!canTransition(task.state, to)) {
    return { ok: false, error: `overgang niet toegestaan: ${task.state} -> ${to}` };
  }
  const usedKey = key || idempotencyKey(task.id, `${task.state}->${to}`, task.history.length);
  if (task.idempotencyKeys.includes(usedKey)) {
    return { ok: false, error: `dubbele idempotency-key: ${usedKey}` };
  }
  const now = Date.now();
  const next = clone(task);
  next.previousState = task.state;
  next.state = to;
  next.updatedAt = now;
  next.blockedReason = isSideState(to) && to.startsWith("blocked") ? (reason || next.blockedReason) : null;
  if (to === SIDE_STATES.CANCELLED) next.cancelReason = reason || next.cancelReason;
  if (to === SIDE_STATES.FAILED) next.failReason = reason || next.failReason;
  if (to === SIDE_STATES.RETRY_WAIT) next.retryReason = reason || next.retryReason;
  next.history.push({
    from: task.state,
    to,
    at: now,
    reason: reason || "",
    by: by || null,
    key: usedKey,
  });
  next.idempotencyKeys.push(usedKey);
  return { ok: true, task: next };
}

export function retry(task, { reason = "", by = null, maxRetries = null } = {}) {
  if (!task) return { ok: false, error: "ontbrekende taak" };
  if (!canRetry(task, maxRetries ?? task.maxRetries)) {
    return { ok: false, error: `maximaal aantal herkansingen bereikt (${task.retries}/${task.maxRetries})` };
  }
  const allowed = [STATES.IMPLEMENTATION, STATES.TESTS, STATES.INDEPENDENT_REVIEW, SIDE_STATES.FAILED, SIDE_STATES.RETRY_WAIT];
  if (!allowed.includes(task.state)) {
    return { ok: false, error: `herkansing niet mogelijk vanuit ${task.state}` };
  }
  const r = transition(task, SIDE_STATES.RETRY_WAIT, { reason: reason || "retry", by });
  if (!r.ok) return r;
  const next = clone(r.task);
  next.retries = (task.retries ?? 0) + 1;
  next.retryReason = reason || next.retryReason;
  return { ok: true, task: next };
}

export function cancel(task, { reason = "", by = null } = {}) {
  if (!task) return { ok: false, error: "ontbrekende taak" };
  if (isTerminal(task.state) && task.state !== SIDE_STATES.FAILED) {
    return { ok: false, error: `taak is al terminaal (${task.state})` };
  }
  if (!canTransition(task.state, SIDE_STATES.CANCELLED)) {
    return { ok: false, error: `annuleren niet toegestaan vanuit ${task.state}` };
  }
  return transition(task, SIDE_STATES.CANCELLED, { reason: reason || "cancelled", by });
}

export function fail(task, { reason = "", by = null } = {}) {
  if (!task) return { ok: false, error: "ontbrekende taak" };
  if (isTerminal(task.state)) {
    return { ok: false, error: `taak is al terminaal (${task.state})` };
  }
  if (!canTransition(task.state, SIDE_STATES.FAILED)) {
    return { ok: false, error: `afbreken niet toegestaan vanuit ${task.state}` };
  }
  return transition(task, SIDE_STATES.FAILED, { reason: reason || "failed", by });
}

export function block(task, { reason = "", by = null, kind = "owner" } = {}) {
  if (!task) return { ok: false, error: "ontbrekende taak" };
  if (isTerminal(task.state)) return { ok: false, error: `taak is terminaal (${task.state})` };
  const target = kind === "dependency" ? SIDE_STATES.BLOCKED_DEPENDENCY
    : kind === "capacity" ? SIDE_STATES.WAITING_CAPACITY
    : SIDE_STATES.BLOCKED_OWNER;
  if (!canTransition(task.state, target)) {
    return { ok: false, error: `blokkeren niet toegestaan: ${task.state} -> ${target}` };
  }
  return transition(task, target, { reason: reason || "blocked", by });
}

export function unblock(task, { to = null, reason = "", by = null } = {}) {
  if (!task) return { ok: false, error: "ontbrekende taak" };
  if (!isSideState(task.state) || task.state === SIDE_STATES.CANCELLED || task.state === SIDE_STATES.FAILED) {
    return { ok: false, error: `taak is niet geblokkeerd (${task.state})` };
  }
  const target = to || (task.previousState && !isSideState(task.previousState) ? task.previousState : STATES.READY);
  if (!canTransition(task.state, target)) {
    return { ok: false, error: `hervatten niet toegestaan: ${task.state} -> ${target}` };
  }
  return transition(task, target, { reason: reason || "unblocked", by });
}

export function lastTransition(task) {
  const h = task?.history || [];
  return h.length ? h[h.length - 1] : null;
}

export function stateLabel(state) {
  const labels = {
    [STATES.QUEUED]: "In wachtrij",
    [STATES.PREFLIGHT]: "Voorcontrole",
    [STATES.READY]: "Klaar om te claimen",
    [STATES.CLAIMED]: "Geclaimd",
    [STATES.PLANNING]: "Planning",
    [STATES.IMPLEMENTATION]: "Bouwen",
    [STATES.TESTS]: "Tests",
    [STATES.INDEPENDENT_REVIEW]: "Onafhankelijke review",
    [STATES.OWNER_APPROVAL]: "Wacht op eigenaar",
    [STATES.MERGED]: "Gemerged",
    [STATES.RELEASE_VERIFICATION]: "Release-controle",
    [STATES.COMPLETED]: "Klaar",
    [SIDE_STATES.WAITING_CAPACITY]: "Wacht op capaciteit",
    [SIDE_STATES.BLOCKED_DEPENDENCY]: "Geblokkeerd door afhankelijkheid",
    [SIDE_STATES.BLOCKED_OWNER]: "Wacht op eigenaar",
    [SIDE_STATES.RETRY_WAIT]: "Wacht op herkansing",
    [SIDE_STATES.CANCELLED]: "Geannuleerd",
    [SIDE_STATES.FAILED]: "Mislukt",
  };
  return labels[state] || state;
}