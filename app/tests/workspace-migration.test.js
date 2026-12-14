import test from "node:test";
import assert from "node:assert/strict";
import {
  CANDIDATE_CATALOG_VERSION,
  DEFAULT_CANDIDATES,
  createDefaultCandidates,
  migrateDefaultCandidates,
  migrateWorkspaceState,
} from "../src/workspace-migration.js";

test("restores missing default candidates without duplicating or removing custom ones", () => {
  const workspace = {
    candidates: [
      { id: "c0", name: "Mistral", provider: "Mistral AI", bloc: "Europa", origin: "Frankrijk", notes: "aangepast" },
      { id: "custom-1", name: "EigenModel", provider: "Lokaal", bloc: "Europa", origin: "België", notes: "eigen" },
    ],
    activity: [],
  };
  const result = migrateDefaultCandidates(workspace);
  assert.equal(result.changed, true);
  assert.equal(result.added, DEFAULT_CANDIDATES.length - 1);
  assert.equal(workspace.candidateCatalogVersion, CANDIDATE_CATALOG_VERSION);
  assert.ok(workspace.candidates.some(c => c.name === "DeepSeek" && c.provider === "DeepSeek"));
  assert.equal(workspace.candidates.filter(c => c.name === "Mistral").length, 1);
  assert.equal(workspace.candidates.find(c => c.name === "Mistral").notes, "aangepast");
  assert.ok(workspace.candidates.some(c => c.id === "custom-1"));
  assert.equal(workspace.activity.length, 1);
  assert.match(workspace.activity[0].text, /standaard-AI-kandidaten/);
});

test("reports changed=true when stamping catalog version on an already-complete workspace so it persists", () => {
  const workspace = { candidates: createDefaultCandidates(), activity: [] };
  const first = migrateDefaultCandidates(workspace);
  assert.equal(first.added, 0);
  assert.equal(first.changed, true);
  assert.equal(workspace.candidateCatalogVersion, CANDIDATE_CATALOG_VERSION);
  assert.equal(workspace.activity.length, 0);

  // User intentionally deletes DeepSeek after version 1 is persisted: must NOT be re-added.
  workspace.candidates = workspace.candidates.filter(c => c.name !== "DeepSeek");
  const second = migrateDefaultCandidates(workspace);
  assert.equal(second.changed, false);
  assert.equal(second.added, 0);
  assert.ok(!workspace.candidates.some(c => c.name === "DeepSeek"));
});

test("migrateWorkspaceState scopes legacy chat messages after SQLite restore and runs catalog migration", () => {
  const workspace = {
    activeProjectId: "proj-1",
    chat: [
      { role: "user", text: "oud bericht zonder project" },
      { role: "assistant", text: "ander project", projectId: "proj-2" },
    ],
    candidates: [],
    activity: [],
  };
  const result = migrateWorkspaceState(workspace);
  assert.equal(result.changed, true);
  assert.equal(result.legacyScoped, 1);
  assert.equal(result.candidatesAdded, DEFAULT_CANDIDATES.length);
  assert.equal(workspace.chat[0].projectId, "proj-1");
  assert.equal(workspace.chat[1].projectId, "proj-2");

  // Running again is a no-op
  const repeat = migrateWorkspaceState(workspace);
  assert.equal(repeat.changed, false);
  assert.equal(repeat.legacyScoped, 0);
  assert.equal(repeat.candidatesAdded, 0);
});
