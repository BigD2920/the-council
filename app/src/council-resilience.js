// Betrouwbare 20-zetel motor voor gratis limieten (issue #333, deel 1).
// Puur JavaScript zonder DOM of netwerk: getrapte ronde (5 → 20), rate-limiter per aanbieder
// (RPM/RPD/gelijktijdigheid), failover-keten op rol + ladder, per-fase timeouts en quota-meters
// gekoppeld aan quota-ledger.js. Budget blijft €0.
import {
  createQuotaLedger,
  recordQuota,
  quotaSnapshot,
  formatProviderQuota,
  PROVIDER_LADDER,
  DEFAULT_DAILY_LIMITS,
} from "./quota-ledger.js";

const MINUTE_MS = 60_000;
const RATE_LIMIT_RE = /429|rate.?limit|limiet|quota|too many/i;
const MAX_FAILOVERS_PER_SEAT = 2;

export const DEFAULT_PROVIDER_LIMITS = Object.freeze({
  ollama: Object.freeze({ rpm: Infinity, rpd: DEFAULT_DAILY_LIMITS.ollama ?? Infinity, maxConcurrent: 2 }),
  groq: Object.freeze({ rpm: 15, rpd: DEFAULT_DAILY_LIMITS.groq ?? 100, maxConcurrent: 2 }),
  mistral: Object.freeze({ rpm: 10, rpd: DEFAULT_DAILY_LIMITS.mistral ?? 50, maxConcurrent: 2 }),
  cerebras: Object.freeze({ rpm: 15, rpd: DEFAULT_DAILY_LIMITS.cerebras ?? 100, maxConcurrent: 2 }),
  gemini: Object.freeze({ rpm: 15, rpd: DEFAULT_DAILY_LIMITS.gemini ?? 200, maxConcurrent: 3 }),
  openrouter: Object.freeze({ rpm: 10, rpd: DEFAULT_DAILY_LIMITS.openrouter ?? 50, maxConcurrent: 2 }),
});

export const DEFAULT_PHASE_TIMEOUTS_MS = Object.freeze({
  answerMs: 25_000,
  critiqueMs: 20_000,
  synthesisMs: 25_000,
});

function toDailyLimitsMap(limits) {
  const out = { ...DEFAULT_DAILY_LIMITS };
  if (!limits || typeof limits !== "object") return out;
  for (const [provider, cfg] of Object.entries(limits)) {
    if (cfg && typeof cfg === "object" && cfg.rpd !== undefined) {
      out[provider] = cfg.rpd;
    } else if (typeof cfg === "number") {
      out[provider] = cfg;
    }
  }
  return out;
}

function getProviderConfig(limits, provider) {
  const base = DEFAULT_PROVIDER_LIMITS[provider] || {
    rpm: 10,
    rpd: DEFAULT_DAILY_LIMITS[provider] ?? 50,
    maxConcurrent: 2,
  };
  const custom = limits?.[provider];
  if (!custom || typeof custom !== "object") return base;
  return {
    rpm: custom.rpm === undefined ? base.rpm : custom.rpm,
    rpd: custom.rpd === undefined ? base.rpd : custom.rpd,
    maxConcurrent: Math.max(1, Number(custom.maxConcurrent ?? base.maxConcurrent) || 1),
  };
}

/** Stabiele sleutel voor een raadslid of reserve. */
export function memberKey(member) {
  if (!member || typeof member !== "object") return "";
  return `${member.provider || ""}|${member.model || member.id || ""}`;
}

/**
 * Kiest de eerste golf (standaard 5 zetels): eerst 1 lid per uniek regio-blok
 * (Europa, Azië, Amerika's, Overig/Eurazië), daarna aanvullen in volgorde tot `initialCount`.
 * Muteert de invoerlijst niet.
 */
export function selectTieredMembers(members, { initialCount = 5 } = {}) {
  const list = Array.isArray(members) ? members : [];
  const target = Math.max(0, Math.min(list.length, Number(initialCount) || 0));
  if (!target) return [];
  const chosen = [];
  const chosenIdx = new Set();
  const seenBlocs = new Set();

  for (let i = 0; i < list.length && chosen.length < target; i++) {
    const bloc = String(list[i]?.bloc || "").trim();
    if (!bloc || seenBlocs.has(bloc)) continue;
    seenBlocs.add(bloc);
    chosen.push(list[i]);
    chosenIdx.add(i);
  }
  for (let i = 0; i < list.length && chosen.length < target; i++) {
    if (chosenIdx.has(i)) continue;
    chosen.push(list[i]);
    chosenIdx.add(i);
  }
  return chosen;
}

