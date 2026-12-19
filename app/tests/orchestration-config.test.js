import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
  AGENT_ROLES_SCHEMA_VERSION,
  MAX_CONFIG_CHARS,
  MAX_ROLES,
  WORKFLOW_STAGES,
  validateAgentRolesConfig,
  parseAgentRolesConfig,
  loadAgentRolesConfig,
} from "../src/orchestration-config.js";

const configPath = fileURLToPath(new URL("../config/agent-roles.v1.json", import.meta.url));
const shippedJson = fs.readFileSync(configPath, "utf8");

function validConfig() {
  return JSON.parse(shippedJson);
}

test("de meegeleverde agent-roles.v1.json is geldig en diep bevroren", () => {
  const result = validateAgentRolesConfig(shippedJson);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  const { config } = result;
  assert.equal(config.schemaVersion, AGENT_ROLES_SCHEMA_VERSION);
  assert.ok(config.roles.length >= 1);
  assert.ok(config.roles.some(r => r.id === "planner"));
  assert.equal(Object.isFrozen(config), true);
  assert.equal(Object.isFrozen(config.roles), true);
  assert.equal(Object.isFrozen(config.roles[0]), true);
  assert.equal(Object.isFrozen(config.workflow.stages), true);

  // Aanroeper kan de brontekst of het gevalideerde object niet muteren.
  const source = validConfig();
  const loaded = loadAgentRolesConfig(source);
  source.roles[0].instructions = "gewijzigd";
  assert.notEqual(loaded.roles[0].instructions, "gewijzigd");
  assert.throws(() => { "use strict"; loaded.roles[0].instructions = "x"; });
  assert.throws(() => { "use strict"; loaded.workflow.stages.push("plan"); });
});

test("wijst ongeldige JSON, verkeerde vorm en ontbrekende velden af", () => {
  assert.equal(parseAgentRolesConfig("{niet json").ok, false);
  assert.equal(validateAgentRolesConfig(null).ok, false);
  assert.equal(validateAgentRolesConfig([]).ok, false);

  const missing = validConfig();
  delete missing.roles;
  const res1 = validateAgentRolesConfig(missing);
  assert.equal(res1.ok, false);
  assert.ok(res1.errors.some(e => e.includes("roles")));

  const missingLabel = validConfig();
  delete missingLabel.roles[0].label;
  assert.equal(validateAgentRolesConfig(missingLabel).ok, false);

  const emptyRoles = validConfig();
  emptyRoles.roles = [];
  assert.equal(validateAgentRolesConfig(emptyRoles).ok, false);

  const emptyInstr = validConfig();
  emptyInstr.roles[0].instructions = "   ";
  assert.equal(validateAgentRolesConfig(emptyInstr).ok, false);
});

test("wijst onbekende sleutels, verboden sleutels en verkeerde schemaVersion af", () => {
  const unknownTop = validConfig();
  unknownTop.extra = true;
  const res1 = validateAgentRolesConfig(unknownTop);
  assert.equal(res1.ok, false);
  assert.ok(res1.errors.some(e => e.includes("extra")));

  const unknownRole = validConfig();
  unknownRole.roles[0].prompt = "hack";
  const res2 = validateAgentRolesConfig(unknownRole);
  assert.equal(res2.ok, false);
  assert.ok(res2.errors.some(e => e.includes("prompt")));

  const badVersion = validConfig();
  badVersion.schemaVersion = 2;
  const res3 = validateAgentRolesConfig(badVersion);
  assert.equal(res3.ok, false);
  assert.ok(res3.errors.some(e => e.includes("schemaVersion")));

  // Verboden machtsvelden mogen nooit door de validatie komen.
  for (const key of ["tools", "credentials", "permissions", "shell", "approval", "roster", "spend", "provider", "model"]) {
    const doc = validConfig();
    doc.roles[0][key] = "alles";
    const res = validateAgentRolesConfig(doc);
    assert.equal(res.ok, false, `verboden sleutel '${key}' moet worden geweigerd`);
  }
  const wf = validConfig();
  wf.workflow.tools = ["shell"];
  assert.equal(validateAgentRolesConfig(wf).ok, false);
});

