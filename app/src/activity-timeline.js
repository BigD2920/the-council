// Event-driven activity tijdlijn (roadmap stap 7).
// Puur (geen IO): zet orchestrator-events (stap 1) om naar een nette tijdlijn
// met stap, wie, tijd, resultaat. Geen verzonnen tijden.

const PLAIN_ESC = s => String(s ?? "").replace(/[&<>\"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const STEP_LABELS = {
  task_created: "Taak aangemaakt",
  task_claimed: "Taak opgepakt",
  agent_started: "Agent gestart",
  phase_changed: "Fase gewijzigd",
  heartbeat: "Heartbeat",
  checkpoint_saved: "Checkpoint bewaard",
  file_claimed: "Bestand geclaimd",
  file_released: "Bestand vrijgegeven",
  tool_started: "Tool gestart",
  tool_finished: "Tool klaar",
  test_started: "Test gestart",
  test_finished: "Test klaar",
  blocker_added: "Blokkade",
  owner_input_requested: "Wacht op eigenaar",
  handoff_created: "Overdracht",
  commit_pushed: "Commit gepusht",
  pull_request_opened: "Pull request geopend",
  review_submitted: "Review ingediend",
  task_completed: "Taak voltooid",
  task_failed: "Taak mislukt",
  task_cancelled: "Taak geannuleerd",
};

function toArray(events) {
  return Array.isArray(events) ? events : [];
}

function whoFor(event) {
  if (!event) return "Onbekend";
  if (event.agentId) return String(event.agentId);
  if (event.providerId) return String(event.providerId);
  return "The Council";
}

function resultFor(event) {
  if (!event) return null;
  if (event.summary && String(event.summary).trim()) return String(event.summary).trim();
  if (Array.isArray(event.evidence) && event.evidence.length) {
    try { return JSON.stringify(event.evidence[0]); } catch { return null; }
  }
  return null;
}

export function eventToStep(event) {
  if (!event || typeof event !== "object") return null;
  if (!STEP_LABELS[event.type]) return null;
  return {
    step: STEP_LABELS[event.type],
    type: event.type,
    who: whoFor(event),
    time: Number.isFinite(event.timestamp) ? event.timestamp : null,
    result: resultFor(event),
    taskId: event.taskId ? String(event.taskId) : null,
    agentId: event.agentId ? String(event.agentId) : null,
    eventId: event.eventId ? String(event.eventId) : null,
  };
}

export function eventsToTimeline(events, { taskId = null, types = null, limit = null } = {}) {
  const list = toArray(events);
  let filtered = taskId ? list.filter(e => e && e.taskId === String(taskId)) : list;
  if (Array.isArray(types) && types.length) {
    const set = new Set(types);
    filtered = filtered.filter(e => set.has(e?.type));
  }
  const steps = filtered
    .map(eventToStep)
    .filter(Boolean);
  steps.sort((a, b) => {
    const ta = a.time ?? 0, tb = b.time ?? 0;
    if (ta !== tb) return ta - tb;
    return String(a.eventId || "").localeCompare(String(b.eventId || ""));
  });
  if (Number.isFinite(limit) && limit > 0) return steps.slice(-limit);
  return steps;
}

export function timelineByTask(events) {
  const list = toArray(events);
  const map = new Map();
  for (const e of list) {
    if (!e || !e.taskId) continue;
    if (!map.has(e.taskId)) map.set(e.taskId, []);
    map.get(e.taskId).push(e);
  }
  const out = {};
  for (const [k, v] of map) out[k] = eventsToTimeline(v);
  return out;
}

export function stepLabel(type) {
  return STEP_LABELS[type] || type || "Onbekend";
}

export function timelineSummary(steps) {
  const arr = Array.isArray(steps) ? steps : [];
  return {
    total: arr.length,
    first: arr.length ? arr[0] : null,
    last: arr.length ? arr[arr.length - 1] : null,
    types: [...new Set(arr.map(s => s.type))],
  };
}

export function eventsToTimelineHtml(stepsOrEvents, esc = PLAIN_ESC) {
  const input = Array.isArray(stepsOrEvents) ? stepsOrEvents : [];
  const steps = input.length && input[0] && input[0].step
    ? input
    : eventsToTimeline(input);
  if (!steps.length) return "";
  const html = steps.map(s => {
    const timeStr = s.time ? new Date(s.time).toLocaleString("nl-BE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
    return `<li style="margin:4px 0">
      <b>${esc(s.step)}</b>
      ${s.who ? `<span class="obs-muted"> · ${esc(s.who)}</span>` : ""}
      ${timeStr ? `<span class="obs-muted"> · ${esc(timeStr)}</span>` : ""}
      ${s.result ? `<div class="obs-muted" style="margin:2px 0 0;white-space:pre-wrap">${esc(String(s.result).slice(0, 200))}</div>` : ""}
    </li>`;
  }).join("");
  return `<ol class="activity-timeline" style="margin:6px 0 0;padding-left:18px;font-size:0.84rem">${html}</ol>`;
}