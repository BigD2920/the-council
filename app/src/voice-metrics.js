// Voice latency-metingen (roadmap stap 4).
// Puur (geen IO): registreert tijdstempels en berekent TTFB, time-to-first-audio
// en interruption-latency. Geen aannames over providers.

export function createMetrics() {
  return {
    startedAt: null,
    firstTokenAt: null,
    firstAudioAt: null,
    interruptedAt: null,
    resumedAt: null,
    endedAt: null,
  };
}

export function markStarted(m, now = Date.now()) {
  const x = { ...m };
  x.startedAt = now;
  return x;
}

export function markFirstToken(m, now = Date.now()) {
  const x = { ...m };
  if (x.firstTokenAt == null) x.firstTokenAt = now;
  return x;
}

export function markFirstAudio(m, now = Date.now()) {
  const x = { ...m };
  if (x.firstAudioAt == null) x.firstAudioAt = now;
  return x;
}

export function markInterrupted(m, now = Date.now()) {
  const x = { ...m };
  x.interruptedAt = now;
  return x;
}

export function markResumed(m, now = Date.now()) {
  const x = { ...m };
  x.resumedAt = now;
  return x;
}

export function markEnded(m, now = Date.now()) {
  const x = { ...m };
  x.endedAt = now;
  return x;
}

export function ttfb(m) {
  if (m.startedAt == null || m.firstTokenAt == null) return null;
  return Math.max(0, m.firstTokenAt - m.startedAt);
}

export function timeToFirstAudio(m) {
  if (m.startedAt == null || m.firstAudioAt == null) return null;
  return Math.max(0, m.firstAudioAt - m.startedAt);
}

export function interruptionLatency(m) {
  if (m.interruptedAt == null || m.resumedAt == null) return null;
  return Math.max(0, m.resumedAt - m.interruptedAt);
}

export function totalDuration(m) {
  if (m.startedAt == null || m.endedAt == null) return null;
  return Math.max(0, m.endedAt - m.startedAt);
}

export function summarizeMetrics(m) {
  return {
    ttfbMs: ttfb(m),
    timeToFirstAudioMs: timeToFirstAudio(m),
    interruptionLatencyMs: interruptionLatency(m),
    totalDurationMs: totalDuration(m),
  };
}

export function metricsToLog(m) {
  return {
    startedAt: m.startedAt,
    firstTokenAt: m.firstTokenAt,
    firstAudioAt: m.firstAudioAt,
    interruptedAt: m.interruptedAt,
    resumedAt: m.resumedAt,
    endedAt: m.endedAt,
    ...summarizeMetrics(m),
  };
}