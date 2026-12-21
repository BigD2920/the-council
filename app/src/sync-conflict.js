// Resolutie van sync-conflicten (top 5, stap 4).
// Puur (geen IO). Strategieën: last-write-wins, manual, merge.

export const STRATEGY_LWW = "last-write-wins";
export const STRATEGY_MANUAL = "manual";
export const STRATEGY_MERGE = "merge";

export const RESOLUTION_AUTO = "auto";
export const RESOLUTION_MANUAL = "manual";
export const RESOLUTION_PENDING = "pending";

export function normalizeConflict(c) {
  if (!c || typeof c !== "object") return null;
  const id = String(c.id || c.conflictId || "").trim();
  if (!id) return null;
  return {
    id,
    key: c.key ? String(c.key).trim() : null,
    localValue: c.localValue ?? null,
    remoteValue: c.remoteValue ?? null,
    localUpdatedAt: Number.isFinite(c.localUpdatedAt) ? c.localUpdatedAt : 0,
    remoteUpdatedAt: Number.isFinite(c.remoteUpdatedAt) ? c.remoteUpdatedAt : 0,
    strategy: c.strategy ? String(c.strategy).trim() : STRATEGY_MANUAL,
  };
}

export function resolveConflict(conflict, { strategy = null } = {}) {
  const c = normalizeConflict(conflict);
  if (!c) return { resolution: RESOLUTION_PENDING, reason: "invalid_conflict", value: null };
  const strat = strategy || c.strategy;
  if (strat === STRATEGY_LWW) {
    if (c.localUpdatedAt >= c.remoteUpdatedAt) {
      return { resolution: RESOLUTION_AUTO, reason: "local_newer", value: c.localValue, strategy: strat };
    }
    return { resolution: RESOLUTION_AUTO, reason: "remote_newer", value: c.remoteValue, strategy: strat };
  }
  if (strat === STRATEGY_MERGE) {
    const lv = c.localValue;
    const rv = c.remoteValue;
    if (lv && typeof lv === "object" && !Array.isArray(lv) && rv && typeof rv === "object" && !Array.isArray(rv)) {
      return { resolution: RESOLUTION_AUTO, reason: "merged", value: { ...lv, ...rv }, strategy: strat };
    }
    if (c.localUpdatedAt >= c.remoteUpdatedAt) {
      return { resolution: RESOLUTION_AUTO, reason: "fallback_local", value: c.localValue, strategy: strat };
    }
    return { resolution: RESOLUTION_AUTO, reason: "fallback_remote", value: c.remoteValue, strategy: strat };
  }
  return { resolution: RESOLUTION_MANUAL, reason: "needs_user", value: null, strategy: strat };
}

export function resolveAll(conflicts = [], opts = {}) {
  const list = (Array.isArray(conflicts) ? conflicts : []).map(normalizeConflict).filter(Boolean);
  const results = list.map((c) => ({ conflict: c, ...resolveConflict(c, opts) }));
  const pending = results.filter((r) => r.resolution === RESOLUTION_MANUAL).length;
  const auto = results.filter((r) => r.resolution === RESOLUTION_AUTO).length;
  return { results, pending, auto, total: list.length };
}

export function conflictSummary(conflicts = []) {
  const r = resolveAll(conflicts);
  return {
    total: r.total,
    autoResolved: r.auto,
    needsManual: r.pending,
  };
}
