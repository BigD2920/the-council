// Persoonlijk geheugen van de raad (eigenaar 2026-12-14): "al mijn persoonlijke variabelen
// van elk project in de repo, zodat ik niet alles opnieuw moet ingeven, en het moet alles
// bijhouden". Twee bronnen:
//  1. Kennisbestanden: .md/.txt in de map kennis/ van de privé-datarepo the-council-data
//     (bv. kennis/over-mij.md). Opgehaald bij elke synchronisatie (sync_knowledge).
//  2. Automatisch onthouden: na elk antwoord haalt één gratis model hoogstens 3 blijvende
//     feiten uit de vraag van de gebruiker en bewaart ze in Mijn geheugen (categorie "Automatisch").
// Nooit bewaren: wachtwoorden, sleutels, rijksregister- of rekeningnummers (filter hieronder).

const SECRET_PATTERNS = [
  /\b(sk|gsk|ghp|github_pat|xox[bp]|AIza)[-_A-Za-z0-9]{10,}/i,
  /\bBE\d{2}\s?\d{4}\s?\d{4}\s?\d{4}\b/i,          // Belgisch rekeningnummer
  /\b\d{2}[.\s]?\d{2}[.\s]?\d{2}[-\s]?\d{3}[.\s]?\d{2}\b/, // rijksregisternummer
  /\b(wachtwoord|password|pincode|pin)\b\s*[:=]/i,
];

export function looksSecret(text) {
  return SECRET_PATTERNS.some(r => r.test(String(text || "")));
}

/** Kennisbestanden uit de datarepo als context, kort genoeg voor gratis modellen. */
export function knowledgeContext(data, maxChars = 8000) {
  const files = Array.isArray(data.knowledge) ? data.knowledge : [];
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
  return String(s || "").toLowerCase().replace(/[^a-z0-9à-ü]+/g, " ").trim();
}

/** Na een antwoord: feiten uit de vraag halen met het eerste verbonden gratis model. */
export async function rememberFromMessage({ data, question, members, ask, save }) {
  const prefs = data.preferences || {};
  if (prefs.autoRemember === false || (data.profile?.sharing === "none")) return [];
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
