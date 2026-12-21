// Veiligheidschecks voor computer use (top 5, stap 3).
// Puur (geen IO). Verboden acties altijd geweigerd, ook na "Ja".

export const MAX_STEPS_PER_SESSION = 100;
export const MAX_CLICKS_PER_MINUTE = 60;

export const VERDICT_ALLOW = "allow";
export const VERDICT_DENY = "deny";
export const VERDICT_STOP = "stop";

const FORBIDDEN = new Set([
  "payment",
  "delete_outside_selfwork",
  "send_outside_github",
  "install_software",
  "modify_system_settings",
  "access_credentials",
]);

export function isForbidden(action) {
  if (!action || typeof action !== "object") return false;
  const target = String(action.target || action.type || "").toLowerCase();
  for (const f of FORBIDDEN) {
    if (target.includes(f)) return true;
  }
  if (action.params && action.params.forbidden === true) return true;
  return false;
}

export function checkStep({ action = null, stepsSoFar = 0, clicksLastMinute = 0, stopRequested = false } = {}) {
  if (stopRequested) {
    return { verdict: VERDICT_STOP, reason: "stop_requested" };
  }
  if (isForbidden(action)) {
    return { verdict: VERDICT_DENY, reason: "forbidden_action" };
  }
  if (stepsSoFar >= MAX_STEPS_PER_SESSION) {
    return { verdict: VERDICT_DENY, reason: "max_steps_exceeded" };
  }
  if (clicksLastMinute >= MAX_CLICKS_PER_MINUTE) {
    return { verdict: VERDICT_DENY, reason: "rate_limit_exceeded" };
  }
  return { verdict: VERDICT_ALLOW, reason: "ok" };
}

export function sessionAllowed({ stepsSoFar = 0, stopRequested = false } = {}) {
  if (stopRequested) return false;
  return stepsSoFar < MAX_STEPS_PER_SESSION;
}

export function safetySummary(checks = []) {
  const list = Array.isArray(checks) ? checks : [];
  const denied = list.filter((c) => c?.verdict === VERDICT_DENY).length;
  const stopped = list.filter((c) => c?.verdict === VERDICT_STOP).length;
  const allowed = list.filter((c) => c?.verdict === VERDICT_ALLOW).length;
  return { total: list.length, allowed, denied, stopped };
}
