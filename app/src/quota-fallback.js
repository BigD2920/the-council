// Automatische fallback naar volgende provider bij quota bijna-op of op (top 5, stap 1).
// Puur (geen IO). Kiest uit een lijst van providers de beste beschikbare,
// met prioriteit en kosten-gewicht. Voorkomt eindeloze lussen.

export const MAX_ATTEMPTS = 10;

function safeList(list) {
  return Array.isArray(list) ? list.filter(Boolean) : [];
}

function providerKey(p) {
  return String(p?.id || p?.provider || p?.name || "").trim();
}

function isAvailable(p, quotas, now) {
  if (!p) return false;
  if (p.disabled === true) return false;
  const q = quotas && quotas[providerKey(p)];
  if (!q) return true;
  return !isExhaustedImport(q, now);
}

function isExhaustedImport(q, now) {
  if (!q || typeof q !== "object") return false;
  const windowStart = q.windowStart || 0;
  const windowMs = q.windowMs || (24 * 60 * 60 * 1000);
  const used = typeof q.used === "number" ? q.used : 0;
  const limit = typeof q.limit === "number" && q.limit > 0 ? q.limit : 100;
  if (now - windowStart >= windowMs) return false;
  return used >= limit;
}

function score(p) {
  const priority = Number.isFinite(p?.priority) ? p.priority : 0;
  const cost = Number.isFinite(p?.cost) ? p.cost : 1;
  return priority * 1000 - cost;
}

export function pickFallback({ current = null, providers = [], quotas = {}, now = Date.now(), attempts = 0 } = {}) {
  const list = safeList(providers);
  if (list.length === 0) return { chosen: null, reason: "no_providers", attempts: 0 };
  if (attempts >= MAX_ATTEMPTS) return { chosen: null, reason: "max_attempts", attempts };

  const currentKey = providerKey(current);
  const candidates = list.filter((p) => providerKey(p) !== currentKey);
  const available = candidates.filter((p) => isAvailable(p, quotas, now));

  let pool = available.length > 0 ? available : candidates;
  if (pool.length === 0) pool = list;

  const sorted = [...pool].sort((a, b) => score(b) - score(a));
  const chosen = sorted[0] || null;

  if (!chosen) return { chosen: null, reason: "no_choice", attempts: attempts + 1 };

  return {
    chosen,
    reason: available.length > 0 ? "fallback_available" : "fallback_forced",
    attempts: attempts + 1,
  };
}

export function shouldFallback(quota, now = Date.now()) {
  if (!quota || typeof quota !== "object") return false;
  const windowStart = quota.windowStart || 0;
  const windowMs = quota.windowMs || (24 * 60 * 60 * 1000);
  const used = typeof quota.used === "number" ? quota.used : 0;
  const limit = typeof quota.limit === "number" && quota.limit > 0 ? quota.limit : 100;
  const nearLimit = typeof quota.nearLimit === "number" ? quota.nearLimit : 0.8;
  if (now - windowStart >= windowMs) return false;
  const pct = limit > 0 ? used / limit : 1;
  return pct >= nearLimit;
}

export function fallbackChain({ start = null, providers = [], quotas = {}, now = Date.now(), maxSteps = 5 } = {}) {
  const chain = [];
  let current = start;
  const seen = new Set();
  let steps = 0;
  while (steps < maxSteps) {
    const res = pickFallback({ current, providers, quotas, now, attempts: steps });
    if (!res.chosen) break;
    const key = providerKey(res.chosen);
    if (seen.has(key)) break;
    seen.add(key);
    chain.push(res.chosen);
    current = res.chosen;
    steps++;
    const q = quotas[key];
    if (q && !shouldFallback(q, now)) break;
  }
  return chain;
}