function tokenize(text) {
  return new Set(
    String(text || "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]+/gu, " ")
      .split(/\s+/)
      .filter(w => w.length >= 3),
  );
}

/**
 * Meet onenigheid (0 = eens, 1 = ver uiteen) over geslaagde antwoorden:
 * - bij >= 2 numerieke `rank`- of `score`-waarden: genormaliseerde spreiding `(max - min) / Math.max(1, maxAbs)`;
 * - anders: gemiddelde paarwijze Jaccard-afstand over woorden van >= 3 tekens.
 */
export function disagreementSpread(answers) {
  const ok = (Array.isArray(answers) ? answers : []).filter(a => a && a.ok);
  if (ok.length < 2) return 0;

  const numericField = field => ok.map(a => a[field]).filter(v => typeof v === "number" && Number.isFinite(v));
  const ranks = numericField("rank");
  const scores = numericField("score");
  const vals = ranks.length >= 2 ? ranks : scores.length >= 2 ? scores : null;
  if (vals) {
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const maxAbs = Math.max(1, ...vals.map(v => Math.abs(v)));
    return Math.min(1, Math.max(0, (max - min) / maxAbs));
  }

  const sets = ok.map(a => tokenize(a.text));
  let total = 0;
  let pairs = 0;
  for (let i = 0; i < sets.length; i++) {
    for (let j = i + 1; j < sets.length; j++) {
      const a = sets[i];
      const b = sets[j];
      if (!a.size && !b.size) {
        pairs++;
        continue;
      }
      let inter = 0;
      for (const word of a) if (b.has(word)) inter++;
      const union = a.size + b.size - inter;
      total += union ? 1 - inter / union : 0;
      pairs++;
    }
  }
  return pairs ? total / pairs : 0;
}

/** Bepaalt of een getrapte ronde opschaalt naar de volledige raad. */
export function shouldEscalateToFullCouncil(answers, { fullCouncil = false, threshold = 0.45, minSuccessful = 3 } = {}) {
  if (fullCouncil === true) return { escalate: true, reason: "gevraagd", spread: 0 };
  const okCount = (Array.isArray(answers) ? answers : []).filter(a => a && a.ok).length;
  if (okCount < minSuccessful) return { escalate: true, reason: "te-weinig-antwoorden", spread: 1 };
  const spread = disagreementSpread(answers);
  if (spread >= threshold) return { escalate: true, reason: "onenigheid", spread };
  return { escalate: false, reason: "eens", spread };
}

/**
 * Voert een promise of functie uit met een strikte tijdslimiet.
 * Ruimt de timer altijd op in `finally`; werpt bij overschrijding een Error met `code: "TIMEOUT"`.
 */
export function withTimeout(fnOrPromise, timeoutMs, label = "stap") {
  const limit = Number(timeoutMs);
  const start = () => (typeof fnOrPromise === "function" ? Promise.resolve().then(fnOrPromise) : Promise.resolve(fnOrPromise));
  if (!Number.isFinite(limit) || limit <= 0) return start();
  let timer;
  return new Promise((resolve, reject) => {
    let settled = false;
    timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      const err = new Error(`Time-out na ${limit} ms bij ${label}.`);
      err.code = "TIMEOUT";
      err.timedOut = true;
      reject(err);
    }, limit);
    start().then(
      val => {
        if (settled) return;
        settled = true;
        resolve(val);
      },
      err => {
        if (settled) return;
        settled = true;
        reject(err);
      },
    );
  }).finally(() => clearTimeout(timer));
}

