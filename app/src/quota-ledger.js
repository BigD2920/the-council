// Gratis-first motor (werkorder 1): lokaal quota-register, rate-limit-headers, circuit breaker
// en de failover-ladder. Puur JavaScript zonder DOM, timers of netwerk, zodat het met node:test
// getest kan worden. Budget blijft €0: alleen gratis quota en lokale modellen (Ollama).
//
// De teller is een veiligheidsgrens en geen providerbelofte: pas DEFAULT_DAILY_LIMITS aan als een
// gratis provider zijn limieten wijzigt. De UI toont het aantal gebruikte en resterende aanroepen.

export const RATE_LIMIT_COOLDOWN_MS = 15 * 60 * 1000; // zelfde rust als de raad nu al gebruikt bij 429
export const FAILURE_COOLDOWN_MS = 15 * 60 * 1000;
export const FAILURE_THRESHOLD = 3;

// Gratis-first ladder: Ollama lokaal eerst, daarna de gratis cloudaanbieders.
// OpenRouter (:free) is alleen overloop en wordt daarom pas na de primaire aanbieders geprobeerd.
export const PRIMARY_LADDER = Object.freeze(["ollama", "groq", "mistral", "cerebras", "gemini"]);
export const OVERFLOW_PROVIDERS = Object.freeze(["openrouter"]);
export const PROVIDER_LADDER = Object.freeze([...PRIMARY_LADDER, ...OVERFLOW_PROVIDERS]);

export const PROVIDER_LABELS = Object.freeze({
  ollama: "Ollama",
  groq: "Groq",
  mistral: "Mistral",
  cerebras: "Cerebras",
  openrouter: "OpenRouter",
  gemini: "Gemini",
});

// Conservatieve dagdrempels voor de lokale teller (aanpasbaar via options.limits).
export const DEFAULT_DAILY_LIMITS = Object.freeze({
  ollama: Infinity, // draait lokaal op eigen pc
  groq: 100,
  mistral: 50,
  cerebras: 100,
  openrouter: 50,
  gemini: 200,
});

const pad2 = n => String(n).padStart(2, "0");
const toNumber = value => {
  if (value == null || value === "") return null;
  const n = Number(String(value).trim());
  return Number.isFinite(n) ? n : null;
};

/** Lokale kalenderdag (niet UTC), zodat de dagteller om middernacht lokale tijd reset. */
export function dayKey(now = Date.now()) {
  const d = new Date(now);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** Eerstvolgende resetmoment (lokale tijd, standaard middernacht). */
export function nextResetAt(now = Date.now(), resetHour = 0) {
  const d = new Date(now);
  const reset = new Date(d.getFullYear(), d.getMonth(), d.getDate(), resetHour, 0, 0, 0);
  if (reset.getTime() <= now) reset.setDate(reset.getDate() + 1);
  return reset.getTime();
}

export function createQuotaLedger(now = Date.now()) {
  return { version: 1, day: dayKey(now), usage: {}, circuits: {}, windows: {} };
}

/** Werkt een ledger bij naar vandaag: een nieuwe dag zet de dagteller op nul, circuits blijven bestaan. */
export function rollLedger(ledger, now = Date.now()) {
  const base = ledger && typeof ledger === "object" ? ledger : {};
  const today = dayKey(now);
  const sameDay = base.day === today;
  const reg = {
    version: 1,
    day: today,
    usage: sameDay && base.usage && typeof base.usage === "object" ? { ...base.usage } : {},
    circuits: base.circuits && typeof base.circuits === "object" ? { ...base.circuits } : {},
    windows: base.windows && typeof base.windows === "object" ? { ...base.windows } : {},
  };
  return reg;
}

export function limitFor(provider, limits = DEFAULT_DAILY_LIMITS) {
  const value = limits?.[provider];
  if (value === undefined || value === null) return DEFAULT_DAILY_LIMITS[provider] ?? Infinity;
  return value === Infinity ? Infinity : Math.max(0, Number(value) || 0);
}

/** Parseert Retry-After: seconden of een HTTP-datum. Geeft milliseconden wachten of null. */
export function parseRetryAfter(value, now = Date.now()) {
  if (value == null || value === "") return null;
  const raw = String(value).trim();
  if (/^\d+(\.\d+)?$/.test(raw)) return Math.max(0, Math.round(Number(raw) * 1000));
  const at = Date.parse(raw);
  return Number.isFinite(at) ? Math.max(0, at - now) : null;
}

/** Parseert duration-strings zoals "1m30s", "250ms" of "2h" naar milliseconden. */
export function parseDurationMs(value) {
  if (value == null || value === "") return null;
  const raw = String(value).trim();
  if (/^\d+(\.\d+)?$/.test(raw)) return Math.round(Number(raw) * 1000);
  const units = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  const re = /(\d+(?:\.\d+)?)(ms|s|m|h|d)/g;
  let total = 0;
  let matched = "";
  let m;
  while ((m = re.exec(raw))) {
    total += Number(m[1]) * units[m[2]];
    matched += m[0];
  }
  if (!matched || matched.length !== raw.replace(/\s+/g, "").length) return null;
  return Math.round(total);
}

function parseResetHeader(value, now) {
  if (value == null || value === "") return null;
  const raw = String(value).trim();
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const n = Number(raw);
    if (n > 1e12) return n; // epoch in ms
    if (n > 1e9) return n * 1000; // epoch in s
    return now + n * 1000; // relatieve seconden
  }
  const duration = parseDurationMs(raw);
  if (duration != null) return now + duration;
  const at = Date.parse(raw);
  return Number.isFinite(at) ? at : null;
}

