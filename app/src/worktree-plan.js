// Worktree-planning per taak (roadmap stap 9).
// Puur (geen IO, geen git): plant een worktree-pad, branch en cleanup.
// Rust/Git-kant (echte worktree aanmaken) = eigenaar.

const SAFE_ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;

export function sanitizeTaskId(taskId) {
  const s = String(taskId || "").trim();
  if (!SAFE_ID.test(s)) return null;
  return s;
}

export function worktreeBranch(taskId) {
  const id = sanitizeTaskId(taskId);
  if (!id) return null;
  return `ai/task/${id}`;
}

export function worktreePath(rootDir, taskId) {
  const id = sanitizeTaskId(taskId);
  if (!id) return null;
  const root = String(rootDir || "").replace(/[\\/]+$/, "");
  return `${root}/worktrees/${id}`;
}

export function planWorktree({ taskId, baseBranch = "main", rootDir = ".the-council" } = {}) {
  const id = sanitizeTaskId(taskId);
  if (!id) return { ok: false, error: "Ongeldige taskId." };
  const branch = worktreeBranch(id);
  const path = worktreePath(rootDir, id);
  return {
    ok: true,
    taskId: id,
    baseBranch: String(baseBranch || "main"),
    branch,
    path,
    createCommand: `git worktree add "${path}" -b ${branch} ${baseBranch}`,
    cleanupCommand: `git worktree remove "${path}" && git branch -D ${branch}`,
  };
}

export function cleanupPlan(path) {
  if (!path) return { ok: false, error: "Geen pad." };
  return { ok: true, path, command: `git worktree remove "${path}"` };
}

export function validateWorktreePlan(plan) {
  const errors = [];
  if (!plan || typeof plan !== "object") errors.push("plan ontbreekt");
  if (plan) {
    if (!plan.taskId) errors.push("taskId ontbreekt");
    if (!plan.branch) errors.push("branch ontbreekt");
    if (!plan.path) errors.push("path ontbreekt");
    if (plan.path && plan.path.includes("..")) errors.push("path bevat traversal");
  }
  return { ok: errors.length === 0, errors };
}