/** Rate-limiter per aanbieder (RPM, RPD via quota-ledger.js, en gelijktijdigheid) met wachtrij. */
export class ProviderRateLimiter {
  constructor({
    limits = DEFAULT_PROVIDER_LIMITS,
    ledger = null,
    now = () => Date.now(),
    sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
  } = {}) {
    this.limits = limits || DEFAULT_PROVIDER_LIMITS;
    this.now = now;
    this.sleep = sleep;
    this.ledger = ledger ? { ...ledger, usage: { ...(ledger.usage || {}) }, circuits: { ...(ledger.circuits || {}) }, windows: { ...(ledger.windows || {}) } } : createQuotaLedger(this.now());
    this.inFlight = new Map();
    this.recent = new Map();
    this.rpmOverrides = new Map();
  }

  dailyLimits() {
    return toDailyLimitsMap(this.limits);
  }

  _effectiveRpm(provider) {
    if (this.rpmOverrides.has(provider)) return this.rpmOverrides.get(provider);
    const rpm = getProviderConfig(this.limits, provider).rpm;
    return rpm === Infinity ? Infinity : Math.max(1, Number(rpm) || 1);
  }

  _pruneRecent(provider, t) {
    const arr = (this.recent.get(provider) || []).filter(ts => t - ts < MINUTE_MS);
    this.recent.set(provider, arr);
    return arr;
  }

  async schedule(provider, fn) {
    const id = String(provider || "").trim();
    const cfg = getProviderConfig(this.limits, id);
    const daily = this.dailyLimits();

    for (;;) {
      const t = this.now();
      const snap = quotaSnapshot(this.ledger, id, t, { limits: daily });
      if (snap.blocked) {
        const err = new Error(`Aanbieder ${id} is tijdelijk geblokkeerd (quota of circuit).`);
        err.code = "QUOTA_BLOCKED";
        err.provider = id;
        throw err;
      }
      const inflight = this.inFlight.get(id) || 0;
      const recent = this._pruneRecent(id, t);
      const effRpm = this._effectiveRpm(id);
      if (inflight < cfg.maxConcurrent && recent.length < effRpm) {
        this.inFlight.set(id, inflight + 1);
        recent.push(t);
        this.recent.set(id, recent);
        try {
          return await fn();
        } finally {
          this.inFlight.set(id, Math.max(0, (this.inFlight.get(id) || 1) - 1));
        }
      }
      const waitForRpm = recent.length >= effRpm && recent.length > 0 ? Math.max(1, MINUTE_MS - (t - recent[0])) : 0;
      const waitMs = waitForRpm || 50;
      await this.sleep(waitMs);
    }
  }

  recordSuccess(provider, headers) {
    this.ledger = recordQuota(this.ledger, provider, this.now(), { ok: true, status: 200, headers });
    return this.ledger;
  }

  recordFailure(provider, { status = 0, headers, error = "" } = {}) {
    const id = String(provider || "").trim();
    const errText = String(error || "");
    this.ledger = recordQuota(this.ledger, id, this.now(), { ok: false, status, headers, error: errText });
    if (status === 429 || RATE_LIMIT_RE.test(errText)) {
      const cur = this._effectiveRpm(id);
      if (Number.isFinite(cur)) {
        this.rpmOverrides.set(id, Math.max(1, Math.floor(cur / 2)));
      }
    }
    return this.ledger;
  }

  getLedger() {
    return this.ledger;
  }

  getProviderState(provider) {
    const id = String(provider || "").trim();
    const t = this.now();
    const recent = this._pruneRecent(id, t);
    return {
      provider: id,
      inFlight: this.inFlight.get(id) || 0,
      rpmUsed: recent.length,
      rpmLimit: this._effectiveRpm(id),
    };
  }
}

function ladderRank(provider) {
  const idx = PROVIDER_LADDER.indexOf(String(provider || "").trim());
  return idx === -1 ? PROVIDER_LADDER.length : idx;
}

/**
 * Kiest het beste beschikbare reservemodel voor een falende zetel:
 * 1) dezelfde rol eerst (als `failedMember.role` gezet is),
 * 2) volgorde op de gratis-first PROVIDER_LADDER,
 * 3) originele volgorde.
 */
