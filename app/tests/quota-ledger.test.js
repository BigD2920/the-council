import test from "node:test";
import assert from "node:assert/strict";
import {
  PRIMARY_LADDER,
  OVERFLOW_PROVIDERS,
  PROVIDER_LADDER,
  DEFAULT_DAILY_LIMITS,
  RATE_LIMIT_COOLDOWN_MS,
  FAILURE_COOLDOWN_MS,
  FAILURE_THRESHOLD,
  dayKey,
  nextResetAt,
  createQuotaLedger,
  rollLedger,
  limitFor,
  parseRetryAfter,
  parseDurationMs,
  parseRateLimitHeaders,
  recordQuota,
  activeServerWindow,
  quotaSnapshot,
  formatProviderQuota,
  orderProviders,
  pickProvider,
} from "../src/quota-ledger.js";

const NOW = new Date(2026, 11, 21, 10, 30, 0, 0).getTime();
const NEXT_DAY = new Date(2026, 11, 22, 9, 0, 0, 0).getTime();

test("ladder: lokaal eerst, OpenRouter alleen als overloop", () => {
  assert.deepEqual([...PRIMARY_LADDER], ["ollama", "groq", "mistral", "cerebras", "gemini"]);
  assert.deepEqual([...OVERFLOW_PROVIDERS], ["openrouter"]);
  assert.equal(PROVIDER_LADDER[0], "ollama");
  assert.equal(PROVIDER_LADDER.at(-1), "openrouter");
  assert.equal(DEFAULT_DAILY_LIMITS.ollama, Infinity);
  for (const id of ["groq", "mistral", "cerebras", "openrouter", "gemini"]) {
    assert.ok(Number.isFinite(DEFAULT_DAILY_LIMITS[id]) && DEFAULT_DAILY_LIMITS[id] > 0, id);
  }
});

test("dagsleutel en resetmoment gebruiken lokale tijd", () => {
  assert.equal(dayKey(NOW), "2026-12-21");
  assert.equal(nextResetAt(NOW), new Date(2026, 11, 22, 0, 0, 0, 0).getTime());
  const middernacht = new Date(2026, 11, 22, 0, 0, 0, 0).getTime();
  assert.equal(nextResetAt(middernacht), new Date(2026, 11, 23, 0, 0, 0, 0).getTime());
  assert.equal(nextResetAt(NOW, 9), new Date(2026, 11, 22, 9, 0, 0, 0).getTime());
});

test("nieuwe dag zet de dagteller op nul maar laat circuits staan", () => {
  const ledger = { version: 1, day: dayKey(NOW), usage: { groq: 5 }, circuits: { groq: { failures: 1, openUntil: NOW + 999, reason: "fouten" } }, windows: {} };
  const rolled = rollLedger(ledger, NEXT_DAY);
  assert.equal(rolled.day, dayKey(NEXT_DAY));
  assert.deepEqual(rolled.usage, {});
  assert.deepEqual(rolled.circuits.groq, { failures: 1, openUntil: NOW + 999, reason: "fouten" });
  const same = rollLedger(ledger, NOW + 1000);
  assert.equal(same.usage.groq, 5);
});

test("Retry-After ondersteunt seconden en HTTP-datum", () => {
  assert.equal(parseRetryAfter("30", NOW), 30_000);
  assert.equal(parseRetryAfter("0", NOW), 0);
  assert.equal(parseRetryAfter(new Date(NOW + 60_000).toUTCString(), NOW), 60_000);
  const verleden = new Date(NOW - 60_000).toUTCString();
  assert.equal(parseRetryAfter(verleden, NOW), 0);
  assert.equal(parseRetryAfter("onzin", NOW), null);
  assert.equal(parseRetryAfter("", NOW), null);
});

test("duration-strings voor x-ratelimit-reset worden geparseerd", () => {
  assert.equal(parseDurationMs("1m30s"), 90_000);
  assert.equal(parseDurationMs("250ms"), 250);
  assert.equal(parseDurationMs("2h"), 7_200_000);
  assert.equal(parseDurationMs("1d"), 86_400_000);
  assert.equal(parseDurationMs("abc"), null);
  assert.equal(parseDurationMs("1m junk"), null);
});

test("rate-limit-headers zijn hoofdletterongevoelig en werken ook met Headers", () => {
  const parsed = parseRateLimitHeaders(
    {
      "Retry-After": "30",
      "X-RateLimit-Remaining-Requests": "4",
      "x-ratelimit-limit-requests": "100",
      "X-RateLimit-Reset-Requests": "1m30s",
    },
    NOW
  );
  assert.deepEqual(parsed, { retryAfterMs: 30_000, remaining: 4, limit: 100, resetAtMs: NOW + 90_000 });
  const viaHeaders = parseRateLimitHeaders(
    new Headers({ "Retry-After": "12", "X-RateLimit-Remaining": "3", "X-RateLimit-Limit": "60", "X-RateLimit-Reset": "10" }),
    NOW
  );
  assert.equal(viaHeaders.retryAfterMs, 12_000);
  assert.equal(viaHeaders.remaining, 3);
  assert.equal(viaHeaders.limit, 60);
  assert.equal(viaHeaders.resetAtMs, NOW + 10_000);
  const leeg = parseRateLimitHeaders({}, NOW);
  assert.deepEqual(leeg, { retryAfterMs: null, remaining: null, limit: null, resetAtMs: null });
});

