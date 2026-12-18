// Response guard: detecteert onbruikbare of oncohérente antwoorden van AI-leden
// (bijv. allam-2-7b na quota-uitputting: leesbare maar onzinnige output).
// Gebruikt door council-round.js om slechte antwoorden tegen te houden
// en gezondheidstraffen toe te passen.

const REPEATED_WORD = /\b(\w+)\b(\s+\1\b){3,}/i;      // hetzelfde woord 4+ keer achtereen
const REPEATED_CHAR = /(.)\1{5,}/;                     // hetzelfde teken 6+ keer (aaaaaa)
const GIBBERISH_RATIO = 0.4;                           // max fractie niet-alfabetische tekens
const MIN_MEANINGFUL_WORDS = 2;                        // minstens 2 echte woorden

export function isIncoherent(text, question = "") {
  const t = String(text ?? "").trim();
  if (!t) return { ok: false, code: "empty", reason: "Antwoord is leeg." };

  // Te kort voor een substantiële vraag (behalve ja/nee-vragen).
  const qLen = String(question ?? "").length;
  if (t.split(/\s+/).filter(Boolean).length < MIN_MEANINGFUL_WORDS && qLen > 20) {
    return { ok: false, code: "too_short", reason: "Antwoord is te kort of bevat te weinig inhoud." };
  }

  // Herhaald woord (bijv. "ja ja ja ja" of "nee nee nee nee").
  if (REPEATED_WORD.test(t)) return { ok: false, code: "repeated_word", reason: "Antwoord herhaalt hetzelfde woord te vaak." };

  // Herhaald karakter (bijv. "aaaaaaa" of "?????").
  if (REPEATED_CHAR.test(t)) return { ok: false, code: "repeated_char", reason: "Antwoord bevat herhaalde tekens (gibberish)." };

  // Te veel niet-alfabetische tekens (symbolen, cijfers, leestekens).
  const letterChars = t.replace(/[^\p{L}]/gu, "").length;
  const letterRatio = t.length ? letterChars / t.length : 0;
  if (letterRatio < GIBBERISH_RATIO && t.length > 10) {
    return { ok: false, code: "gibberish", reason: "Antwoord bevat te veel niet-tekstuele tekens." };
  }

  return { ok: true };
}

/** Sanitiseert en valideert een antwoord; gebruikt door council-round.js. */
export function sanitizeAndValidateResponse(raw, { question = "" } = {}) {
  const t = String(raw ?? "").trim();
  const check = isIncoherent(t, question);
  if (!check.ok) return { ok: false, text: "", code: check.code, reason: check.reason, warnings: [] };
  return { ok: true, text: t, warnings: [], code: null, reason: null };
}

/** Eenvoudige kwaliteitsranking voor voorzitter-selectie: Nederlandse/Engelse modellen scoren hoger. */
export function chairPriority(member) {
  if (!member || typeof member !== "object") return 0;
  let score = 0;
  const model = String(member.model ?? "").toLowerCase();
  const provider = String(member.provider ?? "").toLowerCase();
  // Bekende sterke gratis modellen krijgen prioriteit als voorzitter.
  if (/qwen|llama|deepseek|mistral|gemini|claude/.test(model)) score += 10;
  if (/groq|openrouter|gemini/.test(provider)) score += 5;
  // CLI-tools (Claude) zijn goed als voorzitter maar kostbaar, dus lagere prioriteit dan gratis top-modellen.
  if (member.kind === "cli") score -= 5;
  return score;
}
