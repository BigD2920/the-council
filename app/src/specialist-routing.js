// Specialist-routing (roadmap stap 6).
// Puur (geen IO): kiest per rol een Top-N uit beschikbare providers/modellen,
// met kosten- en latency-gewichten en spreiding over modelfamilies.

export const DEFAULT_WEIGHTS = Object.freeze({ score: 1, cost: 0.3, latency: 0.001 });
export const DEFAULT_TEAM_SIZE = 3;

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function scoreCandidate(candidate, role = {}, weights = DEFAULT_WEIGHTS) {
  const c = candidate || {};
  const baseScore = num(c.score, 0);
  const cost = num(c.cost, 0);
  const latency = num(c.latencyMs, 0);
  const visionBonus = (role?.requireVision && c.vision) ? 25 : 0;
  const taskBonus = Array.isArray(role?.tasks) && Array.isArray(c.tasks) && role.tasks.some(t => c.tasks.includes(t)) ? 12 : 0;
  const w = weights || DEFAULT_WEIGHTS;
  return (baseScore * (w.score ?? 1)) - (cost * (w.cost ?? 0.3)) - (latency * (w.latency ?? 0.001)) + visionBonus + taskBonus;
}

export function routeSpecialists(role, candidates, { teamSize = DEFAULT_TEAM_SIZE, weights = DEFAULT_WEIGHTS, spreadFamilies = true } = {}) {
  const list = Array.isArray(candidates) ? candidates : [];
  const scored = list.map(c => ({ ...c, _score: scoreCandidate(c, role, weights) }));
  scored.sort((a, b) => b._score - a._score);

  const picked = [];
  if (spreadFamilies) {
    const usedFams = new Set();
    for (const c of scored) {
      if (picked.length >= teamSize) break;
      const fid = c.family || c.model || c.id;
      if (!usedFams.has(fid)) { picked.push(c); usedFams.add(fid); }
    }
  }
  for (const c of scored) {
    if (picked.length >= teamSize) break;
    if (!picked.includes(c)) picked.push(c);
  }

  return picked.map(({ _score, ...rest }) => ({ ...rest, score: rest.score ?? 0, routingScore: _score }));
}

export function routingSummary(picked) {
  const list = Array.isArray(picked) ? picked : [];
  const scores = list.map(p => Number(p.routingScore) || 0);
  return {
    count: list.length,
    avgRoutingScore: list.length ? scores.reduce((a, b) => a + b, 0) / list.length : 0,
    topScore: list.length ? Math.max(...scores) : 0,
    providers: [...new Set(list.map(p => p.provider).filter(Boolean))],
  };
}