test("elke aanroep telt mee in de dagteller en een geslaagde aanroep sluit het circuit", () => {
  let ledger = createQuotaLedger(NOW);
  ledger = recordQuota(ledger, "groq", NOW);
  ledger = recordQuota(ledger, "groq", NOW + 1000);
  assert.equal(quotaSnapshot(ledger, "groq", NOW + 1000).used, 2);
  assert.equal(quotaSnapshot(ledger, "groq", NOW + 1000).remaining, 98);
  ledger = recordQuota(ledger, "groq", NOW + 2000, { ok: false, status: 500, error: "timeout" });
  assert.equal(quotaSnapshot(ledger, "groq", NOW + 2000).circuitOpen, false);
  ledger = recordQuota(ledger, "groq", NOW + 3000, { ok: true, status: 200 });
  assert.equal(ledger.circuits.groq, undefined);
  assert.equal(quotaSnapshot(ledger, "groq", NOW + 3000).used, 4);
  assert.equal(quotaSnapshot(ledger, "", NOW).used, 0);
});

test("429 opent direct het circuit met Retry-After of 15 minuten rust", () => {
  let ledger = recordQuota(createQuotaLedger(NOW), "groq", NOW, { ok: false, status: 429, error: "rate limit" });
  let snap = quotaSnapshot(ledger, "groq", NOW + 1000);
  assert.equal(snap.circuitOpen, true);
  assert.equal(snap.blocked, true);
  assert.equal(snap.openUntil, NOW + RATE_LIMIT_COOLDOWN_MS);
  assert.equal(ledger.circuits.groq.reason, "rate-limit");
  assert.equal(quotaSnapshot(ledger, "groq", NOW + RATE_LIMIT_COOLDOWN_MS + 1).circuitOpen, false);

  ledger = recordQuota(createQuotaLedger(NOW), "mistral", NOW, {
    ok: false,
    status: 429,
    headers: { "Retry-After": "30" },
  });
  assert.equal(ledger.circuits.mistral.openUntil, NOW + 30_000);
  assert.equal(quotaSnapshot(ledger, "mistral", NOW + 30_000).circuitOpen, false);
  assert.equal(quotaSnapshot(ledger, "mistral", NOW + 29_999).circuitOpen, true);
});

test("drie fouten na elkaar openen het circuit; succes zet de teller terug", () => {
  let ledger = createQuotaLedger(NOW);
  ledger = recordQuota(ledger, "gemini", NOW, { ok: false, status: 503, error: "netwerk" });
  ledger = recordQuota(ledger, "gemini", NOW + 1000, { ok: true, status: 200 });
  assert.equal(ledger.circuits.gemini, undefined);
  for (let i = 0; i < FAILURE_THRESHOLD - 1; i++) {
    ledger = recordQuota(ledger, "gemini", NOW + 2000 + i, { ok: false, status: 500 });
    assert.equal(quotaSnapshot(ledger, "gemini", NOW + 2000 + i).circuitOpen, false);
  }
  ledger = recordQuota(ledger, "gemini", NOW + 5000, { ok: false, status: 500 });
  assert.equal(quotaSnapshot(ledger, "gemini", NOW + 5000).circuitOpen, true);
  assert.equal(quotaSnapshot(ledger, "gemini", NOW + 5000 + FAILURE_COOLDOWN_MS + 1).circuitOpen, false);
  assert.equal(ledger.circuits.gemini.failures, FAILURE_THRESHOLD);
});

test("dagteller stopt de aanbieder bij de limiet en reset de volgende dag", () => {
  const limits = { groq: 2 };
  let ledger = createQuotaLedger(NOW);
  ledger = recordQuota(ledger, "groq", NOW);
  ledger = recordQuota(ledger, "groq", NOW + 1000);
  const snap = quotaSnapshot(ledger, "groq", NOW + 1000, { limits });
  assert.equal(snap.used, 2);
  assert.equal(snap.remaining, 0);
  assert.equal(snap.exhausted, true);
  assert.equal(snap.blocked, true);
  assert.equal(limitFor("groq", limits), 2);
  assert.equal(limitFor("onbekend", limits), Infinity);
  assert.deepEqual(orderProviders({ ledger, now: NOW + 1000, available: ["groq", "mistral"], limits }), ["mistral"]);
  assert.equal(quotaSnapshot(ledger, "groq", NEXT_DAY, { limits }).used, 0);
  assert.equal(quotaSnapshot(ledger, "groq", NEXT_DAY, { limits }).blocked, false);
});