test("wijst dubbele rol-ID's, ongeldige enums en te veel rollen af", () => {
  const dup = validConfig();
  dup.roles.push({ ...dup.roles[0] });
  const res1 = validateAgentRolesConfig(dup);
  assert.equal(res1.ok, false);
  assert.ok(res1.errors.some(e => e.includes("dubbel")));

  const badId = validConfig();
  badId.roles[0].id = "Planner Met Spaties";
  assert.equal(validateAgentRolesConfig(badId).ok, false);

  const badStage = validConfig();
  badStage.workflow.stages.push("deploy-production");
  const res2 = validateAgentRolesConfig(badStage);
  assert.equal(res2.ok, false);
  assert.ok(res2.errors.some(e => e.includes("fase")));

  const dupStage = validConfig();
  dupStage.workflow.stages = ["plan", "plan"];
  assert.equal(validateAgentRolesConfig(dupStage).ok, false);

  const emptyStages = validConfig();
  emptyStages.workflow.stages = [];
  assert.equal(validateAgentRolesConfig(emptyStages).ok, false);

  const tooMany = validConfig();
  tooMany.roles = Array.from({ length: MAX_ROLES + 1 }, (_, i) => ({
    id: `rol-${i}`,
    label: `Rol ${i}`,
    instructions: "Doe iets kleins.",
  }));
  assert.equal(validateAgentRolesConfig(tooMany).ok, false);

  assert.ok(WORKFLOW_STAGES.includes("review"));
});

test("begrenst retries, timeouts, reviewrondes en documentgrootte", () => {
  const badRetries = validConfig();
  badRetries.roles[0].maxRetries = 6;
  assert.equal(validateAgentRolesConfig(badRetries).ok, false);
  badRetries.roles[0].maxRetries = -1;
  assert.equal(validateAgentRolesConfig(badRetries).ok, false);
  badRetries.roles[0].maxRetries = 1.5;
  assert.equal(validateAgentRolesConfig(badRetries).ok, false);

  const badTimeout = validConfig();
  badTimeout.roles[0].timeoutSeconds = 1;
  assert.equal(validateAgentRolesConfig(badTimeout).ok, false);
  badTimeout.roles[0].timeoutSeconds = 5000;
  assert.equal(validateAgentRolesConfig(badTimeout).ok, false);

  const badRounds = validConfig();
  badRounds.workflow.maxReviewRounds = 10;
  assert.equal(validateAgentRolesConfig(badRounds).ok, false);

  const big = validConfig();
  big.roles[0].instructions = "x".repeat(MAX_CONFIG_CHARS + 1);
  const res = validateAgentRolesConfig(big);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some(e => e.includes("te groot")));

  assert.equal(validateAgentRolesConfig("x".repeat(MAX_CONFIG_CHARS + 1)).ok, false);
});

test("weigert objecten met een aangepast prototype en geërfde verplichte velden", () => {
  const base = validConfig();
  const inherited = Object.create({ schemaVersion: base.schemaVersion, roles: base.roles, workflow: base.workflow });
  const res = validateAgentRolesConfig(inherited);
  assert.equal(res.ok, false);
  assert.ok(res.errors.some(e => e.includes("Verplichte topsleutel ontbreekt")));

  const customProto = Object.create({ extra: true });
  Object.assign(customProto, base);
  assert.equal(validateAgentRolesConfig(customProto).ok, false);

  const roleInherited = validConfig();
  roleInherited.roles[0] = Object.create({ label: "Geerfd" });
  Object.assign(roleInherited.roles[0], { id: "planner", instructions: "Doe iets nuttigs." });
  assert.equal(validateAgentRolesConfig(roleInherited).ok, false);

  const wfInherited = validConfig();
  wfInherited.workflow = Object.create({ stages: ["plan"], maxReviewRounds: 1 });
  assert.equal(validateAgentRolesConfig(wfInherited).ok, false);
});

test("loadAgentRolesConfig gooit een duidelijke fout bij ongeldige configuratie", () => {
  assert.throws(() => loadAgentRolesConfig("{kapot"), /Ongeldige rolconfiguratie/);
  assert.equal(loadAgentRolesConfig(validConfig()).schemaVersion, AGENT_ROLES_SCHEMA_VERSION);
});
