// Sandbox-boundary (roadmap stap 9).
// Puur (geen IO): bepaalt of een sandbox gedeeld is, geeft waarschuwingen,
// en verbiedt het delen van credentials tussen sandboxes.

export const SHARED_SANDBOX_WARNING =
  "Gedeelde sandbox is niet geïsoleerd: wijzigingen en bestanden zijn zichtbaar voor andere taken. Gebruik een aparte worktree voor isolatie.";

export function isSharedSandbox({ shared = false, worktreePath = null, taskId = null } = {}) {
  if (shared === true) return true;
  if (worktreePath && taskId && String(worktreePath).includes(String(taskId))) return false;
  if (worktreePath) return false;
  return true; // geen worktree = gedeelde sandbox
}

export function boundaryWarning(shared) {
  if (!shared) return null;
  return SHARED_SANDBOX_WARNING;
}

export function canShareCredentials() {
  // Credentials mogen nooit gedeeld worden tussen sandboxes.
  return false;
}

export function checkBoundary({ shared = false, credentialsShared = false, worktreePath = null, taskId = null } = {}) {
  const sharedSb = isSharedSandbox({ shared, worktreePath, taskId });
  const warnings = [];
  if (sharedSb) warnings.push(SHARED_SANDBOX_WARNING);
  if (credentialsShared) {
    return { ok: false, shared: sharedSb, warnings: [...warnings, "Credentials delen tussen sandboxes is niet toegestaan."], credentialsAllowed: false };
  }
  return { ok: true, shared: sharedSb, warnings, credentialsAllowed: false };
}

export function sandboxSummary({ shared, worktreePath, taskId }) {
  const sb = isSharedSandbox({ shared, worktreePath, taskId });
  return {
    isolated: !sb,
    shared: sb,
    warning: boundaryWarning(sb),
    credentialsSharedAllowed: false,
  };
}