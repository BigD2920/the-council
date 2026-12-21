// Rendering-data voor quota-kaart (top 5, stap 1).
// Puur (geen IO). Bouwt een kaart-object uit quota-samenvattingen.

export const DEFAULT_TITLE = "Gebruik vandaag";
export const STATUS_OK = "ok";
export const STATUS_NEAR = "near";
export const STATUS_EXHAUSTED = "exhausted";

function cleanText(value, max = 120) {
  return String(value || "").trim().slice(0, max);
}

function formatReset(msUntilReset) {
  if (!Number.isFinite(msUntilReset) || msUntilReset < 0) return "onbekend";
  const minutes = Math.ceil(msUntilReset / 60000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) return `${hours} uur`;
  return `${hours} uur ${rem} min`;
}

export function quotaStatus(summary) {
  if (!summary || typeof summary !== "object") return STATUS_OK;
  if (summary.exhausted) return STATUS_EXHAUSTED;
  if (summary.nearLimit) return STATUS_NEAR;
  return STATUS_OK;
}

export function buildQuotaCard({ title = DEFAULT_TITLE, summaries = [], now = Date.now() } = {}) {
  const list = Array.isArray(summaries) ? summaries : [];
  const items = list.map((s) => {
    const pct = Number.isFinite(s?.percentage) ? s.percentage : 0;
    const remaining = Number.isFinite(s?.remaining) ? s.remaining : 0;
    const limit = Number.isFinite(s?.limit) ? s.limit : 0;
    const used = Number.isFinite(s?.used) ? s.used : 0;
    return {
      provider: cleanText(s?.provider || "onbekend", 40),
      used,
      limit,
      remaining,
      percentage: Math.min(1, Math.max(0, pct)),
      status: quotaStatus(s),
      resetIn: formatReset(s?.msUntilReset),
      label: `${remaining} van ${limit} over`,
    };
  });

  const worstStatus = items.reduce((acc, it) => {
    if (it.status === STATUS_EXHAUSTED) return STATUS_EXHAUSTED;
    if (it.status === STATUS_NEAR && acc !== STATUS_EXHAUSTED) return STATUS_NEAR;
    return acc;
  }, STATUS_OK);

  return {
    title: cleanText(title || DEFAULT_TITLE, 60) || DEFAULT_TITLE,
    items,
    overallStatus: worstStatus,
    hasExhausted: items.some((i) => i.status === STATUS_EXHAUSTED),
    hasNear: items.some((i) => i.status === STATUS_NEAR),
    totalProviders: items.length,
  };
}

export function quotaCardText(card) {
  if (!card || !Array.isArray(card.items) || card.items.length === 0) {
    return "Geen quota-gegevens.";
  }
  const lines = card.items.map((i) => `${i.provider}: ${i.remaining}/${i.limit} over (reset over ${i.resetIn})`);
  return lines.join(" · ");
}
