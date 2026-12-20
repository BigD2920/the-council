// Gedeelde capabilities (roadmap stap 5 + "als 1 agent het kan, kunnen allen het"):
// houdt bij welke raadslid welke bevoegdheid heeft, met verzoeken, goedkeuring/
// afwijzing, doorgeven aan alle agents en een audit-log. Puur (geen IO), zodat
// UI en tests hetzelfde gebruiken. Een skill beschrijft HOE je iets doet; een
// capability bepaalt of je het MAG doen. Die twee blijven gescheiden.

export const ROLES = ["Verkenner", "Bouwer", "Criticus", "Voorzitter", "Tester"];

const DEFAULT_CAPS = {
  Verkenner: ["file:read", "search:web"],
  Bouwer: ["file:read", "file:write", "shell:run", "github:push"],
  Criticus: ["file:read", "review:approve"],
  Voorzitter: ["file:read", "task:assign", "memory:write"],
  Tester: ["file:read", "test:run"],
};

export function defaultCapabilitiesForRole(role) {
  return [...(DEFAULT_CAPS[role] || [])];
}

export function emptyCapabilityState() {
  return { agents: {}, requests: [], grants: [] };
}

function clone(state) {
  const s = state || emptyCapabilityState();
  return {
    agents: Object.fromEntries(Object.entries(s.agents || {}).map(([k, v]) => [
      k, { role: v?.role ?? null, capabilities: [...(v?.capabilities || [])] },
    ])),
    requests: [...(s.requests || [])],
    grants: [...(s.grants || [])],
  };
}

export function registerAgent(state, agentId, role) {
  const s = clone(state);
  if (!s.agents[agentId]) {
    s.agents[agentId] = { role: role || null, capabilities: defaultCapabilitiesForRole(role) };
  } else if (role) {
    s.agents[agentId].role = role;
  }
  return s;
}

export function hasCapability(state, agentId, cap) {
  const a = state?.agents?.[agentId];
  return !!a && Array.isArray(a.capabilities) && a.capabilities.includes(cap);
}

export function listCapabilities(state, agentId) {
  const a = state?.agents?.[agentId];
  return a ? [...a.capabilities] : [];
}

export function grantCapability(state, agentId, cap, { by = "owner", reason = "" } = {}) {
  const s = clone(state);
  if (!s.agents[agentId]) s.agents[agentId] = { role: null, capabilities: [] };
  if (!s.agents[agentId].capabilities.includes(cap)) {
    s.agents[agentId].capabilities.push(cap);
  }
  s.grants.push({ type: "grant", agent: agentId, capability: cap, by, reason, at: Date.now() });
  return s;
}

export function revokeCapability(state, agentId, cap, { by = "owner", reason = "" } = {}) {
  const s = clone(state);
  if (s.agents[agentId]) {
    s.agents[agentId].capabilities = s.agents[agentId].capabilities.filter(c => c !== cap);
  }
  s.grants.push({ type: "revoke", agent: agentId, capability: cap, by, reason, at: Date.now() });
  return s;
}

export function requestCapability(state, fromAgentId, cap, { reason = "" } = {}) {
  const s = clone(state);
  const id = `req-${s.requests.length + 1}`;
  s.requests.push({ id, from: fromAgentId, capability: cap, reason, status: "open", at: Date.now() });
  return { state: s, request: s.requests[s.requests.length - 1] };
}

export function approveRequest(state, requestId, { by = "owner" } = {}) {
  const s = clone(state);
  const req = s.requests.find(r => r.id === requestId);
  if (!req || req.status !== "open") return { state: s, approved: false };
  req.status = "approved";
  if (!s.agents[req.from]) s.agents[req.from] = { role: null, capabilities: [] };
  if (!s.agents[req.from].capabilities.includes(req.capability)) {
    s.agents[req.from].capabilities.push(req.capability);
  }
  s.grants.push({ type: "grant", agent: req.from, capability: req.capability, by, reason: req.reason, via: requestId, at: Date.now() });
  return { state: s, approved: true };
}

export function denyRequest(state, requestId, { by = "owner", reason = "" } = {}) {
  const s = clone(state);
  const req = s.requests.find(r => r.id === requestId);
  if (!req || req.status !== "open") return { state: s, denied: false };
  req.status = "denied";
  s.grants.push({ type: "deny", agent: req.from, capability: req.capability, by, reason, via: requestId, at: Date.now() });
  return { state: s, denied: true };
}

export function propagateCapability(state, cap, { by = "owner", reason = "" } = {}) {
  const s = clone(state);
  for (const id of Object.keys(s.agents)) {
    if (!s.agents[id].capabilities.includes(cap)) {
      s.agents[id].capabilities.push(cap);
    }
  }
  s.grants.push({ type: "propagate", capability: cap, by, reason, agents: Object.keys(s.agents), at: Date.now() });
  return s;
}

export function auditLog(state) {
  return [...(state?.grants || [])];
}

export function capabilitySummary(state) {
  const agents = Object.entries(state?.agents || {}).map(([id, a]) => ({
    id, role: a?.role ?? null, capabilities: [...(a?.capabilities || [])],
  }));
  const openRequests = (state?.requests || []).filter(r => r.status === "open");
  return { agents, openRequests, totalGrants: (state?.grants || []).length };
}