function headerEntries(headers) {
  if (!headers || typeof headers !== "object") return [];
  if (typeof headers.forEach === "function" && typeof headers.get === "function") {
    const out = [];
    headers.forEach((value, key) => out.push([key, value]));
    return out;
  }
  return Object.entries(headers);
}

/** Leest rate-limit-headers (hoofdletterongevoelig): Retry-After en x-ratelimit-*. */
export function parseRateLimitHeaders(headers, now = Date.now()) {
  const lower = {};
  for (const [key, value] of headerEntries(headers)) lower[String(key).toLowerCase()] = value;
  const pick = (...names) => {
    for (const name of names) if (lower[name] != null && lower[name] !== "") return lower[name];
    return null;
  };
  const retryRaw = pick("retry-after");
  const remainingRaw = pick("x-ratelimit-remaining-requests", "x-ratelimit-remaining");
  const limitRaw = pick("x-ratelimit-limit-requests", "x-ratelimit-limit");
  const resetRaw = pick("x-ratelimit-reset-requests", "x-ratelimit-reset");
  const remaining = toNumber(remainingRaw);
  const limit = toNumber(limitRaw);
  return {
    retryAfterMs: parseRetryAfter(retryRaw, now),
    remaining: remaining == null ? null : Math.max(0, Math.floor(remaining)),
    limit: limit == null ? null : Math.max(0, Math.floor(limit)),
    resetAtMs: parseResetHeader(resetRaw, now),
  };
}

/**
 * Registreert één aanroep bij een aanbieder.
 * - 429/limiet/quota (of remaining=0 in de headers): circuit gaat direct open voor Retry-After of 15 min.
 * - 3 fouten na elkaar (netwerk/5xx/4xx): circuit open voor 15 min.
 * - een geslaagde aanroep sluit het circuit en zet de foutteller terug op nul.
 * - `outcome.startedAt` (optioneel): een aanroep die al liep vóór de limiet openging, bewijst niet
 *   dat de limiet voorbij is. Zo'n late "gelukt" laat een open rate-limit-circuit staan.
 */
export function recordQuota(ledger, provider, now = Date.now(), outcome = {}) {
  const id = String(provider || "").trim();
  if (!id) return rollLedger(ledger, now);
  const reg = rollLedger(ledger, now);
  const usage = { ...reg.usage, [id]: (Number(reg.usage[id]) || 0) + 1 };
  const circuits = { ...reg.circuits };
  const windows = { ...reg.windows };
  const headers = outcome.headers || {};
  const parsed = parseRateLimitHeaders(headers, now);
  if (parsed.remaining != null || parsed.limit != null || parsed.resetAtMs != null) {
    windows[id] = {
      remaining: parsed.remaining,
      limit: parsed.limit,
      resetAtMs: parsed.resetAtMs,
      updatedAt: now,
    };
  }
  const status = Number(outcome.status) || 0;
  const error = String(outcome.error || "");
  const ok = outcome.ok !== false;
  const isRateLimit =
    status === 429 ||
    parsed.remaining === 0 ||
    /429|rate.?limit|limiet|quota|too many/i.test(error);
  const previousFails = Number(circuits[id]?.failures) || 0;
  if (ok && !isRateLimit) {
    const open = circuits[id];
    const startedAt = Number(outcome.startedAt);
    const startedBeforeLimit = open?.reason === "rate-limit" && open.openUntil > now &&
      Number.isFinite(open.openedAt) && Number.isFinite(startedAt) && startedAt < open.openedAt;
    if (!startedBeforeLimit) delete circuits[id];
  } else if (isRateLimit) {
    const cooldown = parsed.retryAfterMs ?? RATE_LIMIT_COOLDOWN_MS;
    circuits[id] = {
      failures: previousFails + 1,
      openedAt: now,
      openUntil: now + Math.max(cooldown, 0),
      reason: "rate-limit",
    };
  } else {
    const failures = previousFails + 1;
    circuits[id] = {
      failures,
      openUntil: failures >= FAILURE_THRESHOLD ? now + FAILURE_COOLDOWN_MS : 0,
      reason: "fouten",
    };
  }
  return { version: 1, day: reg.day, usage, circuits, windows };
}

