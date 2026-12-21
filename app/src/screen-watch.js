// Live meekijken bij schermdeling: pure beslissingslogica (geen DOM, geen timers).
// De UI roept decideScreenWatch periodiek aan; alleen bij echte schermverandering en
// binnen het budget mag er een (gratis-quota-vriendelijke) Top-3-analyse starten.
// Standaard: maximaal 6 analyses per 10 minuten en minimaal 8 seconden ertussen.

export const WATCH_LIMITS = Object.freeze({
  intervalMs: 8000,
  diffThreshold: 0.02,
  maxPerWindow: 6,
  windowMs: 10 * 60 * 1000,
});

export function createWatchState() {
  return { enabled: false, timestamps: [] };
}

/** Zet live meekijken aan of uit; het gebruikte budget binnen het venster blijft behouden (niet te omzeilen door uit/aan). */
export function setWatchEnabled(state, enabled, now = Date.now()) {
  const on = Boolean(enabled);
  return { enabled: on, timestamps: pruneWatchTimestamps(state, now) };
}

export function pruneWatchTimestamps(state, now, windowMs = WATCH_LIMITS.windowMs) {
  const cutoff = Number(now) - windowMs;
  return (state?.timestamps || []).filter(t => Number.isFinite(t) && t > cutoff);
}

export function watchBudgetLeft(state, now, options = {}) {
  const limits = { ...WATCH_LIMITS, ...options };
  const used = pruneWatchTimestamps(state, now, limits.windowMs).length;
  return Math.max(0, limits.maxPerWindow - used);
}

/**
 * Beslist wat een tik mag doen:
 *  - "wait": uit, gepauzeerd, bezig of geen bruikbaar beeld;
 *  - "skip": geen (genoeg) verandering, net geanalyseerd of budget op;
 *  - "analyze": nu een analyse starten (en registreert dit tijdstip).
 */
export function decideScreenWatch(state, { now, diff, paused = false, busy = false, hasFrame = true } = {}, options = {}) {
  const limits = { ...WATCH_LIMITS, ...options };
  const recent = pruneWatchTimestamps(state, now, limits.windowMs);
  const base = { enabled: Boolean(state?.enabled), timestamps: recent };
  if (!base.enabled) return { action: "wait", reason: "uit", state: createWatchState() };
  if (paused) return { action: "wait", reason: "gepauzeerd", state: base };
  if (busy) return { action: "wait", reason: "bezig", state: base };
  if (!hasFrame) return { action: "wait", reason: "geen-beeld", state: base };
  if (!Number.isFinite(diff) || diff < limits.diffThreshold) {
    return { action: "skip", reason: "geen-verandering", state: base };
  }
  if (recent.length >= limits.maxPerWindow) return { action: "skip", reason: "budget-op", state: base };
  const last = recent.length ? recent[recent.length - 1] : -Infinity;
  if (now - last < limits.intervalMs) return { action: "skip", reason: "net-geanalyseerd", state: base };
  return {
    action: "analyze",
    reason: "verandering",
    state: { enabled: true, timestamps: [...recent, Number(now)] },
  };
}

/** Korte statusregel voor in de schermdeel-UI. */
export function watchStatusText(state, now, options = {}) {
  const limits = { ...WATCH_LIMITS, ...options };
  const left = watchBudgetLeft(state, now, limits);
  const minuten = Math.round(limits.windowMs / 60000);
  const elke = Math.round(limits.intervalMs / 1000);
  if (!state?.enabled) {
    return `Live meekijken uit · max ${limits.maxPerWindow} analyses per ${minuten} min`;
  }
  return `Live meekijken aan · ${left}/${limits.maxPerWindow} analyses over dit venster · drempel ${Math.round(limits.diffThreshold * 100)}% · elke ${elke} s`;
}
