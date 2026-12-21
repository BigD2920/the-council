// Verificatie van geheugen-claims tegen bewijs (top 5, stap 2).
// Puur (geen IO). De agent controleert zichzelf niet; deze check wel.

export const STATUS_VERIFIED = "verified";
export const STATUS_STALE = "stale";
export const STATUS_CONTRADICTED = "contradicted";
export const STATUS_UNKNOWN = "unknown";

export function normalizeClaim(claim) {
  if (!claim || typeof claim !== "object") return null;
  const text = String(claim.text || claim.claim || "").trim();
  if (!text) return null;
  return {
    text,
    tags: Array.isArray(claim.tags) ? claim.tags.map((t) => String(t).trim()).filter(Boolean) : [],
    createdAt: Number.isFinite(claim.createdAt) ? claim.createdAt : Date.now(),
    scope: claim.scope ? String(claim.scope).trim() : null,
  };
}

export function checkAgainstEvidence(claim, evidence = [], now = Date.now()) {
  const c = normalizeClaim(claim);
  if (!c) return { status: STATUS_UNKNOWN, reason: "no_claim", evidence: [] };

  const ev = Array.isArray(evidence) ? evidence : [];
  if (ev.length === 0) {
    const age = now - c.createdAt;
    if (age > 30 * 24 * 60 * 60 * 1000) return { status: STATUS_STALE, reason: "no_evidence_old", evidence: [] };
    return { status: STATUS_UNKNOWN, reason: "no_evidence", evidence: [] };
  }

  const contradicting = ev.filter((e) => e && e.type === "contradiction");
  if (contradicting.length > 0) {
    return { status: STATUS_CONTRADICTED, reason: "contradicted_by_evidence", evidence: contradicting };
  }

  const supporting = ev.filter((e) => e && e.type === "support");
  if (supporting.length > 0) {
    const latestSupport = Math.max(...supporting.map((e) => (Number.isFinite(e.timestamp) ? e.timestamp : 0)));
    const age = now - latestSupport;
    if (age > 7 * 24 * 60 * 60 * 1000) {
      return { status: STATUS_STALE, reason: "support_too_old", evidence: supporting };
    }
    return { status: STATUS_VERIFIED, reason: "supported", evidence: supporting };
  }

  return { status: STATUS_STALE, reason: "no_support", evidence: [] };
}

export function memoryVerdict(claims = [], evidenceByClaim = {}, now = Date.now()) {
  const list = Array.isArray(claims) ? claims : [];
  const results = list.map((c) => {
    const ev = evidenceByClaim && evidenceByClaim[c?.text || c?.claim] ? evidenceByClaim[c.text || c.claim] : [];
    const r = checkAgainstEvidence(c, ev, now);
    return { claim: normalizeClaim(c), ...r };
  });
  const counts = {
    verified: results.filter((r) => r.status === STATUS_VERIFIED).length,
    stale: results.filter((r) => r.status === STATUS_STALE).length,
    contradicted: results.filter((r) => r.status === STATUS_CONTRADICTED).length,
    unknown: results.filter((r) => r.status === STATUS_UNKNOWN).length,
  };
  return { results, counts, total: results.length };
}
