// Planning van computer-use acties (top 5, stap 3).
// Puur (geen IO). Geen echte OS-acties in JS; Rust doet de uitvoering.

export const ACTION_CLICK = "click";
export const ACTION_TYPE = "type";
export const ACTION_SCROLL = "scroll";
export const ACTION_KEY = "key";
export const ACTION_WAIT = "wait";
export const VALID_ACTIONS = [ACTION_CLICK, ACTION_TYPE, ACTION_SCROLL, ACTION_KEY, ACTION_WAIT];

export const RISK_LOW = "low";
export const RISK_MEDIUM = "medium";
export const RISK_HIGH = "high";
export const RISK_BLOCKED = "blocked";

const BLOCKED_TARGETS = ["payment", "delete_outside_selfwork", "send_outside_github", "install_software"];

export function normalizeAction(action) {
  if (!action || typeof action !== "object") return null;
  const type = String(action.type || "").trim().toLowerCase();
  if (!VALID_ACTIONS.includes(type)) return null;
  return {
    type,
    target: action.target ? String(action.target).trim() : null,
    params: action.params && typeof action.params === "object" ? { ...action.params } : {},
    risk: action.risk ? String(action.risk).trim() : RISK_LOW,
    expected: action.expected ? String(action.expected).trim() : null,
  };
}

export function assessRisk(action) {
  const a = normalizeAction(action);
  if (!a) return RISK_BLOCKED;
  if (a.target && BLOCKED_TARGETS.includes(a.target)) return RISK_BLOCKED;
  if (a.type === ACTION_TYPE && a.params && a.params.secret) return RISK_HIGH;
  if (a.type === ACTION_CLICK && a.target && /delete|remove|pay/i.test(a.target)) return RISK_HIGH;
  if (a.type === ACTION_KEY && a.params && /ctrl|alt|cmd/i.test(String(a.params.combo || ""))) return RISK_MEDIUM;
  return a.risk || RISK_LOW;
}

export function planStep({ step = 0, action = null, maxSteps = 50 } = {}) {
  const a = normalizeAction(action);
  if (!a) return { ok: false, reason: "invalid_action", step };
  if (!Number.isFinite(step) || step < 0) return { ok: false, reason: "invalid_step", step };
  if (step >= maxSteps) return { ok: false, reason: "max_steps_exceeded", step };
  const risk = assessRisk(a);
  if (risk === RISK_BLOCKED) return { ok: false, reason: "blocked_action", step, action: a };
  return { ok: true, reason: "ok", step, action: a, risk };
}

export function buildPlan({ name = "computer-use", steps = [] } = {}) {
  const list = Array.isArray(steps) ? steps : [];
  const planned = [];
  const errors = [];
  let i = 0;
  for (const s of list) {
    const r = planStep({ step: i, action: s?.action || s, maxSteps: 1000 });
    if (r.ok) {
      planned.push({ step: i, action: r.action, risk: r.risk });
    } else {
      errors.push({ step: i, reason: r.reason });
    }
    i++;
  }
  return {
    name: String(name || "computer-use").trim() || "computer-use",
    totalSteps: list.length,
    plannedSteps: planned.length,
    errors,
    steps: planned,
    hasBlocked: errors.some((e) => e.reason === "blocked_action"),
  };
}
