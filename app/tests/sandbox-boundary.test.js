import test from "node:test";
import assert from "node:assert/strict";
import {
  isSharedSandbox, boundaryWarning, canShareCredentials, checkBoundary, sandboxSummary,
  SHARED_SANDBOX_WARNING,
} from "../src/sandbox-boundary.js";

test("isSharedSandbox zonder worktree -> shared", () => {
  assert.equal(isSharedSandbox({}), true);
});

test("isSharedSandbox met worktree -> niet shared", () => {
  assert.equal(isSharedSandbox({ worktreePath: "/r/worktrees/t1", taskId: "t1" }), false);
});

test("isSharedSandbox shared=true", () => {
  assert.equal(isSharedSandbox({ shared: true }), true);
});

test("boundaryWarning shared", () => {
  assert.equal(boundaryWarning(true), SHARED_SANDBOX_WARNING);
  assert.equal(boundaryWarning(false), null);
});

test("canShareCredentials altijd false", () => {
  assert.equal(canShareCredentials(), false);
});

test("checkBoundary credentials delen -> fail", () => {
  const r = checkBoundary({ credentialsShared: true });
  assert.equal(r.ok, false);
  assert.equal(r.credentialsAllowed, false);
});

test("checkBoundary normaal ok", () => {
  const r = checkBoundary({ worktreePath: "/r/worktrees/t1", taskId: "t1" });
  assert.equal(r.ok, true);
  assert.equal(r.shared, false);
});

test("sandboxSummary", () => {
  const s = sandboxSummary({ worktreePath: "/r/worktrees/t1", taskId: "t1" });
  assert.equal(s.isolated, true);
  assert.equal(s.credentialsSharedAllowed, false);
});