// Gate: taak pas op "klaar" zetten na verificatie (top 5, stap 5).
// Puur (geen IO).

import { verifyCompletion, STATUS_VERIFIED, STATUS_REJECTED, STATUS_PARTIAL } from "./completion-verify.js";

export const DECISION_ALLOW = "allow";
export const DECISION_DENY = "deny";
export const DECISION_PARTIAL = "partial";

export function gateCompletion({ task = null, evidence = {}, required = null } = {}) {
  const req = Array.isArray(required) && required.length > 0 ? required : undefined;
  const result = verifyCompletion({ claim: task, evidence, required: req });
  if (result.status === STATUS_VERIFIED) {
    return { decision: DECISION_ALLOW, reason: "verified", verification: result, nextStep: null };
  }
  if (result.status === STATUS_PARTIAL) {
    return {
      decision: DECISION_PARTIAL,
      reason: "partial",
      verification: result,
      nextStep: `Ontbrekend: ${result.missing.join(", ")}`,
    };
  }
  return {
    decision: DECISION_DENY,
    reason: "rejected",
    verification: result,
    nextStep: `Geen bewijs. Ontbrekend: ${result.missing.join(", ")}`,
  };
}

export function canMarkComplete(task, evidence, required) {
  const g = gateCompletion({ task, evidence, required });
  return g.decision === DECISION_ALLOW;
}

export function markCompleteStatus(gateResult) {
  if (!gateResult || typeof gateResult !== "object") return "niet klaar";
  if (gateResult.decision === DECISION_ALLOW) return "klaar";
  if (gateResult.decision === DECISION_PARTIAL) return "deels klaar";
  return "niet klaar";
}
