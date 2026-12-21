// Quota- en rate-limit bewaking per provider (top 5, stap 1).
// Puur (geen IO). Houdt per provider bij hoeveel aanvragen er gedaan zijn,
// wanneer de limiet reset, en of we bijna op of op zijn.

export const DEFAULT_NEAR_LIMIT = 0.8; // 80%
export const DEFAULT_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 uur

export function createQuota({ provider = "unknown", limit = 100, windowMs = DEFAULT_WINDOW_MS, nearLimit = DEFAULT_NEAR_LIMIT, now = Date.now() } = {}) {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 100;
  const safeWindow = Number.isFinite(windowMs) && windowMs > 0 ? windowMs : DEFAULT_WINDOW_MS;
  const safeNear = Number.isFinite(nearLimit) && nearLimit > 0 && nearLimit <= 1 ? nearLimit : DEFAULT_NEAR_LIMIT;
  return {
    provider: String(provider || "unknown"),
    limit: safeLimit,
    windowMs: safeWindow,
    nearLimit: safeNear,
    used: 0,
    windowStart: now,
    lastUsedAt: null,
  };
}

export function resetIfExpired(quota, now = Date.now()) {
  if (!quota || typeof quota !== "object") return quota;
  if (now - quota.windowStart >= quota.windowMs) {
    return { ...quota, used: 0, windowStart: now, lastUsedAt: null };
  }
  return { ...quota };
}

export function recordUsage(quota, amount = 1, now = Date.now()) {
  const q = resetIfExpired(quota, now);
  const amt = Number.isFinite(amount) && amount > 0 ? Math.floor(amount) : 1;
  return { ...q, used: Math.min(q.limit, q.used + amt), lastUsedAt: now };
}

export function getUsed(quota) {
  return quota && typeof quota.used === "number" ? quota.used : 0;
}

export function getRemaining(quota, now = Date.now()) {
  const q = resetIfExpired(quota, now);
  return Math.max(0, q.limit - q.used);
}

export function getPercentage(quota, now = Date.now()) {
  const q = resetIfExpired(quota, now);
  if (q.limit <= 0) return 1;
  return Math.min(1, q.used / q.limit);
}

export function isNearLimit(quota, now = Date.now()) {
  return getPercentage(quota, now) >= (quota?.nearLimit ?? DEFAULT_NEAR_LIMIT);
}

export function isExhausted(quota, now = Date.now()) {
  const q = resetIfExpired(quota, now);
  return q.used >= q.limit;
}

export function resetTime(quota, now = Date.now()) {
  const q = resetIfExpired(quota, now);
  return q.windowStart + q.windowMs;
}

export function msUntilReset(quota, now = Date.now()) {
  return Math.max(0, resetTime(quota, now) - now);
}

export function quotaSummary(quota, now = Date.now()) {
  const q = resetIfExpired(quota, now);
  return {
    provider: q.provider,
    used: q.used,
    limit: q.limit,
    remaining: Math.max(0, q.limit - q.used),
    percentage: getPercentage(q, now),
    nearLimit: isNearLimit(q, now),
    exhausted: isExhausted(q, now),
    resetAt: resetTime(q, now),
    msUntilReset: msUntilReset(q, now),
  };
}
