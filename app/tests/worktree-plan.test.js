import test from "node:test";
import assert from "node:assert/strict";
import {
  sanitizeTaskId, worktreeBranch, worktreePath, planWorktree, cleanupPlan, validateWorktreePlan,
} from "../src/worktree-plan.js";

test("sanitizeTaskId geldig", () => {
  assert.equal(sanitizeTaskId("task-1"), "task-1");
});

test("sanitizeTaskId ongeldig", () => {
  assert.equal(sanitizeTaskId("../evil"), null);
  assert.equal(sanitizeTaskId(""), null);
});

test("worktreeBranch", () => {
  assert.equal(worktreeBranch("t1"), "ai/task/t1");
  assert.equal(worktreeBranch("../x"), null);
});

test("worktreePath", () => {
  assert.equal(worktreePath("/root", "t1"), "/root/worktrees/t1");
});

test("planWorktree ok", () => {
  const p = planWorktree({ taskId: "t1", baseBranch: "main", rootDir: "/r" });
  assert.equal(p.ok, true);
  assert.equal(p.branch, "ai/task/t1");
  assert.match(p.createCommand, /git worktree add/);
  assert.match(p.cleanupCommand, /worktree remove/);
});

test("planWorktree ongeldig", () => {
  const p = planWorktree({ taskId: "../x" });
  assert.equal(p.ok, false);
});

test("cleanupPlan", () => {
  const c = cleanupPlan("/r/worktrees/t1");
  assert.equal(c.ok, true);
  assert.match(c.command, /worktree remove/);
});

test("validateWorktreePlan ok", () => {
  const p = planWorktree({ taskId: "t1", rootDir: "/r" });
  const v = validateWorktreePlan(p);
  assert.equal(v.ok, true);
});

test("validateWorktreePlan traversal -> fail", () => {
  const v = validateWorktreePlan({ taskId: "t1", branch: "b", path: "../x" });
  assert.equal(v.ok, false);
});