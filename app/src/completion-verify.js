// Verificatie van "klaar"-claims tegen bewijs (top 5, stap 5).
// Puur (geen IO). De agent controleert zichzelf niet; deze check wel.

export const STATUS_VERIFIED = "verified";
export const STATUS_REJECTED = "rejected";
export const STATUS_PARTIAL = "partial";

export const DEFAULT_REQUIRED = ["files_changed", "tests_green"];

export function normalizeEvidence(evidence) {
  if (!evidence || typeof evidence !== "object") return {};
  const out = {};
  for (const [k, v] of Object.entries(evidence)) {
    out[String(k)] = v;
  }
  return out;
}

export function isArtifactPresent(evidence, artifact) {
  const e = normalizeEvidence(evidence);
  const v = e[artifact];
  if (v === undefined || v === null) return false;
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v > 0;
  if (typeof v === "string") return v.trim().length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === "object") return Object.keys(v).length > 0;
  return false;
}

export function verifyCompletion({ claim = null, evidence = {}, required = DEFAULT_REQUIRED } = {}) {
  const req = Array.isArray(required) && required.length > 0 ? required : DEFAULT_REQUIRED;
  const ev = normalizeEvidence(evidence);

  const present = [];
  const missing = [];
  for (const art of req) {
    if (isArtifactPresent(ev, art)) present.push(art);
    else missing.push(art);
  }

  if (missing.length === 0) {
    return { status: STATUS_VERIFIED, reason: "all_artifacts_present", present, missing: [], required: req };
  }
  if (present.length === 0) {
    return { status: STATUS_REJECTED, reason: "no_artifacts_present", present, missing, required: req };
  }
  return { status: STATUS_PARTIAL, reason: "some_artifacts_missing", present, missing, required: req };
}

export function verifyClaimText(claim) {
  const t = String(claim?.text || claim?.claim || "").trim();
  if (!t) return { valid: false, reason: "empty_claim" };
  if (t.length > 500) return { valid: false, reason: "claim_too_long" };
  return { valid: true, reason: "ok" };
}
