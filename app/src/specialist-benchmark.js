// Specialist-benchmark (roadmap stap 6).
// Puur (geen IO): vergelijkt multi-agent (Top-N) met single-agent op score-delta.

export const DEFAULT_IMPROVEMENT_THRESHOLD = 5; // punten

export function scoreDelta(multiScore, singleScore) {
  const m = Number(multiScore), s = Number(singleScore);
  if (!Number.isFinite(m) || !Number.isFinite(s)) return 0;
  return m - s;
}

export function improvementPercent(multiScore, singleScore) {
  const s = Number(singleScore);
  if (!Number.isFinite(s) || s === 0) return null;
  return ((Number(multiScore) - s) / Math.abs(s)) * 100;
}

export function compareResults({ multiScore, singleScore, threshold = DEFAULT_IMPROVEMENT_THRESHOLD } = {}) {
  const delta = scoreDelta(multiScore, singleScore);
  const pct = improvementPercent(multiScore, singleScore);
  let winner = "tie";
  if (delta > threshold) winner = "multi";
  else if (delta < -threshold) winner = "single";
  return {
    multiScore: Number(multiScore) || 0,
    singleScore: Number(singleScore) || 0,
    delta,
    improvementPercent: pct,
    winner,
    significant: Math.abs(delta) > threshold,
  };
}

export function benchmarkSummary(runs) {
  const list = Array.isArray(runs) ? runs : [];
  const deltas = list.map(r => scoreDelta(r?.multiScore, r?.singleScore));
  const wins = list.map(r => compareResults(r).winner);
  return {
    total: list.length,
    avgDelta: list.length ? deltas.reduce((a, b) => a + b, 0) / list.length : 0,
    multiWins: wins.filter(w => w === "multi").length,
    singleWins: wins.filter(w => w === "single").length,
    ties: wins.filter(w => w === "tie").length,
    bestDelta: list.length ? Math.max(...deltas) : 0,
    worstDelta: list.length ? Math.min(...deltas) : 0,
  };
}

export function formatBenchmark(result) {
  if (!result) return "";
  const r = compareResults(result);
  return `multi=${r.multiScore} single=${r.singleScore} delta=${r.delta} winner=${r.winner}`;
}