export function pickFailoverReserve(failedMember, reserves, { ledger = null, usedKeys = new Set(), now = Date.now(), limits = DEFAULT_PROVIDER_LIMITS } = {}) {
  const list = Array.isArray(reserves) ? reserves : [];
  const daily = toDailyLimitsMap(limits);
  const failedRole = String(failedMember?.role || "").trim().toLowerCase();

  const candidates = list
    .map((member, index) => ({ member, index }))
    .filter(({ member }) => {
      if (!member || !member.provider) return false;
      if (usedKeys.has(memberKey(member))) return false;
      if (ledger && quotaSnapshot(ledger, member.provider, now, { limits: daily }).blocked) return false;
      return true;
    });

  if (!candidates.length) return null;

  candidates.sort((a, b) => {
    const aSameRole = failedRole && String(a.member.role || "").trim().toLowerCase() === failedRole ? 0 : 1;
    const bSameRole = failedRole && String(b.member.role || "").trim().toLowerCase() === failedRole ? 0 : 1;
    if (aSameRole !== bSameRole) return aSameRole - bSameRole;
    const aRank = ladderRank(a.member.provider);
    const bRank = ladderRank(b.member.provider);
    if (aRank !== bRank) return aRank - bRank;
    return a.index - b.index;
  });

  return candidates[0].member;
}

/** Bouwt zichtbare quota-meters per unieke aanbieder, direct gekoppeld aan quota-ledger.js. */
export function providerQuotaMeters(providers, { ledger = null, limiter = null, now = Date.now(), limits = DEFAULT_PROVIDER_LIMITS } = {}) {
  const unique = [...new Set((Array.isArray(providers) ? providers : []).map(p => String(p || "").trim()).filter(Boolean))];
  const daily = toDailyLimitsMap(limits);
  const reg = ledger || createQuotaLedger(now);
  return unique.map(provider => {
    const snap = quotaSnapshot(reg, provider, now, { limits: daily });
    const pct = snap.limit === Infinity ? 0 : snap.limit > 0 ? Math.min(100, Math.round((snap.used / snap.limit) * 100)) : 100;
    const state = limiter ? limiter.getProviderState(provider) : { rpmUsed: 0, rpmLimit: getProviderConfig(limits, provider).rpm, inFlight: 0 };
    return {
      provider,
      used: snap.used,
      limit: snap.limit,
      remaining: snap.remaining,
      pct,
      blocked: snap.blocked,
      circuitOpen: snap.circuitOpen,
      rpmUsed: state.rpmUsed,
      rpmLimit: state.rpmLimit,
      inFlight: state.inFlight,
      text: formatProviderQuota(provider, reg, now, { limits: daily }),
    };
  });
}

function classifyFailure(err) {
  const status = Number(err?.status) || (err?.code === "TIMEOUT" ? 0 : /429|rate.?limit|limiet|quota|too many/i.test(String(err?.message || "")) ? 429 : /\b5\d\d\b/.test(String(err?.message || "")) ? 500 : 0);
  return {
    status,
    error: String(err?.message || err || "onbekende fout"),
    headers: err?.headers,
    timedOut: Boolean(err?.timedOut || err?.code === "TIMEOUT"),
  };
}

function defaultSynthesis(answers) {
  const ok = answers.filter(a => a && a.ok && String(a.text || "").trim());
  if (!ok.length) return "Geen enkel raadslid gaf op tijd een antwoord.";
  const summary = ok.map(a => `- ${a.member.model || a.member.id || a.member.provider}: ${String(a.text).trim().slice(0, 220)}`);
  return `Samenvatting (${ok.length} van ${answers.length} zetels):\n${summary.join("\n")}`;
}

/**
 * Voert een getrapte, fouttolerante council-ronde uit:
 * 1) eerst `initialCount` zetels (1 per regio-blok) of direct alle bij `fullCouncil: true`;
 * 2) per zetel rate-limiting, timeout en tot 2 failover-reserves (badge: "vervangen");
 * 3) schaalt op naar de volledige raad bij onenigheid, te weinig antwoorden of expliciet verzoek;
 * 4) levert altijd een eindantwoord + quota-meters op, ook als een deel van de zetels faalt.
 */
