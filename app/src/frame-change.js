// Frame change-detection (roadmap stap 5).
// Puur (geen IO): bepaalt of een frame/crop verstuurd moet worden op basis
// van verschil met het vorige frame. Geen verzonnen pixels: invoer is een
// array van numerieke waarden (bijv. grijswaarden of hashes).

export const DEFAULT_THRESHOLD = 0.05; // 5% pixels anders
export const DEFAULT_MIN_INTERVAL_MS = 250;

export function frameSignature(frame) {
  if (!Array.isArray(frame)) return "";
  let sum = 0;
  for (let i = 0; i < frame.length; i++) sum = (sum + Number(frame[i] || 0)) | 0;
  return `${frame.length}:${sum}`;
}

export function diffRatio(prev, curr) {
  if (!Array.isArray(prev) || !Array.isArray(curr)) return 1;
  if (prev.length === 0 && curr.length === 0) return 0;
  const n = Math.max(prev.length, curr.length);
  let diff = 0;
  for (let i = 0; i < n; i++) {
    const a = i < prev.length ? Number(prev[i]) : 0;
    const b = i < curr.length ? Number(curr[i]) : 0;
    if (a !== b) diff++;
  }
  return diff / n;
}

export function changedRegions(prev, curr, { gridSize = 4 } = {}) {
  if (!Array.isArray(prev) || !Array.isArray(curr)) return [];
  const total = Math.max(prev.length, curr.length);
  if (total === 0) return [];
  const blockSize = Math.ceil(total / (gridSize * gridSize));
  const regions = [];
  for (let g = 0; g < gridSize * gridSize; g++) {
    const start = g * blockSize;
    const end = Math.min(start + blockSize, total);
    let changed = 0, count = 0;
    for (let i = start; i < end; i++) {
      count++;
      const a = i < prev.length ? Number(prev[i]) : 0;
      const b = i < curr.length ? Number(curr[i]) : 0;
      if (a !== b) changed++;
    }
    if (count > 0 && changed / count > 0) {
      regions.push({ index: g, start, end, changed, total: count });
    }
  }
  return regions;
}

export function shouldSendFrame(prev, curr, { threshold = DEFAULT_THRESHOLD, minIntervalMs = DEFAULT_MIN_INTERVAL_MS, lastSentAt = 0, now = Date.now() } = {}) {
  if (!Array.isArray(curr)) return { send: false, reason: "geen frame" };
  if (prev == null) return { send: true, reason: "eerste frame" };
  if (now - lastSentAt < minIntervalMs) return { send: false, reason: "te snel" };
  const ratio = diffRatio(prev, curr);
  if (ratio >= threshold) return { send: true, reason: "wijziging", ratio };
  return { send: false, reason: "geen significante wijziging", ratio };
}