/** Actief kort-venster uit x-ratelimit-headers; verlopen vensters tellen niet meer. */
export function activeServerWindow(ledger, provider, now = Date.now()) {
  const w = ledger?.windows?.[provider];
  if (!w) return null;
  if (Number.isFinite(w.resetAtMs) && w.resetAtMs <= now) return null;
  return w;
}

/** Momentopname voor de UI en de ladder: gebruikt, limiet, resterend, reset en circuitstatus. */
export function quotaSnapshot(ledger, provider, now = Date.now(), options = {}) {
  const reg = rollLedger(ledger, now);
  const used = Number(reg.usage?.[provider]) || 0;
  const limit = limitFor(provider, options.limits);
  const remaining = limit === Infinity ? Infinity : Math.max(0, limit - used);
  const circuit = reg.circuits?.[provider];
  const openUntil = Number(circuit?.openUntil) || 0;
  const circuitOpen = openUntil > now;
  const window = activeServerWindow(reg, provider, now);
  const windowBlocked = window != null && window.remaining === 0;
  return {
    provider,
    used,
    limit,
    remaining,
    exhausted: remaining <= 0,
    resetAt: nextResetAt(now, options.resetHour ?? 0),
    circuitOpen,
    openUntil: circuitOpen ? openUntil : 0,
    windowRemaining: window?.remaining ?? null,
    blocked: remaining <= 0 || circuitOpen || windowBlocked,
  };
}

function tijdLabel(ms) {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** Korte UI-regel, bijv. "Groq: 12/100 over vandaag · reset 00:00". */
export function formatProviderQuota(provider, ledger, now = Date.now(), options = {}) {
  const snap = quotaSnapshot(ledger, provider, now, options);
  const label = PROVIDER_LABELS[provider] || provider;
  const basis =
    snap.limit === Infinity
      ? `${label}: lokaal en onbeperkt · geen daglimiet`
      : `${label}: ${snap.used}/${snap.limit} over vandaag · reset ${tijdLabel(snap.resetAt)}`;
  if (snap.circuitOpen) return `${basis} · rust tot ${tijdLabel(snap.openUntil)}`;
  if (snap.windowRemaining === 0) return `${basis} · tijdelijke limiet bereikt`;
  return basis;
}

function isAvailable(available, id) {
  if (available == null) return true;
  if (typeof available.has === "function") return available.has(id);
  if (Array.isArray(available)) return available.includes(id);
  return Boolean(available[id]);
}

/**
 * Volgorde voor de failover-ladder: beschikbare primaire aanbieders eerst, OpenRouter (:free)
 * alleen als overloop achteraan. Aanbieders die uitgeput zijn, in rust zijn of waarvan de
 * rate-limit-headers "remaining: 0" melden, worden overgeslagen.
 */
export function orderProviders({ ledger = null, now = Date.now(), available = null, limits = DEFAULT_DAILY_LIMITS, resetHour = 0 } = {}) {
  const reg = rollLedger(ledger, now);
  const usable = id =>
    isAvailable(available, id) && !quotaSnapshot(reg, id, now, { limits, resetHour }).blocked;
  return [...PRIMARY_LADDER.filter(usable), ...OVERFLOW_PROVIDERS.filter(usable)];
}

/** Eerste bruikbare aanbieder volgens de ladder, of null als alles op is. */
export function pickProvider(options = {}) {
  return orderProviders(options)[0] ?? null;
}