export async function runResilientRound({
  question,
  members = [],
  reserves = [],
  ask,
  synthesize,
  fullCouncil = false,
  initialCount = 5,
  disagreementThreshold = 0.45,
  phaseTimeouts = DEFAULT_PHASE_TIMEOUTS_MS,
  providerLimits = DEFAULT_PROVIDER_LIMITS,
  quotaLedger = null,
  now = () => Date.now(),
  sleep,
} = {}) {
  const limiter = new ProviderRateLimiter({ limits: providerLimits, ledger: quotaLedger, now, sleep });
  const timeouts = { ...DEFAULT_PHASE_TIMEOUTS_MS, ...(phaseTimeouts || {}) };
  const allMembers = Array.isArray(members) ? members : [];
  const tier1 = fullCouncil || allMembers.length <= initialCount ? [...allMembers] : selectTieredMembers(allMembers, { initialCount });
  const tier1Keys = new Set(tier1.map(memberKey));
  const usedReserveKeys = new Set(allMembers.map(memberKey));

  const runSeat = async member => {
    const attemptOne = async candidate => {
      const label = candidate.model || candidate.id || candidate.provider;
      try {
        const text = await limiter.schedule(candidate.provider, () =>
          withTimeout(() => ask(candidate, { question, phase: "answer" }), timeouts.answerMs, label),
        );
        limiter.recordSuccess(candidate.provider);
        return { ok: true, text: String(text ?? "") };
      } catch (err) {
        const info = classifyFailure(err);
        if (err?.code !== "QUOTA_BLOCKED") {
          limiter.recordFailure(candidate.provider, { status: info.status, headers: info.headers, error: info.error });
        }
        return { ok: false, error: info.error, timedOut: info.timedOut };
      }
    };

    const first = await attemptOne(member);
    if (first.ok) {
      return { member, ok: true, text: first.text, replaced: false, badge: "" };
    }

    let lastError = first.error;
    let timedOut = first.timedOut;
    for (let attempt = 0; attempt < MAX_FAILOVERS_PER_SEAT; attempt++) {
      const reserve = pickFailoverReserve(member, reserves, {
        ledger: limiter.getLedger(),
        usedKeys: usedReserveKeys,
        now: now(),
        limits: providerLimits,
      });
      if (!reserve) break;
      usedReserveKeys.add(memberKey(reserve));
      const backup = await attemptOne(reserve);
      if (backup.ok) {
        return {
          member: reserve,
          ok: true,
          text: backup.text,
          replaced: true,
          badge: "vervangen",
          replacedFrom: member.id || member.model || memberKey(member),
        };
      }
      lastError = backup.error;
      timedOut = backup.timedOut;
    }

    return { member, ok: false, error: lastError, timedOut, replaced: false, badge: "" };
  };

  const tier1Answers = await Promise.all(tier1.map(runSeat));
  let allAnswers = [...tier1Answers];
  let escalated = false;
  let escalationReason = fullCouncil ? "gevraagd" : "eens";

  const remaining = allMembers.filter(m => !tier1Keys.has(memberKey(m)));
  if (!fullCouncil && remaining.length > 0) {
    const decision = shouldEscalateToFullCouncil(tier1Answers, { fullCouncil: false, threshold: disagreementThreshold });
    escalationReason = decision.reason;
    if (decision.escalate) {
      escalated = true;
      const tier2Answers = await Promise.all(remaining.map(runSeat));
      allAnswers = [...tier1Answers, ...tier2Answers];
    }
  } else if (fullCouncil && allMembers.length > initialCount) {
    escalated = true;
    escalationReason = "gevraagd";
  }

  let final;
  if (typeof synthesize === "function") {
    try {
      final = String(await withTimeout(() => synthesize({ question, answers: allAnswers }), timeouts.synthesisMs, "synthese"));
    } catch {
      final = defaultSynthesis(allAnswers);
    }
  } else {
    final = defaultSynthesis(allAnswers);
  }

  const providers = [...allMembers, ...reserves, ...allAnswers.map(a => a.member)].map(m => m?.provider);
  const meters = providerQuotaMeters(providers, {
    ledger: limiter.getLedger(),
    limiter,
    now: now(),
    limits: providerLimits,
  });

  return {
    final,
    answers: allAnswers,
    escalated,
    escalationReason,
    tier1Count: tier1.length,
    totalAttempted: allAnswers.length,
    replacedCount: allAnswers.filter(a => a.replaced).length,
    failedCount: allAnswers.filter(a => !a.ok).length,
    quota: limiter.getLedger(),
    meters,
  };
}
