// Persoonlijk geheugen van de raad (eigenaar 2026-12-14): "al mijn persoonlijke variabelen
// van elk project in de repo, zodat ik niet alles opnieuw moet ingeven, en het moet alles
// bijhouden". Twee bronnen:
//  1. Kennisbestanden: .md/.txt in de map kennis/ van de privé-datarepo the-council-data
//     (bv. kennis/over-mij.md). Opgehaald bij elke synchronisatie (sync_knowledge).
//  2. Automatisch onthouden: na elk antwoord haalt één gratis model hoogstens 3 blijvende
//     feiten uit de vraag van de gebruiker en bewaart ze in Mijn geheugen (categorie "Automatisch").
// Nooit bewaren: wachtwoorden, sleutels, rijksregister- of rekeningnummers (filter hieronder).

const SECRET_PATTERNS = [
  /\b(sk|gsk|ghp|github_pat|xox[bp]|AIza|hf_)[-_A-Za-z0-9]{10,}/i,
  /\bBE\d{2}\s?\d{4}\s?\d{4}\s?\d{4}\b/i,          // Belgisch rekeningnummer
  /\b[A-Z]{2}\d{2}\s?[A-Z0-9]{4}(?:\s?[A-Z0-9]{4}){2,5}\b/, // algemeen IBAN
  /\b\d{2}[.\s]?\d{2}[.\s]?\d{2}[-\s]?\d{3}[.\s]?\d{2}\b/, // rijksregisternummer
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{8,}\b/, // JWT
  /\b(wachtwoord|password|pincode|pin|secret|api[_-]?key|token)\b\s*[:=]\s*\S+/i,
];

/** Test-fixture / demo-waarden die eruitzien als geheimen maar veilig zijn (bijv. voorbeelden in unit-tests en documentatie). */
export const SECRET_ALLOWLIST = [
  /^gsk_[a-z0-9]{10,}$/i,
  /^BE\d{2}\s?\d{4}\s?\d{4}\s?\d{4}$/i,
  /^-----BEGIN [A-Z ]*PRIVATE KEY-----$/,
  /^eyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{8,}$/,
  /^(wachtwoord|password|pincode|pin|secret|api[_-]?key|token)\s*[:=]\s*(demo|example|test|voorbeeld|placeholder|xxxx|your-key-here)$/i,
];

export function isAllowedSecret(text) {
  const t = String(text || "").trim();
  return SECRET_ALLOWLIST.some(r => r.test(t));
}

export function looksSecret(text, allowlist = SECRET_ALLOWLIST) {
  const t = String(text || "");
  if (allowlist && isAllowedSecret(t)) return false;
  return SECRET_PATTERNS.some(r => r.test(t));
}

/** Kennisbestanden uit de datarepo + optioneel per-project kennis, kort genoeg voor gratis modellen. */
export function knowledgeContext(data, project = null, maxChars = 8000) {
  const files = [];
  const seen = new Set();
  const add = (f) => {
    if (!f || !f.name) return;
    if (seen.has(f.name)) return;
    seen.add(f.name);
    files.push(f);
  };
  for (const f of Array.isArray(data.knowledge) ? data.knowledge : []) add(f);
  if (project && Array.isArray(project.knowledge)) for (const f of project.knowledge) add(f);
  let out = "", left = maxChars;
  for (const f of files) {
    if (left <= 200) break;
    const part = `--- ${f.name} ---\n${String(f.text || "").trim()}\n`;
    out += part.length > left ? part.slice(0, left) + "\n[…ingekort]\n" : part;
    left -= Math.min(part.length, left);
  }
  return out.trim();
}

export const EXTRACT_PROMPT = `Je helpt een persoonlijke assistent onthouden wat blijvend waar is over de gebruiker.
Lees ALLEEN het bericht van de gebruiker hieronder. Geef hoogstens 3 nieuwe, blijvende feiten
(woonplaats, werk, inkomen, studie, gezondheid, gezin, huisdieren, doelen, voorkeuren, planning).
Eén feit per regel, beginnend met "- ", in het Nederlands, kort. Geen vragen, geen tijdelijke dingen,
geen wachtwoorden of nummers. Staat er niets blijvends in, antwoord dan exact: GEEN`;

/** Haalt feitregels uit het modelantwoord; laat dubbels en geheimen weg. */
export function parseFacts(reply, existing = []) {
  const text = String(reply || "").trim();
  if (!text || /^GEEN\b/i.test(text)) return [];
  const known = new Set(existing.map(m => norm(m.text)));
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*[-•*]\s+(.{4,240})$/);
    if (!m) continue;
    const fact = m[1].trim();
    if (looksSecret(fact) || known.has(norm(fact))) continue;
    known.add(norm(fact));
    out.push(fact);
    if (out.length >= 3) break;
  }
  return out;
}

