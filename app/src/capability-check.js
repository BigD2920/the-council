// Capability-check bij uitvoering (roadmap stap 10, aansluiting op capabilities.js).
// Bepaalt of een agent een bevoegdheid mag gebruiken op het moment van uitvoering,
// en legt elke beslissing vast in de audit-log. Puur (geen IO), zodat UI en
// tests hetzelfde gebruiken. Een skill beschrijft HOE; een capability bepaalt
// of je het MAG. Die twee blijven gescheiden.

import {
  hasCapability, listCapabilities, grantCapability, revokeCapability,
  requestCapability, approveRequest, denyRequest, auditLog, capabilitySummary,
  ROLES, defaultCapabilitiesForRole,
} from "./capabilities.js";

export const DECISIONS = Object.freeze({
  ALLOWED: "allowed",
  DENIED: "denied",
  REQUESTED: "requested",
});

export function checkCapability(state, agentId, cap, { reason = "" } = {}) {
  if (!state || !agentId || !cap) {
    return { decision: DECISIONS.DENIED, allowed: false, reason: "ongeldige invoer" };
  }
  if (hasCapability(state, agentId, cap)) {
    return { decision: DECISIONS.ALLOWED, allowed: true, reason: reason || "reeds toegekend" };
  }
  return { decision: DECISIONS.DENIED, allowed: false, reason: reason || "niet toegekend" };
}

export function requireCapability(state, agentId, cap, { by = "system", reason = "" } = {}) {
  const c = checkCapability(state, agentId, cap);
  if (c.allowed) return { state, granted: false, decision: c };
  const next = grantCapability(state, agentId, cap, { by, reason: reason || "vereist voor uitvoering" });
  return { state: next, granted: true, decision: { ...c, decision: DECISIONS.ALLOWED, allowed: true } };
}

export function gateExecution(state, agentId, cap, { autoRequest = true, reason = "" } = {}) {
  const c = checkCapability(state, agentId, cap);
  if (c.allowed) {
    return { state, allowed: true, requested: false, request: null, decision: c };
  }
  if (autoRequest) {
    const { state: s2, request } = requestCapability(state, agentId, cap, { reason: reason || "nodig voor uitvoering" });
    return { state: s2, allowed: false, requested: true, request, decision: c };
  }
  return { state, allowed: false, requested: false, request: null, decision: c };
}

export function resolveRequests(state, decisions, { by = "owner" } = {}) {
  let s = state;
  const results = [];
  for (const d of Array.isArray(decisions) ? decisions : []) {
    if (d.approve) {
      const r = approveRequest(s, d.requestId, { by });
      s = r.state;
      results.push({ requestId: d.requestId, approved: r.approved });
    } else {
      const r = denyRequest(s, d.requestId, { by, reason: d.reason || "" });
      s = r.state;
      results.push({ requestId: d.requestId, denied: r.denied });
    }
  }
  return { state: s, results };
}

export function executionAllowed(state, agentId, requiredCaps) {
  const caps = Array.isArray(requiredCaps) ? requiredCaps : [requiredCaps];
  const missing = caps.filter(c => !hasCapability(state, agentId, c));
  return { allowed: missing.length === 0, missing };
}

export function auditTrail(state, { agentId = null, cap = null } = {}) {
  const log = auditLog(state);
  return log.filter(g => {
    if (agentId && g.agent !== agentId) return false;
    if (cap && g.capability !== cap) return false;
    return true;
  });
}

export function capabilityReport(state) {
  const summary = capabilitySummary(state);
  return {
    agents: summary.agents.map(a => ({
      id: a.id,
      role: a.role,
      capabilities: a.capabilities,
      defaultForRole: defaultCapabilitiesForRole(a.role),
    })),
    openRequests: summary.openRequests,
    totalGrants: summary.totalGrants,
    roles: [...ROLES],
  };
}
