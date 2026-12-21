// Diagnostiek: verzamelt veilige informatie over de app en de laatste fout,
// zodat een leeg scherm of crash te onderzoeken is. Verbergt altijd sleutels,
// tokens en wachtwoorden voordat er iets gekopieerd wordt.

const SECRET_KEY = /(key|token|secret|wachtwoord|password|sleutel|authorization|credential)/i;
const SECRET_VALUE = /(github_pat_|ghp_|gho_|ghs_|ghu_|sk-[A-Za-z0-9]|AIza[0-9A-Za-z_-]{10,}|Bearer\s|-----BEGIN)/;

/** Maakt een waarde veilig: verbergt geheimen, kort lange teksten in en begrenst de diepte. */
export function sanitize(value, depth = 0) {
  if (depth > 6) return "[te diep]";
  if (typeof value === "string") {
    if (SECRET_VALUE.test(value)) return "[verborgen]";
    return value.length > 400 ? value.slice(0, 400) + "…" : value;
  }
  if (Array.isArray(value)) return value.slice(0, 50).map(v => sanitize(v, depth + 1));
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, val] of Object.entries(value)) out[key] = SECRET_KEY.test(key) ? "[verborgen]" : sanitize(val, depth + 1);
    return out;
  }
  return value;
}

/** Bouwt de diagnostiekbundel: versie, omgeving, laatste fout, recente logregels en voorkeuren. */
export function buildDiagnostics({ version = "", platform = "", userAgent = "", lastError = "", logs = [], preferences = {}, at = new Date().toISOString() } = {}) {
  return {
    app: "The Council",
    versie: String(version || "?"),
    platform: String(platform || ""),
    userAgent: String(userAgent || "").slice(0, 300),
    op: at,
    laatsteFout: sanitize(String(lastError || "")),
    logboek: (Array.isArray(logs) ? logs.slice(-15) : []).map(l => ({ at: l?.at || "", role: l?.role || "", text: sanitize(String(l?.text || "")) })),
    voorkeuren: sanitize(preferences),
  };
}

export function formatDiagnostics(diagnostics) {
  return JSON.stringify(diagnostics, null, 2);
}
