/**
 * Versioned, privacy-minimizing activity event contract.
 *
 * This module is deliberately a pure boundary: it validates events before they are
 * persisted or rendered. It does not claim that a producer is authenticated; callers
 * must bind agent/task identity to trusted orchestration state before accepting events.
 */
export const ACTIVITY_EVENT_VERSION = 1;
export const ACTIVITY_EVENT_LIMIT = 500;

export const ACTIVITY_EVENT_TYPES = Object.freeze([
  "task.created",
  "task.claimed",
  "task.phase",
  "task.heartbeat",
  "task.blocked",
  "task.test",
  "task.commit",
  "task.pull_request",
  "task.completed",
  "task.failed",
  "task.cancelled",
  "scheduler.scanning",
  "scheduler.dispatched",
  "scheduler.paused",
  "scheduler.resumed",
  "scheduler.backoff",
  "scheduler.offline",
]);

const EVENT_KEYS = new Set([
  "version", "eventId", "taskId", "projectId", "agentId", "provider",
  "type", "occurredAt", "sequence", "summary", "evidence",
]);
const EVIDENCE_KEYS = new Set(["kind", "label", "path", "url"]);
const EVIDENCE_KINDS = new Set(["file", "test", "commit", "pull_request", "check"]);

function shortText(value, field, max, optional = false) {
  if (optional && (value === undefined || value === null || value === "")) return "";
  if (typeof value !== "string") throw new TypeError(`Ongeldig activiteitveld: ${field}.`);
  const result = value.trim();
  if (!result || result.length > max || /[\u0000-\u001f\u007f]/.test(result)) {
    throw new TypeError(`Ongeldig activiteitveld: ${field}.`);
  }
  return result;
}

function safeEvidence(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new TypeError("Ongeldig bewijsitem.");
  }
  for (const key of Object.keys(item)) {
    if (!EVIDENCE_KEYS.has(key)) throw new TypeError(`Onbekend bewijsveld: ${key}.`);
  }
  const kind = shortText(item.kind, "evidence.kind", 32);
  if (!EVIDENCE_KINDS.has(kind)) throw new TypeError("Onbekend bewijstype.");
  const label = shortText(item.label, "evidence.label", 120);
  const evidence = { kind, label };

  if (item.path !== undefined) {
    const path = shortText(item.path, "evidence.path", 300);
    if (path.startsWith("/") || path.includes("\\") || /^[a-z]:/i.test(path)
      || path.split("/").some(part => !part || part === "." || part === "..")) {
      throw new TypeError("Bewijspad valt buiten de projectmap.");
    }
    evidence.path = path;
  }
  if (item.url !== undefined) {
    const url = shortText(item.url, "evidence.url", 500);
    let parsed;
    try { parsed = new URL(url); } catch { throw new TypeError("Ongeldige bewijslink."); }
    if (parsed.protocol !== "https:" || parsed.hostname !== "github.com"
      || parsed.username || parsed.password) {
      throw new TypeError("Alleen veilige GitHub-bewijslinks zijn toegestaan.");
    }
    evidence.url = parsed.href;
  }
  if (!evidence.path && !evidence.url && kind !== "test") {
    throw new TypeError("Bewijs vereist een projectpad of GitHub-link.");
  }
  return Object.freeze(evidence);
}

/**
 * Validates and returns a minimal immutable event.
 * Unknown keys are rejected so prompts, secrets and arbitrary tool payloads cannot
 * accidentally become part of the shared activity stream.
 */
export function normalizeActivityEvent(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new TypeError("Activiteit moet een object zijn.");
  }
  for (const key of Object.keys(raw)) {
    if (!EVENT_KEYS.has(key)) throw new TypeError(`Onbekend activiteitveld: ${key}.`);
  }
  if (raw.version !== ACTIVITY_EVENT_VERSION) throw new TypeError("Onbekende activiteitversie.");
  const type = shortText(raw.type, "type", 40);
  if (!ACTIVITY_EVENT_TYPES.includes(type)) throw new TypeError("Onbekend activiteitstype.");
  if (!Number.isSafeInteger(raw.sequence) || raw.sequence < 0) {
    throw new TypeError("Activiteit vereist een geldig volgnummer.");
  }
  const occurredAt = shortText(raw.occurredAt, "occurredAt", 40);
  if (!Number.isFinite(Date.parse(occurredAt))) throw new TypeError("Ongeldige activiteitstijd.");
  if (raw.evidence !== undefined && (!Array.isArray(raw.evidence) || raw.evidence.length > 10)) {
    throw new TypeError("Ongeldige bewijslijst.");
  }

  return Object.freeze({
    version: ACTIVITY_EVENT_VERSION,
    eventId: shortText(raw.eventId, "eventId", 120),
    taskId: shortText(raw.taskId, "taskId", 120),
    projectId: shortText(raw.projectId, "projectId", 120),
    agentId: shortText(raw.agentId, "agentId", 120),
    provider: shortText(raw.provider, "provider", 80),
    type,
    occurredAt: new Date(Date.parse(occurredAt)).toISOString(),
    sequence: raw.sequence,
    summary: shortText(raw.summary, "summary", 240, true),
    evidence: Object.freeze((raw.evidence || []).map(safeEvidence)),
  });
}

/** Deduplicates by immutable event ID and keeps a bounded chronological journal. */
export function mergeActivityEvents(existing = [], incoming = [], limit = ACTIVITY_EVENT_LIMIT) {
  if (!Array.isArray(existing) || !Array.isArray(incoming)) {
    throw new TypeError("Activiteiten moeten lijsten zijn.");
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 5000) {
    throw new RangeError("Ongeldige limiet voor de activiteitentijdlijn.");
  }
  const byId = new Map();
  for (const event of [...existing, ...incoming]) {
    const safe = normalizeActivityEvent(event);
    if (!byId.has(safe.eventId)) byId.set(safe.eventId, safe);
  }
  return [...byId.values()]
    .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt)
      || a.sequence - b.sequence || a.eventId.localeCompare(b.eventId))
    .slice(-limit);
}

/** Heartbeat age is a freshness signal, not proof that an agent is healthy. */
export function activityFreshness(task, now = Date.now(), staleAfterMs = 45_000) {
  if (!task || typeof task !== "object") return "unknown";
  if (["done", "completed", "failed", "cancelled"].includes(task.status)) return "terminal";
  const heartbeat = Number(task.heartbeatAt);
  if (!Number.isFinite(heartbeat) || heartbeat <= 0) return "unknown";
  if (!Number.isFinite(now) || !Number.isFinite(staleAfterMs) || staleAfterMs < 1) {
    throw new RangeError("Ongeldige heartbeat-instellingen.");
  }
  return now - heartbeat > staleAfterMs ? "stale" : "live";
}

/** Returns null unless a real checklist exists; never invents a progress percentage. */
export function checklistProgress(items) {
  if (!Array.isArray(items) || items.length === 0) return null;
  const valid = items.filter(item => item && typeof item === "object"
    && typeof item.id === "string" && item.id.trim()
    && ["todo", "doing", "done", "blocked"].includes(item.status));
  if (valid.length !== items.length) throw new TypeError("Ongeldige voortgangschecklist.");
  const completed = valid.filter(item => item.status === "done").length;
  return Object.freeze({
    completed,
    total: valid.length,
    percent: Math.round((completed / valid.length) * 100),
  });
}
