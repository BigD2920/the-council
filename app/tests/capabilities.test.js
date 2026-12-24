import test from "node:test";
import assert from "node:assert/strict";
import {
  ROLES, defaultCapabilitiesForRole, emptyCapabilityState, registerAgent,
  hasCapability, listCapabilities, grantCapability, revokeCapability,
  requestCapability, approveRequest, denyRequest, propagateCapability,
  auditLog, capabilitySummary,
} from "../src/capabilities.js";

test("rollen hebben standaard bevoegdheden", () => {
  assert.ok(defaultCapabilitiesForRole("Bouwer").includes("github:push"));
  assert.ok(defaultCapabilitiesForRole("Tester").includes("test:run"));
  assert.deepEqual(defaultCapabilitiesForRole("Onbekend"), []);
});

test("registerAgent kent standaard capabilities toe op basis van rol", () => {
  const s = registerAgent(emptyCapabilityState(), "bouwer-1", "Bouwer");
  assert.ok(hasCapability(s, "bouwer-1", "github:push"));
  assert.equal(s.agents["bouwer-1"].role, "Bouwer");
});

test("hasCapability en listCapabilities", () => {
  const s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  assert.equal(hasCapability(s, "a", "file:read"), true);
  assert.equal(hasCapability(s, "a", "github:push"), false);
  assert.equal(hasCapability(s, "a", "onbekend", "file:read"), false);
  assert.deepEqual(listCapabilities(s, "onbekend"), []);
});

test("grant en revoke werken en loggen", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  s = grantCapability(s, "a", "github:push", { by: "owner", reason: "test" });
  assert.ok(hasCapability(s, "a", "github:push"));
  const log = auditLog(s);
  assert.equal(log.length, 1);
  assert.equal(log[0].type, "grant");
  s = revokeCapability(s, "a", "github:push", { by: "owner" });
  assert.equal(hasCapability(s, "a", "github:push"), false);
  assert.equal(auditLog(s).length, 2);
});

test("grant is idempotent", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  s = grantCapability(s, "a", "file:read");
  s = grantCapability(s, "a", "file:read");
  assert.equal(listCapabilities(s, "a").filter(c => c === "file:read").length, 1);
});

test("verzoek indienen, goedkeuren en afwijzen", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  const { state: s2, request } = requestCapability(s, "a", "github:push", { reason: "nodig" });
  assert.equal(request.status, "open");
  const { state: s3, approved } = approveRequest(s2, request.id, { by: "owner" });
  assert.equal(approved, true);
  assert.ok(hasCapability(s3, "a", "github:push"));
  const { state: s4, request: r2 } = requestCapability(s3, "a", "shell:run");
  const { state: s5, denied } = denyRequest(s4, r2.id, { by: "owner", reason: "nee" });
  assert.equal(denied, true);
  assert.equal(hasCapability(s5, "a", "shell:run"), false);
});

test("approve van onbekend of al afgehandeld verzoek faalt", () => {
  const s = emptyCapabilityState();
  const { approved } = approveRequest(s, "req-999");
  assert.equal(approved, false);
});

test("propagateCapability kent de bevoegdheid toe aan alle agents", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  s = registerAgent(s, "b", "Tester");
  assert.equal(hasCapability(s, "a", "github:push"), false);
  assert.equal(hasCapability(s, "b", "github:push"), false);
  s = propagateCapability(s, "github:push", { by: "owner", reason: "team-besluit" });
  assert.ok(hasCapability(s, "a", "github:push"));
  assert.ok(hasCapability(s, "b", "github:push"));
  const last = auditLog(s).at(-1);
  assert.equal(last.type, "propagate");
  assert.deepEqual(last.agents.sort(), ["a", "b"]);
});

test("capabilitySummary toont open verzoeken", () => {
  let s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  const { state: s2 } = requestCapability(s, "a", "github:push");
  const sum = capabilitySummary(s2);
  assert.equal(sum.openRequests.length, 1);
  assert.equal(sum.agents.length, 1);
});

test("een afgewezen verzoek is gesloten en kan niet alsnog goedgekeurd worden", () => {
  const s = registerAgent(emptyCapabilityState(), "a", "Verkenner");
  const { state: s2, request } = requestCapability(s, "a", "shell:run");
  const { state: s3 } = denyRequest(s2, request.id, { reason: "nee" });
  assert.equal(s3.requests[0].status, "denied");
  const again = approveRequest(s3, request.id);
  assert.equal(again.approved, false);
  assert.equal(hasCapability(again.state, "a", "shell:run"), false);
});
