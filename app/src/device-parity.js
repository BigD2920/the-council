// Cross-device consistentie (top 5, stap 4).
// Puur (geen IO). Feature-matrix per platform.

export const PLATFORMS = ["windows", "mac", "linux", "web", "mobile"];

export const FEATURE_STATES = {
  IMPLEMENTED: "implemented",
  PARTIAL: "partial",
  MISSING: "missing",
  N_A: "n/a",
};

export function normalizePlatform(p) {
  const t = String(p || "").trim().toLowerCase();
  if (PLATFORMS.includes(t)) return t;
  return null;
}

export function buildMatrix({ features = [], platforms = PLATFORMS } = {}) {
  const list = Array.isArray(features) ? features : [];
  const plats = Array.isArray(platforms) ? platforms : PLATFORMS;
  const rows = [];
  for (const f of list) {
    const name = String(f?.name || f?.id || "").trim();
    if (!name) continue;
    const states = {};
    for (const p of plats) {
      const v = f?.platforms?.[p] ?? f?.[p];
      states[p] = normalizeState(v);
    }
    rows.push({ name, states });
  }
  return { platforms: plats, features: rows };
}

export function normalizeState(v) {
  if (v === true) return FEATURE_STATES.IMPLEMENTED;
  if (v === false) return FEATURE_STATES.MISSING;
  const t = String(v || "").trim().toLowerCase();
  if (Object.values(FEATURE_STATES).includes(t)) return t;
  if (t === "yes" || t === "done" || t === "ok") return FEATURE_STATES.IMPLEMENTED;
  if (t === "no" || t === "none") return FEATURE_STATES.MISSING;
  if (t === "half" || t === "wip") return FEATURE_STATES.PARTIAL;
  return FEATURE_STATES.MISSING;
}

export function parityGaps(matrix) {
  if (!matrix || !Array.isArray(matrix.features)) return [];
  const gaps = [];
  for (const f of matrix.features) {
    const states = Object.values(f.states || {});
    const implemented = states.filter((s) => s === FEATURE_STATES.IMPLEMENTED).length;
    const total = states.filter((s) => s !== FEATURE_STATES.N_A).length;
    if (total > 0 && implemented < total) {
      const missingOn = Object.entries(f.states)
        .filter(([, s]) => s !== FEATURE_STATES.IMPLEMENTED && s !== FEATURE_STATES.N_A)
        .map(([p]) => p);
      gaps.push({ feature: f.name, missingOn, implemented, total });
    }
  }
  return gaps;
}

export function parityScore(matrix) {
  const m = matrix || { features: [] };
  const features = Array.isArray(m.features) ? m.features : [];
  if (features.length === 0) return 1;
  let impl = 0;
  let total = 0;
  for (const f of features) {
    for (const s of Object.values(f.states || {})) {
      if (s === FEATURE_STATES.N_A) continue;
      total++;
      if (s === FEATURE_STATES.IMPLEMENTED) impl++;
    }
  }
  if (total === 0) return 1;
  return impl / total;
}
