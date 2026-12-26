// Scherm-redactie (roadmap stap 5).
// Puur (geen IO): bepaalt welke regio's gemaskeerd moeten worden op basis van
// tekst/labels of coördinaten. Geen echte pixelbewerking.

const SENSITIVE_KEYWORDS = [
  "password", "wachtwoord", "token", "secret", "api_key", "apikey",
  "credit", "card", "cvv", "pin", "iban", "bsn",
];

export function isSensitiveText(text) {
  const s = String(text || "").toLowerCase();
  return SENSITIVE_KEYWORDS.some(k => s.includes(k));
}

export function redactRegions(regions, { sensitiveLabels = [] } = {}) {
  const sensitiveSet = new Set((sensitiveLabels || []).map(s => String(s).toLowerCase()));
  const out = [];
  for (const r of (Array.isArray(regions) ? regions : [])) {
    if (!r || typeof r !== "object") continue;
    const label = String(r.label || "").toLowerCase();
    const sensitive = isSensitiveText(label) || sensitiveSet.has(label);
    if (sensitive) {
      out.push({ x: r.x, y: r.y, w: r.w, h: r.h, reason: "gevoelig label" });
    }
  }
  return out;
}

export function maskRect(region, { color = "#000000" } = {}) {
  if (!region) return null;
  return { x: region.x, y: region.y, w: region.w, h: region.h, color, masked: true };
}

export function applyRedaction(framesOrRegions, redactions) {
  const red = Array.isArray(redactions) ? redactions : [];
  const input = Array.isArray(framesOrRegions) ? framesOrRegions : [];
  return input.map(item => {
    const hit = red.find(r => r && r.x === item.x && r.y === item.y && r.w === item.w && r.h === item.h);
    if (hit) return { ...item, redacted: true, mask: maskRect(hit) };
    return { ...item, redacted: false };
  });
}

export function redactByCoordinates(regions, blockedRects) {
  const out = [];
  for (const r of (Array.isArray(regions) ? regions : [])) {
    const blocked = (Array.isArray(blockedRects) ? blockedRects : []).some(b =>
      b && r.x >= b.x && r.y >= b.y && r.x + r.w <= b.x + b.w && r.y + r.h <= b.y + b.h
    );
    if (blocked) out.push({ ...r, redacted: true, reason: "geblokkeerde regio" });
  }
  return out;
}