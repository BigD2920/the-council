export const BLOCS = ["Europa", "Azië", "Amerika's", "Andere regio's"];

export function validateSeatLayout(seats) {
  if (!Array.isArray(seats) || seats.length !== 20) return false;
  const ids = new Set();
  const candidates = new Set();
  for (const seat of seats) {
    if (!seat || !Number.isInteger(seat.id) || seat.id < 1 || seat.id > 20) return false;
    if (ids.has(seat.id) || !BLOCS.includes(seat.bloc) || typeof seat.pinned !== "boolean") return false;
    ids.add(seat.id);
    if (seat.candidateId != null) {
      if (typeof seat.candidateId !== "string" || candidates.has(seat.candidateId)) return false;
      candidates.add(seat.candidateId);
    }
  }
  if (ids.size !== 20) return false;
  return BLOCS.every((bloc) => seats.filter((seat) => seat.bloc === bloc).length === 5);
}

export function findOpenSeat(seats, bloc) {
  if (!BLOCS.includes(bloc) || !validateSeatLayout(seats)) return null;
  return seats.find((seat) => seat.bloc === bloc && !seat.candidateId && !seat.pinned) ?? null;
}

export function canAssignCandidate(seats, seat, candidate) {
  if (!validateSeatLayout(seats) || !seat || !candidate) return false;
  const actualSeat = seats.find((item) => item.id === seat.id);
  if (!actualSeat) return false;
  return Boolean(
    typeof candidate.id === "string" && candidate.id.length > 0 &&
    BLOCS.includes(candidate.bloc) &&
    actualSeat.bloc === candidate.bloc &&
    !actualSeat.candidateId &&
    !actualSeat.pinned &&
    !seats.some((other) => other.candidateId === candidate.id)
  );
}

export const DEFAULT_GOVERNANCE = {
  enforceCaps: false, // Voorgestelde standaardlimieten pas afdwingen na expliciete bevestiging van eigenaar
  maxPerProviderGroup: 2,
  maxUsOrigin: 2,
  maxIsraelOrigin: 1,
  vetoedCandidateIds: [],
  vetoedProviders: [],
};

export function ensureGovernance(data) {
  data.governance ??= {};
  const g = data.governance;
  g.enforceCaps = g.enforceCaps === true;
  g.maxPerProviderGroup = Number.isInteger(g.maxPerProviderGroup) && g.maxPerProviderGroup >= 1 ? g.maxPerProviderGroup : DEFAULT_GOVERNANCE.maxPerProviderGroup;
  g.maxUsOrigin = Number.isInteger(g.maxUsOrigin) && g.maxUsOrigin >= 0 ? g.maxUsOrigin : DEFAULT_GOVERNANCE.maxUsOrigin;
  g.maxIsraelOrigin = Number.isInteger(g.maxIsraelOrigin) && g.maxIsraelOrigin >= 0 ? g.maxIsraelOrigin : DEFAULT_GOVERNANCE.maxIsraelOrigin;
  g.vetoedCandidateIds = Array.isArray(g.vetoedCandidateIds) ? [...new Set(g.vetoedCandidateIds.map(String))] : [];
  g.vetoedProviders = Array.isArray(g.vetoedProviders) ? [...new Set(g.vetoedProviders.map(v => String(v).toLowerCase()))] : [];
  return g;
}

const isUsOrigin = origin => /verenigde staten|united states|\busa\b|\bus\b/i.test(String(origin || ""));
const isIsraelOrigin = origin => /isra[eë]l/i.test(String(origin || ""));
const isRussiaOrigin = origin => /rusland|russia/i.test(String(origin || ""));

export function isCandidateVetoed(governance, candidate) {
  if (!governance || !candidate) return false;
  if ((governance.vetoedCandidateIds || []).includes(String(candidate.id))) return true;
  const prov = String(candidate.provider || "").trim().toLowerCase();
  return Boolean(prov && (governance.vetoedProviders || []).includes(prov));
}

export function analyzeConcentration(seats, candidates) {
  const byId = new Map((candidates || []).map(c => [c.id, c]));
  const active = (seats || []).map(s => byId.get(s.candidateId)).filter(Boolean);
  const providerCounts = {};
  let usCount = 0, israelCount = 0, russiaCount = 0;
  for (const c of active) {
    const p = String(c.provider || "Onbekend").trim();
    providerCounts[p] = (providerCounts[p] || 0) + 1;
    if (isUsOrigin(c.origin)) usCount++;
    if (isIsraelOrigin(c.origin)) israelCount++;
    if (isRussiaOrigin(c.origin)) russiaCount++;
  }
  const byBloc = Object.fromEntries(BLOCS.map(b => [b, (seats || []).filter(s => s.bloc === b && s.candidateId).length]));
  return { totalAssigned: active.length, byBloc, providerCounts, usCount, israelCount, russiaCount };
}

export function checkCandidatePolicy(seats, seat, candidate, candidates, governance) {
  if (!canAssignCandidate(seats, seat, candidate)) {
    return { ok: false, reason: "Kandidaat past niet op deze zetel (verkeerd blok, bezet, vastgezet of dubbel)." };
  }
  if (isCandidateVetoed(governance, candidate)) {
    return { ok: false, reason: `Kandidaat of aanbieder (${candidate.provider}) staat op je vetolijst.` };
  }
  if (governance?.enforceCaps) {
    const stats = analyzeConcentration(seats, candidates);
    const prov = String(candidate.provider || "Onbekend").trim();
    if ((stats.providerCounts[prov] || 0) >= governance.maxPerProviderGroup) {
      return { ok: false, reason: `Concentratielimiet bereikt: maximaal ${governance.maxPerProviderGroup} actieve zetels voor aanbieder ${prov}.` };
    }
    if (isUsOrigin(candidate.origin) && stats.usCount >= governance.maxUsOrigin) {
      return { ok: false, reason: `Concentratielimiet bereikt: maximaal ${governance.maxUsOrigin} VS-zetels over de hele raad.` };
    }
    if (isIsraelOrigin(candidate.origin) && stats.israelCount >= governance.maxIsraelOrigin) {
      return { ok: false, reason: `Concentratielimiet bereikt: maximaal ${governance.maxIsraelOrigin} Israël-zetel over de hele raad.` };
    }
  }
  return { ok: true, reason: "" };
}
