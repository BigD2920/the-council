// Rapport van geweigerde "klaar"-claims (top 5, stap 5).
// Puur (geen IO). Voor sitrep.

import { verifyCompletion, STATUS_VERIFIED, STATUS_REJECTED, STATUS_PARTIAL } from "./completion-verify.js";

export function buildReport(entries = []) {
  const list = Array.isArray(entries) ? entries : [];
  const results = list.map((e) => {
    const v = verifyCompletion({ claim: e?.task || e?.claim, evidence: e?.evidence || {}, required: e?.required });
    return {
      taskId: e?.taskId || e?.id || null,
      taskName: e?.taskName || e?.name || null,
      status: v.status,
      present: v.present,
      missing: v.missing,
      required: v.required,
    };
  });

  const counts = {
    verified: results.filter((r) => r.status === STATUS_VERIFIED).length,
    rejected: results.filter((r) => r.status === STATUS_REJECTED).length,
    partial: results.filter((r) => r.status === STATUS_PARTIAL).length,
    total: results.length,
  };

  const missingCounts = {};
  for (const r of results) {
    for (const m of r.missing) {
      missingCounts[m] = (missingCounts[m] || 0) + 1;
    }
  }
  const topMissing = Object.entries(missingCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([artifact, count]) => ({ artifact, count }));

  return { results, counts, topMissing, generatedAt: Date.now() };
}

export function reportSummary(report) {
  if (!report || !report.counts) return "Geen rapport.";
  const c = report.counts;
  return `${c.verified}/${c.total} geverifieerd, ${c.rejected} geweigerd, ${c.partial} deels.`;
}
