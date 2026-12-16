import test from "node:test";
import assert from "node:assert/strict";
import { validateAgentRoleConfig, parseAgentRoleConfig } from "../src/orchestration-config.js";

const valid = {
  schemaVersion: 1,
  configId: "council-agent-roles-v1",
  roles: [{
    id: "researcher",
    name: "Researcher",
    purpose: "Find and assess sources.",
    capabilities: ["research", "synthesis"],
    outputFormat: "markdown",
    retryPolicy: { maxAttempts: 3, initialDelayMs: 500, maxDelayMs: 8000, maxElapsedMs: 30000 }
  }]
};

test("accepts valid role config and returns an immutable defensive copy", () => {
  const result = validateAgentRoleConfig(valid);
  assert.equal(result.ok, true);
  assert.notEqual(result.config, valid);
  assert.equal(Object.isFrozen(result.config.roles[0].retryPolicy), true);
  assert.equal(result.config.roles[0].id, "researcher");
});

test("parses valid JSON and rejects malformed or missing input", () => {
  assert.equal(parseAgentRoleConfig(JSON.stringify(valid)).ok, true);
  assert.equal(parseAgentRoleConfig("{").ok, false);
  assert.equal(validateAgentRoleConfig(null).ok, false);
});

test("rejects unknown keys, including permission and tool escalation fields", () => {
  assert.equal(validateAgentRoleConfig({ ...valid, permissions: ["shell"] }).ok, false);
  const role = { ...valid.roles[0], tools: ["exec"] };
  assert.equal(validateAgentRoleConfig({ ...valid, roles: [role] }).ok, false);
});

test("rejects duplicate IDs, incompatible versions and unsupported enum values", () => {
  assert.equal(validateAgentRoleConfig({ ...valid, roles: [valid.roles[0], valid.roles[0]] }).ok, false);
  assert.equal(validateAgentRoleConfig({ ...valid, schemaVersion: 2 }).ok, false);
  assert.equal(validateAgentRoleConfig({ ...valid, roles: [{ ...valid.roles[0], outputFormat: "shell" }] }).ok, false);
});

test("rejects missing fields, unsafe retry bounds and duplicate capabilities", () => {
  assert.equal(validateAgentRoleConfig({ ...valid, roles: [{ id: "researcher" }] }).ok, false);
  assert.equal(validateAgentRoleConfig({ ...valid, roles: [{ ...valid.roles[0], capabilities: ["research", "research"] }] }).ok, false);
  assert.equal(validateAgentRoleConfig({ ...valid, roles: [{ ...valid.roles[0], retryPolicy: { ...valid.roles[0].retryPolicy, maxAttempts: 99 } }] }).ok, false);
  assert.equal(validateAgentRoleConfig({ ...valid, roles: [{ ...valid.roles[0], retryPolicy: { ...valid.roles[0].retryPolicy, maxElapsedMs: 100 } }] }).ok, false);
});

test("rejects oversized documents and too many roles", () => {
  assert.equal(parseAgentRoleConfig(" ".repeat(65 * 1024)).ok, false);
  assert.equal(validateAgentRoleConfig({ ...valid, roles: Array.from({ length: 21 }, (_, i) => ({ ...valid.roles[0], id: `role-${i}` })) }).ok, false);
});