function norm(s) {
  return String(s || "").normalize("NFKD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** Verwijdert genormaliseerde duplicaten en eventuele per ongeluk opgeslagen geheimen uit het geheugen. */
export function deduplicateMemories(memory = []) {
  const seen = new Map();
  for (const item of Array.isArray(memory) ? memory : []) {
    if (!item || typeof item !== "object") continue;
    const text = String(item.text || "").trim();
    if (!text || looksSecret(text)) continue;
    const key = norm(text);
    if (!key) continue;
    const prev = seen.get(key);
    if (!prev || (item.pinned && !prev.pinned) || text.length > String(prev.text || "").length) {
      seen.set(key, { ...item, text });
    }
  }
  return [...seen.values()];
}

/** Lokale zoek- en categoriefilter voor Mijn geheugen (€0). */
export function searchMemories(memory = [], query = "", category = "") {
  const q = norm(query);
  const cat = String(category || "").trim().toLowerCase();
  return (Array.isArray(memory) ? memory : []).filter(item => {
    if (!item || typeof item !== "object" || !item.text) return false;
    if (cat && String(item.category || "").toLowerCase() !== cat) return false;
    if (!q) return true;
    const hay = norm(`${item.text} ${item.category || ""}`);
    return q.split(" ").every(term => hay.includes(term));
  });
}

/**
 * Slimme geheugen-selectie voor een specifieke vraag (€0 lokaal):
 * kiest vastgezette feiten + de meest relevante feiten op trefwoordoverlap binnen het tekenbudget,
 * en filtert altijd op geheimen via looksSecret.
 */
export function rankRelevantMemories(memory = [], question = "", { maxItems = 12, maxChars = 1800 } = {}) {
  const clean = deduplicateMemories(memory);
  if (!clean.length) return [];
  const qTerms = [...new Set(norm(question).split(" ").filter(t => t.length >= 2))];
  const scored = clean.map((item, idx) => {
    const textNorm = norm(`${item.text} ${item.category || ""}`);
    let score = item.pinned ? 10 : 0;
    for (const t of qTerms) {
      if (textNorm.includes(t)) score += 3;
    }
    // Recente feiten (vooraan in de lijst) krijgen een kleine voorsprong bij gelijke score.
    score += Math.max(0, 1 - idx * 0.01);
    return { item, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const picked = [];
  let used = 0;
  for (const { item } of scored) {
    if (picked.length >= maxItems) break;
    const len = String(item.text).length + 4;
    // The budget is a hard ceiling: an oversized first (even pinned) item is skipped too.
    if (used + len > maxChars) continue;
    picked.push(item);
    used += len;
  }
  return picked;
}

export function memorySharingAllowed(data, memoryConsent = false) {
  const sharing = data?.profile?.sharing || "ask";
  if (sharing === "none") return false;
  if (sharing === "relevant") return true;
  return memoryConsent === true;
}

export function memoryConsentFor(data, confirmFn) {
  const sharing = data?.profile?.sharing || "ask";
  if (sharing === "none") return false;
  if (sharing === "relevant") return true;
  return typeof confirmFn === "function" && confirmFn("Mag de raad je profiel, herinneringen en deze vraag gebruiken om blijvende feiten op te slaan? (Zet 'Standaard delen' op 'Relevante profielvelden delen' om dit niet meer te vragen.)") === true;
}

/** Na een antwoord: feiten uit de vraag halen met het eerste verbonden gratis model. */
export async function rememberFromMessage({ data, question, members, ask, save, memoryConsent = false }) {
  const prefs = data.preferences || {};
  if (prefs.autoRemember === false) return [];
  if (!memorySharingAllowed(data, memoryConsent)) return [];
  if (!question || question.length < 12 || looksSecret(question)) return [];
  const member = (members || []).find(m => m.kind !== "cli");
  if (!member) return [];
  try {
    const reply = await ask(member, [
      { role: "system", content: EXTRACT_PROMPT },
      { role: "user", content: String(question).slice(0, 4000) },
    ]);
    const facts = parseFacts(typeof reply === "string" ? reply : reply?.text, data.memory || []);
    const day = new Date().toLocaleDateString("nl-BE");
    for (const f of facts.reverse()) data.memory.unshift({ text: f, category: "Automatisch", at: day });
    if (facts.length) save();
    return facts;
  } catch {
    return [];
  }
}