test("rate-limit-venster met remaining 0 blokkeert tot het resetmoment", () => {
  const ledger = {
    version: 1,
    day: dayKey(NOW),
    usage: {},
    circuits: {},
    windows: { groq: { remaining: 0, limit: 100, resetAtMs: NOW + 60_000, updatedAt: NOW } },
  };
  const tijdens = quotaSnapshot(ledger, "groq", NOW + 30_000);
  assert.equal(tijdens.windowRemaining, 0);
  assert.equal(tijdens.blocked, true);
  assert.equal(activeServerWindow(ledger, "groq", NOW + 30_000).remaining, 0);
  const erna = quotaSnapshot(ledger, "groq", NOW + 60_000);
  assert.equal(erna.windowRemaining, null);
  assert.equal(erna.blocked, false);
  assert.equal(activeServerWindow(ledger, "groq", NOW + 60_000), null);
});

test("headers met remaining 0 worden bewaard en blokkeren de aanbieder", () => {
  const ledger = recordQuota(createQuotaLedger(NOW), "openrouter", NOW, {
    ok: true,
    status: 200,
    headers: { "x-ratelimit-remaining": "0", "x-ratelimit-limit": "50", "x-ratelimit-reset": "45" },
  });
  assert.equal(ledger.windows.openrouter.remaining, 0);
  assert.equal(ledger.windows.openrouter.limit, 50);
  const snap = quotaSnapshot(ledger, "openrouter", NOW + 10_000);
  assert.equal(snap.windowRemaining, 0);
  assert.equal(snap.blocked, true);
});

test("orderProviders volgt de ladder, slaat onbeschikbare en geblokkeerde aanbieders over en houdt OpenRouter achteraan", () => {
  const ledger = createQuotaLedger(NOW);
  assert.deepEqual(orderProviders({ ledger, now: NOW }), ["ollama", "groq", "mistral", "cerebras", "gemini", "openrouter"]);
  assert.deepEqual(orderProviders({ ledger, now: NOW, available: new Set(["groq", "openrouter"]) }), ["groq", "openrouter"]);
  assert.deepEqual(orderProviders({ ledger, now: NOW, available: { ollama: false, groq: true, mistral: true, openrouter: true } }), ["groq", "mistral", "openrouter"]);
  const metRust = recordQuota(ledger, "groq", NOW, { ok: false, status: 429 });
  assert.deepEqual(orderProviders({ ledger: metRust, now: NOW + 1000, available: ["groq", "mistral"] }), ["mistral"]);
  assert.equal(pickProvider({ ledger: metRust, now: NOW + 1000, available: ["groq", "mistral"] }), "mistral");
  assert.equal(pickProvider({ ledger: metRust, now: NOW + 1000, available: ["groq"] }), null);
});

test("UI-regel toont gebruik, limiet, reset en ruststatus", () => {
  let ledger = createQuotaLedger(NOW);
  for (let i = 0; i < 12; i++) ledger = recordQuota(ledger, "groq", NOW + i);
  assert.equal(formatProviderQuota("groq", ledger, NOW + 12), "Groq: 12/100 over vandaag · reset 00:00");
  assert.match(formatProviderQuota("ollama", ledger, NOW), /Ollama: lokaal en onbeperkt · geen daglimiet/);
  const metRust = recordQuota(ledger, "groq", NOW + 20, { ok: false, status: 429, headers: { "Retry-After": "600" } });
  assert.equal(
    formatProviderQuota("groq", metRust, NOW + 30),
    "Groq: 13/100 over vandaag · reset 00:00 · rust tot 10:40"
  );
  assert.equal(formatProviderQuota("onbekend", ledger, NOW), "onbekend: lokaal en onbeperkt · geen daglimiet");
});

test("alleen een aanroep die na de limiet startte, sluit het rate-limit-circuit", () => {
  const t0 = new Date(2026, 11, 25, 12, 0, 0).getTime();
  const open = recordQuota(createQuotaLedger(t0), "groq", t0 + 100, { ok: false, status: 429, startedAt: t0 });
  const laat = recordQuota(open, "groq", t0 + 500, { ok: true, status: 200, startedAt: t0 + 50 });
  assert.ok(laat.circuits.groq.openUntil > t0 + 500, "eerder gestarte aanroep laat de limiet staan");
  const nieuw = recordQuota(open, "groq", t0 + 900, { ok: true, status: 200, startedAt: t0 + 800 });
  assert.equal(nieuw.circuits.groq, undefined, "later gestarte aanroep sluit het circuit");
  const zonder = recordQuota(open, "groq", t0 + 900, { ok: true, status: 200 });
  assert.equal(zonder.circuits.groq, undefined, "zonder startedAt blijft het oude gedrag");
});
