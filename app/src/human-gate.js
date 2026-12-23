// Human-in-the-loop als first-class transition (roadmap stap 2).
// Puur (geen IO): de echte pauze/hervat in selfwork.rs is eigenaar-werk.
// Een gate is gebonden aan één exacte actie via een digest; zonder match of
// na verloop gebeurt er niets (fail-closed).

export const GATE_STATES = Object.freeze({
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  EXPIRED: "expired",
});

export const DEFAULT_GATE_TTL_MS = 120_000;
export const MIN_GATE_TTL_MS = 5_000;
export const MAX_GATE_TTL_MS = 600_000;

function canonicalize(action) {
  const type = String(action?.type || "").trim();
  const target = String(action?.target || "").trim();
  const params = action?.params && typeof action.params === "object"
    ? Object.keys(action.params).sort().reduce((acc, k) => { acc[k] = action.params[k]; return acc; }, {})
    : {};
  return JSON.stringify({ type, target, params });
}

function makeToken() {
  return "gate-" + Math.random().toString(36).slice(2, 10) + "-" + Date.now().toString(36);
}

export function createGate({ action, now = Date.now(), ttlMs = DEFAULT_GATE_TTL_MS, id = null, requestedBy = "model", reason = "" } = {}) {
  if (!action || typeof action !== "object") {
    return { ok: false, error: "Geen geldige actie voor de gate." };
  }
  const digest = canonicalize(action);
  if (!digest || digest === '{"type":"","target":"","params":{}}') {
    return { ok: false, error: "Actie is leeg; gate niet aangemaakt." };
  }
  const ttl = Math.max(MIN_GATE_TTL_MS, Math.min(MAX_GATE_TTL_MS, Number(ttlMs) || DEFAULT_GATE_TTL_MS));
  const gateId = id || ("g-" + Math.random().toString(36).slice(2, 10));
  return {
    ok: true,
    gate: {
      id: gateId,
      token: makeToken(),
      state: GATE_STATES.PENDING,
      action: {
        type: String(action.type || "").trim(),
        target: String(action.target || "").trim(),
        params: action.params && typeof action.params === "object" ? { ...action.params } : {},
      },
      digest,
      reason: String(reason || "").slice(0, 400),
      requestedBy: String(requestedBy || "model").slice(0, 120),
      createdAt: now,
      expiresAt: now + ttl,
      decidedAt: null,
      decision: null,
      decisionReason: "",
      consumed: false,
      resumePayload: null,
    },
  };
}

export function isExpired(gate, now = Date.now()) {
  if (!gate) return true;
  return now > gate.expiresAt;
}

export function decideGate(gate, approved, { now = Date.now(), reason = "" } = {}) {
  if (!gate) return { ok: false, error: "Geen gate." };
  if (gate.state !== GATE_STATES.PENDING) {
    return { ok: false, error: `Gate staat niet meer open (status: ${gate.state}).` };
  }
  if (isExpired(gate, now)) {
    gate.state = GATE_STATES.EXPIRED;
    return { ok: false, error: "Gate is verlopen." };
  }
  if (approved) {
    gate.state = GATE_STATES.APPROVED;
    gate.decision = "approved";
    gate.decidedAt = now;
    gate.decisionReason = String(reason || "").slice(0, 400);
    gate.resumePayload = { gateId: gate.id, token: gate.token, digest: gate.digest, approvedAt: now };
    return { ok: true, state: GATE_STATES.APPROVED, resumePayload: gate.resumePayload };
  }
  gate.state = GATE_STATES.REJECTED;
  gate.decision = "rejected";
  gate.decidedAt = now;
  gate.decisionReason = String(reason || "").slice(0, 400);
  return { ok: true, state: GATE_STATES.REJECTED };
}

export function expireGate(gate, now = Date.now()) {
  if (!gate) return { ok: false, error: "Geen gate." };
  if (gate.state === GATE_STATES.PENDING && isExpired(gate, now)) {
    gate.state = GATE_STATES.EXPIRED;
    return { ok: true, expired: true };
  }
  return { ok: true, expired: false };
}

export function resumeGate(gate, actionToRun, { now = Date.now() } = {}) {
  if (!gate) return { ok: false, error: "Geen gate." };
  if (gate.state !== GATE_STATES.APPROVED) {
    return { ok: false, error: `Gate is niet goedgekeurd (status: ${gate.state}).` };
  }
  if (gate.consumed) {
    return { ok: false, error: "Gate is al één keer gebruikt." };
  }
  if (isExpired(gate, now)) {
    gate.state = GATE_STATES.EXPIRED;
    return { ok: false, error: "Gate is verlopen; vraag opnieuw toestemming." };
  }
  const actualDigest = canonicalize(actionToRun);
  if (actualDigest !== gate.digest) {
    return { ok: false, error: "Actie wijkt af van de goedgekeurde gate; nieuwe goedkeuring vereist." };
  }
  gate.consumed = true;
  gate.state = "executed";
  return { ok: true, resumePayload: gate.resumePayload };
}

export function gateStatus(gate, now = Date.now()) {
  if (!gate) return GATE_STATES.EXPIRED;
  if (gate.state === GATE_STATES.PENDING && isExpired(gate, now)) return GATE_STATES.EXPIRED;
  return gate.state;
}

export function gateSummary(gate) {
  if (!gate) return null;
  return {
    id: gate.id,
    state: gate.state,
    actionType: gate.action?.type,
    target: gate.action?.target,
    reason: gate.reason,
    createdAt: gate.createdAt,
    expiresAt: gate.expiresAt,
    decidedAt: gate.decidedAt,
    consumed: gate.consumed,
    hasResumePayload: !!gate.resumePayload,
  };
}

export function interruptPayload(gate) {
  if (!gate) return null;
  return {
    gateId: gate.id,
    token: gate.token,
    question: `Mag ik deze actie uitvoeren: ${gate.action.type} op ${gate.action.target}?`,
    action: gate.action,
    digest: gate.digest,
    expiresAt: gate.expiresAt,
  };
}