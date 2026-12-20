import test from "node:test";
import assert from "node:assert/strict";
import {
  AGENT_CATALOG,
  ALLOWED_UPDATE_COMMANDS,
  parseVersion,
  parseVersionOutput,
  compareVersions,
  updateCommandFor,
  normalizeAgent,
  listAgentUpdates,
  updatePlan,
  agentUpdatesView,
} from "../src/agent-updates.js";

test("parseVersion en compareVersions vergelijken netjes", () => {
  assert.deepEqual(parseVersion("v2.6.6"), [2, 6, 6]);
  assert.deepEqual(parseVersion("1.3"), [1, 3, 0]);
  assert.equal(parseVersion("geen versie"), null);
  assert.equal(compareVersions("2.6.4", "2.6.6"), -1);
  assert.equal(compareVersions("v2.6.6", "2.6.6"), 0);
  assert.equal(compareVersions("3.0.0", "2.9.9"), 1);
  assert.equal(compareVersions("2.x", "2.6.6"), null);
});

test("parseVersionOutput haalt de versie uit programmauitvoer", () => {
  assert.equal(parseVersionOutput("2.1.0 (Claude Code)"), "2.1.0");
  assert.equal(parseVersionOutput("gemini v1.3.0"), "1.3.0");
  assert.equal(parseVersionOutput("geen nummer"), "");
});

test("normalizeAgent en listAgentUpdates tonen alleen echte updates", () => {
  const agents = [
    { id: "claude", current: "v2.6.4", latest: "v2.6.6" },
    { id: "gemini", current: "1.3.0", latest: "1.3.0" },
    { id: "custom", name: "Eigen agent", current: "1.0.0", latest: "1.1.0" },
    { id: "unknown", current: "?", latest: "1.0.0" },
  ];
  const claude = normalizeAgent(agents[0]);
  assert.equal(claude.name, "Claude Code");
  assert.equal(claude.current, "2.6.4");
  assert.equal(claude.latest, "2.6.6");
  assert.equal(claude.status, "update");
  assert.equal(claude.canUpdate, true);

  const gemini = normalizeAgent(agents[1]);
  assert.equal(gemini.status, "current");
  assert.equal(gemini.hasUpdate, false);

  const custom = normalizeAgent(agents[2]);
  assert.equal(custom.hasUpdate, true);
  assert.equal(custom.canUpdate, false);

  const unknown = normalizeAgent(agents[3]);
  assert.equal(unknown.status, "unknown");
  assert.equal(unknown.hasUpdate, false);

  assert.deepEqual(listAgentUpdates(agents).map(agent => agent.id), ["claude", "custom"]);
});

test("updateopdrachten zijn alleen vaste allowlisted opdrachten", () => {
  assert.ok(ALLOWED_UPDATE_COMMANDS.includes(updateCommandFor("claude")));
  assert.equal(updateCommandFor("claude"), "npm install -g @anthropic-ai/claude-code@latest");
  assert.equal(updateCommandFor("gemini"), "npm install -g @google/gemini-cli@latest");
  assert.equal(updateCommandFor("onbekend"), null);
  assert.equal(updateCommandFor("gemini; rm -rf /"), null);
  assert.equal(AGENT_CATALOG.length, 2);
  assert.deepEqual(updatePlan([
    { id: "claude", current: "1.0.0", latest: "2.0.0" },
    { id: "gemini", current: "2.0.0", latest: "2.0.0" },
    { id: "custom", current: "1.0.0", latest: "1.1.0" },
  ]), ["claude"]);
});

test("agentUpdatesView toont teller, versies en knoppen en ontsnapt HTML", () => {
  const html = agentUpdatesView({
    agents: [
      { id: "claude", current: "2.6.4", latest: "2.6.6" },
      { id: "gemini", current: "1.3.0", latest: "1.3.0" },
      { id: "x\" onmouseover=\"alert(1)", name: "<img src=x onerror=alert(1)>", current: "1.0.0", latest: "1.1.0" },
    ],
  });
  assert.match(html, /2 agent-updates/);
  assert.match(html, /Claude Code/);
  assert.match(html, /v2\.6\.4 → v2\.6\.6/);
  assert.match(html, /data-agent-update="claude"/);
  assert.match(html, /data-agent-update-all/);
  assert.match(html, /Alles bijwerken/);
  assert.equal(html.includes("<img src=x"), false);
  assert.ok(html.includes("&lt;img"));
  assert.equal(html.includes("Gemini CLI"), false);
});

test("agentUpdatesView is leeg zonder updates en blokkeert knoppen tijdens werk", () => {
  assert.equal(agentUpdatesView({ agents: [{ id: "claude", current: "2.6.6", latest: "2.6.6" }] }), "");
  assert.equal(agentUpdatesView({ agents: [] }), "");

  const busy = agentUpdatesView({
    agents: [{ id: "claude", current: "2.6.4", latest: "2.6.6" }],
    busyId: "claude",
  });
  assert.match(busy, /Bezig…/);
  assert.match(busy, /disabled/);
});
