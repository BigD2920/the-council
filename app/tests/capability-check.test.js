import test from "node:test";
import assert from "node:assert/strict";
import {
  DECISIONS, checkCapability, requireCapability, gateExecution,
  resolveRequests, executionAllowed, auditTrail, capabilityReport,
} from "../src/capability-check.js";
import {
  emptyCapabilityState, registerAgent, requestCapability, grantCapability,
} from "../src/capabilities.js";

test("DECISIONS bevroren", () => {
  assert.ok(Object.isFrozen(DECISIONS));
});

test("checkCapability: toegekend -> allowed", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Bouwer");
  const r = checkCapability(s, "a", "file:write");
  assert.equal(r.allowed, true);
  assert.equal(r.decision, DECISIONS.ALLOWED);
});

test("checkCapability: niet toegekend -> denied", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  const r = checkCapability(s, "a", "github:push");
  assert.equal(r.allowed, false);
  assert.equal(r.decision, DECISIONS.DENIED);
});

test("checkCapability: ongeldige invoer -> denied", () => {
  const r = checkCapability(null, "a", "x");
  assert.equal(r.allowed, false);
});

test("requireCapability kent toe als ontbreekt", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  const r = requireCapability(s, "a", "github:push", { by: "owner" });
  assert.equal(r.granted, true);
  assert.equal(r.state.agents["a"].capabilities.includes("github:push"), true);
});

test("requireCapability doet niets als al aanwezig", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Bouwer");
  const r = requireCapability(s, "a", "file:write");
  assert.equal(r.granted, false);
});

test("gateExecution: toegestaan", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Bouwer");
  const r = gateExecution(s, "a", "file:write");
  assert.equal(r.allowed, true);
  assert.equal(r.requested, false);
});

test("gateExecution: niet toegestaan -> verzoek ingediend", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  const r = gateExecution(s, "a", "github:push");
  assert.equal(r.allowed, false);
  assert.equal(r.requested, true);
  assert.ok(r.request);
  assert.equal(r.request.status, "open");
});

test("gateExecution: autoRequest false -> geen verzoek", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  const r = gateExecution(s, "a", "github:push", { autoRequest: false });
  assert.equal(r.allowed, false);
  assert.equal(r.requested, false);
  assert.equal(r.request, null);
});

test("resolveRequests: goedkeuren en afwijzen", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  const { state: s2, request: r1 } = requestCapability(s, "a", "github:push");
  const { state: s3, request: r2 } = requestCapability(s2, "a", "shell:run");
  const out = resolveRequests(s3, [
    { requestId: r1.id, approve: true },
    { requestId: r2.id, approve: false, reason: "nee" },
  ]);
  assert.equal(out.results[0].approved, true);
  assert.equal(out.results[1].denied, true);
});

test("executionAllowed", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Bouwer");
  const r = executionAllowed(s, "a", ["file:read", "file:write"]);
  assert.equal(r.allowed, true);
  assert.deepEqual(r.missing, []);
  const r2 = executionAllowed(s, "a", ["file:read", "github:push", "onbekend"]);
  assert.equal(r2.allowed, false);
  assert.ok(r2.missing.includes("onbekend"));
});

test("auditTrail filtert op agent en cap", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  s = grantCapability(s, "a", "github:push", { by: "owner" });
  const trail = auditTrail(s, { agentId: "a", cap: "github:push" });
  assert.equal(trail.length, 1);
  assert.equal(trail[0].type, "grant");
});

test("capabilityReport bevat agents en rollen", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Bouwer");
  const rep = capabilityReport(s);
  assert.equal(rep.agents.length, 1);
  assert.equal(rep.agents[0].id, "a");
  assert.ok(Array.isArray(rep.roles));
  assert.ok(rep.roles.includes("Bouwer"));
});
