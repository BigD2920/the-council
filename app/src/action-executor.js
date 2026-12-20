// Echte computer-acties: planning en validatie (roadmap stap 3).
// Puur (geen IO, geen OS-acties): plant een exacte, short-lived, approved
// atomic action en controleert de approval-token. De Rust-uitvoerder blijft
// eigenaar-werk. Gevaarlijke acties (buiten zelfwerk-map, versturen buiten
// GitHub, betalen) worden altijd geweigerd, ook na "Ja".

import { proposeAction, decideAction, verifyAndConsumeApproval, ALLOWED_ACTION_TYPES } from "./action-policy.js";

export const RISK_LEVELS = Object.freeze({ LOW: "low", MEDIUM: "medium", HIGH: "high", CRITICAL: "critical" });

const FORBIDDEN_TARGET_PATTERNS = [
  /pay|purchase|checkout|transfer|invoice/i,
  /send[_-]?mail|send[_-]?message|smtp/i,
  /\.\.\//,
  /\.\.\\/,
  /rm\s+-rf|del\s+\/|format\s+c:/i,
  /powershell|cmd\.exe|bash|shell|exec/i,
];

export function isForbiddenAction({ type, target, params } = {}) {
  const t = String(type || "").trim();
  const tgt = String(target || "").trim();
  if (!ALLOWED_ACTION_TYPES.includes(t)) {
    if (t) return { forbidden: true, reason: `Actietype '${t}' is niet toegestaan.` };
  }
  for (const re of FORBIDDEN_TARGET_PATTERNS) {
    if (re.test(t) || re.test(tgt)) {
      return { forbidden: true, reason: "Gevaarlijke of verboden actie (buiten zelfwerk-map, versturen, betalen)." };
    }
  }
  const p = params && typeof params === "object" ? params : {};
  for (const v of Object.values(p)) {
    const s = String(v ?? "");
    if (/pay|purchase|send|transfer/i.test(s)) {
      return { forbidden: true, reason: "Gevaarlijke of verboden actie via parameters." };
    }
  }
  return { forbidden: false, reason: null };
}

export function classifyRisk({ type, target } = {}) {
  const t = String(type || "").trim();
  if (t === "copy_text") return RISK_LEVELS.LOW;
  if (t === "open_url") {
    if (/github\.com/i.test(String(target || ""))) return RISK_LEVELS.LOW;
    return RISK_LEVELS.MEDIUM;
  }
  if (t === "open_library_folder") return RISK_LEVELS.MEDIUM;
  return RISK_LEVELS.HIGH;
}

export function planAction({ type, target, params = {}, reason = "", requestedBy = "model", now = Date.now(), ttlMs } = {}) {
  const forbidden = isForbiddenAction({ type, target, params });
  if (forbidden.forbidden) {
    return { ok: false, error: forbidden.reason, forbidden: true };
  }
  const proposed = proposeAction({ type, target, params, reason, requestedBy, now, ttlMs });
  if (!proposed.ok) {
    return { ok: false, error: proposed.error, forbidden: /verboden|niet op de veilige/i.test(proposed.error) };
  }
  const proposal = proposed.proposal;
  const plan = {
    actionId: proposal.id,
    type: proposal.type,
    target: proposal.target,
    params: proposal.params,
    digest: proposal.digest,
    risk: classifyRisk({ type: proposal.type, target: proposal.target }),
    requiresApproval: true,
    reason: proposal.reason,
    requestedBy: proposal.requestedBy,
    createdAt: proposal.createdAt,
    expiresAt: proposal.expiresAt,
    proposal,
  };
  return { ok: true, plan };
}

export function validateExecution({ plan, proposal, action, now = Date.now() } = {}) {
  if (!plan || typeof plan !== "object") {
    return { ok: false, error: "Geen geldig plan." };
  }
  const forbidden = isForbiddenAction(plan);
  if (forbidden.forbidden) {
    return { ok: false, error: forbidden.reason, forbidden: true };
  }
  const p = proposal || plan.proposal;
  if (!p) return { ok: false, error: "Geen approval-proposal." };
  const r = verifyAndConsumeApproval(p, action, now);
  if (!r.ok) return r;
  const actualDigest = (function canonicalize(a) {
    const type = String(a?.type || "").trim();
    const target = String(a?.target || "").trim();
    const params = a?.params && typeof a.params === "object"
      ? Object.keys(a.params).sort().reduce((acc, k) => { acc[k] = a.params[k]; return acc; }, {})
      : {};
    return JSON.stringify({ type, target, params });
  })(action);
  if (actualDigest !== plan.digest) {
    return { ok: false, error: "Actie wijkt af van het goedgekeurde voorstel; nieuwe goedkeuring vereist." };
  }
  return { ok: true, executedAt: now, actionId: plan.actionId };
}

export function approvePlan(plan, approved, now = Date.now()) {
  if (!plan?.proposal) return { ok: false, error: "Geen proposal." };
  return decideAction(plan.proposal, approved, now);
}

export function buildReceipt(plan, { ok, result = null, error = null, now = Date.now() } = {}) {
  return {
    actionId: plan?.actionId || null,
    type: plan?.type || null,
    target: plan?.target || null,
    risk: plan?.risk || null,
    ok: !!ok,
    result: result != null ? String(result).slice(0, 500) : null,
    error: error ? String(error).slice(0, 500) : null,
    executedAt: now,
  };
}

export { decideAction, verifyAndConsumeApproval } from "./action-policy.js";