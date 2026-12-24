// Orchestrator events (roadmap stap 1, SELF_DEVELOPMENT_BLUEPRINT P0).
// Versioned allowlisted event schema. Elk event draagt een veilige samenvatting
// en evidence-links, nooit chain-of-thought, secrets, volledige private chats
// of credentials. Puur (geen IO), zodat UI en tests hetzelfde gebruiken.

export const EVENT_VERSION = 1;

export const EVENT_TYPES = Object.freeze([
  "task_created", "task_claimed", "agent_started", "phase_changed", "heartbeat",
  "checkpoint_saved", "file_claimed", "file_released", "tool_started",
  "tool_finished", "test_started", "test_finished", "blocker_added",
  "owner_input_requested", "handoff_created", "commit_pushed",
  "pull_request_opened", "review_submitted", "task_completed", "task_failed",
  "task_cancelled",
]);

export const REQUIRED_FIELDS = Object.freeze(["eventId", "type", "taskId", "timestamp"]);

export function isKnownType(type) {
  return EVENT_TYPES.includes(type);
}

export function createEvent({
  type, taskId, agentId = null, providerId = null, sessionId = null,
  branch = null, commitSha = null, sequence = null, summary = "", evidence = [],
  timestamp = Date.now(),
} = {}) {
  if (!isKnownType(type)) return { ok: false, error: `onbekend event-type: ${type}` };
  if (!taskId) return { ok: false, error: "taskId ontbreekt" };
  const eventId = `evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    ok: true,
    event: {
      version: EVENT_VERSION,
      eventId,
      type,
      taskId: String(taskId),
      agentId: agentId ? String(agentId) : null,
      providerId: providerId ? String(providerId) : null,
      sessionId: sessionId ? String(sessionId) : null,
      branch: branch ? String(branch) : null,
      commitSha: commitSha ? String(commitSha) : null,
      sequence: Number.isFinite(sequence) ? sequence : null,
      timestamp: Number.isFinite(timestamp) ? timestamp : Date.now(),
      summary: String(summary ?? "").slice(0, 500),
      evidence: Array.isArray(evidence) ? [...evidence] : [],
    },
  };
}

export function validateEvent(event) {
  const errors = [];
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    return { ok: false, errors: ["event moet een object zijn"] };
  }
  for (const f of REQUIRED_FIELDS) {
    if (event[f] == null || event[f] === "") errors.push(`ontbrekend veld: ${f}`);
  }
  if (event.version !== EVENT_VERSION) errors.push(`ongeldige versie: ${event.version}`);
  if (event.type && !isKnownType(event.type)) errors.push(`onbekend type: ${event.type}`);
  if (event.summary != null && typeof event.summary !== "string") errors.push("summary moet tekst zijn");
  if (event.evidence != null && !Array.isArray(event.evidence)) errors.push("evidence moet een array zijn");
  const lowered = String(event.summary ?? "").toLowerCase();
  for (const bad of ["password", "secret", "api_key", "token", "chain-of-thought", "private chat"]) {
    if (lowered.includes(bad)) errors.push(`verboden inhoud in summary: ${bad}`);
  }
  return { ok: errors.length === 0, errors };
}

export function appendEvent(events, event) {
  const v = validateEvent(event);
  if (!v.ok) return { ok: false, events: Array.isArray(events) ? [...events] : [], errors: v.errors };
  const list = Array.isArray(events) ? [...events] : [];
  if (list.some(e => e.eventId === event.eventId)) {
    return { ok: true, events: list, duplicate: true };
  }
  list.push(event);
  list.sort((a, b) => {
    if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
    const sa = a.sequence ?? 0, sb = b.sequence ?? 0;
    return sa - sb;
  });
  return { ok: true, events: list, duplicate: false };
}

export function filterEvents(events, { taskId = null, type = null, agentId = null, since = null } = {}) {
  const list = Array.isArray(events) ? events : [];
  return list.filter(e => {
    if (taskId && e.taskId !== String(taskId)) return false;
    if (type && e.type !== type) return false;
    if (agentId && e.agentId !== String(agentId)) return false;
    if (since != null && !(e.timestamp >= since)) return false;
    return true;
  });
}

export function lastEvent(events, taskId = null) {
  const filtered = filterEvents(events, { taskId });
  if (!filtered.length) return null;
  return filtered[filtered.length - 1];
}

export function eventSummary(events) {
  const list = Array.isArray(events) ? events : [];
  const byType = {};
  for (const e of list) byType[e.type] = (byType[e.type] || 0) + 1;
  const tasks = new Set(list.map(e => e.taskId));
  return { total: list.length, tasks: tasks.size, byType };
}

export function makeHeartbeat(taskId, { agentId = null, state = null, progress = null } = {}) {
  return createEvent({
    type: "heartbeat",
    taskId,
    agentId,
    summary: state ? `status: ${state}${progress != null ? ` (${progress})` : ""}` : "heartbeat",
    evidence: progress != null ? [{ progress }] : [],
  });
}