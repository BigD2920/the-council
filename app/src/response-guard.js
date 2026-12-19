// Response Guard (Issue #29): valideert, schoont en controleert AI-antwoorden vóór weergave
// en rangschikt geschikte voorzitters zodat kapotte of onleesbare output (zoals allam-2-7b gibberish)
// nooit als normaal eindantwoord van The Council wordt getoond.

const CONTROL_CHARS = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;
const REPLACEMENT_CHAR = /\uFFFD/;
// Onzichtbare tekens midden in een woord (zero-width, word joiner, BOM) wijzen op corrupte of verborgen tekst.
// Elke letter/cijfer (Unicode, dus ook Cyrillisch, Arabisch, CJK) aan beide kanten;
// emoji-reeksen met ZWJ blijven geldig omdat emoji geen letters zijn.
const HIDDEN_WORD_CHARS = /[\p{L}\p{N}][\u200B-\u200D\u2060\uFEFF]+[\p{L}\p{N}]/u;
const LEAKED_SPECIAL_TOKENS = /<\|(?:im_start|im_end|eot_id|begin_of_text|end_of_text|endoftext|start_header_id|end_header_id|assistant|user|system)\|>/i;
const GLUED_EXOTIC_DASH = /[A-Za-z\u00C0-\u024F][\u2012\u2015\u2043\uFE63][A-Za-z\u00C0-\u024F]/;
const MIXED_SCRIPT_WORD = /(?:[A-Za-z\u00C0-\u024F][\u0400-\u04FF\u0600-\u06FF\u4E00-\u9FFF\u3040-\u30FF\u0E00-\u0E7F]|[\u0400-\u04FF\u0600-\u06FF\u4E00-\u9FFF\u3040-\u30FF\u0E00-\u0E7F][A-Za-z\u00C0-\u024F])/;
const NON_LATIN_SCRIPT = /[\u0400-\u04FF\u0600-\u06FF\u4E00-\u9FFF\u3040-\u30FF\u0E00-\u0E7F]/g;
const LATIN_LETTERS = /[A-Za-z\u00C0-\u024F]/g;

/** Verwijdert fenced codeblocks tijdelijk zodat code-voorbeelden geen taalchecks triggeren. */
function stripCodeBlocks(text) {
  return String(text || "").replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]+`/g, " ");
}

/** Verwijdert <think>...</think> redeneerblokken van reasoning-modellen (DeepSeek-R1, Qwen3). */
export function stripThinkingBlocks(raw) {
  let text = String(raw ?? "");
  let stripped = false;
  if (/<think>/i.test(text)) {
    const cleaned = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    if (cleaned !== text.trim()) {
      stripped = true;
      text = cleaned;
    }
    // Als er een niet-afgesloten <think> overblijft zonder echt antwoord:
    if (/<think>/i.test(text)) {
      const before = text.split(/<think>/i)[0].trim();
      text = before;
      stripped = true;
    }
  }
  return { text, stripped };
}

/** Detecteert ernstige herhalingsloops (bv. vastgelopen decoder). */
function hasRepetitionLoop(text) {
  if (text.length < 60) return false;
  // Zelfde fragment van 10-80 tekens 5x of vaker direct na elkaar
  if (/(.{10,80}?)\1{4,}/s.test(text)) return true;
  // Zelfde woord 8x of vaker direct na elkaar
  if (/\b([A-Za-z\u00C0-\u024F]{2,})\b(?:\s+\1\b){7,}/i.test(text)) return true;
  return false;
}

/**
 * Valideert en schoont een modelantwoord vóór weergave of verdere synthese.
 * Geeft { ok: true, text, warnings, diagnostics } of { ok: false, code, reason, diagnostics }.
 */
export function sanitizeAndValidateResponse(rawText, { question = "" } = {}) {
  const original = String(rawText ?? "");
  const normalized = original.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").normalize("NFC");
  const { text: withoutThink, stripped: strippedThink } = stripThinkingBlocks(normalized);
  const text = withoutThink.trim();
  const warnings = [];
  if (strippedThink) warnings.push("Intern <think>-redeneerblok verwijderd.");

  const diag = {
    inputChars: original.length,
    outputChars: text.length,
    strippedThink,
  };

  if (!text) {
    return {
      ok: false,
      code: strippedThink ? "truncated_think" : "empty",
      reason: strippedThink
        ? "Model bleef hangen in een intern denkblok zonder eindantwoord."
        : "Model gaf een leeg antwoord.",
      diagnostics: diag,
    };
  }

  if (CONTROL_CHARS.test(text)) {
    return {
      ok: false,
      code: "control_chars",
      reason: "Antwoord bevat ongeldige besturingstekens (mogelijk beschadigde stream).",
      diagnostics: diag,
    };
  }

  if (HIDDEN_WORD_CHARS.test(text)) {
    return {
      ok: false,
      code: "hidden_chars",
      reason: "Antwoord bevat onzichtbare tekens midden in woorden (mogelijk corrupte of verborgen tekst).",
      diagnostics: diag,
    };
  }

  if (REPLACEMENT_CHAR.test(text)) {
    return {
      ok: false,
      code: "replacement_char",
      reason: "Antwoord bevat ongeldige UTF-8 tekens (U+FFFD).",
      diagnostics: diag,
    };
  }

  if (LEAKED_SPECIAL_TOKENS.test(text)) {
    return {
      ok: false,
      code: "leaked_tokens",
      reason: "Antwoord bevat ruwe interne modeltokens in plaats van leesbare tekst.",
      diagnostics: diag,
    };
  }

  // Ruwe JSON-envelop van een API in plaats van tekst
  if (/^\s*\{\s*"choices"\s*:\s*\[/.test(text) || /^\s*\{\s*"error"\s*:\s*\{/.test(text)) {
    return {
      ok: false,
      code: "raw_api_json",
      reason: "Model gaf een ruwe API-JSON terug in plaats van een antwoord.",
      diagnostics: diag,
    };
  }

  const prose = stripCodeBlocks(text);

  if (GLUED_EXOTIC_DASH.test(prose)) {
    return {
      ok: false,
      code: "corrupted_text",
      reason: "Antwoord bevat zichtbaar beschadigde woordfragmenten (onleesbare leestekens midden in woorden).",
      diagnostics: diag,
    };
  }

  const questionHasNonLatin = NON_LATIN_SCRIPT.test(String(question || ""));
  NON_LATIN_SCRIPT.lastIndex = 0;

  if (!questionHasNonLatin && MIXED_SCRIPT_WORD.test(prose)) {
    return {
      ok: false,
      code: "mixed_script_corruption",
      reason: "Antwoord bevat vreemde gemengde schriftekens midden in woorden (taalcorruptie).",
      diagnostics: diag,
    };
  }

  if (!questionHasNonLatin) {
    const latinCount = (prose.match(LATIN_LETTERS) || []).length;
    const nonLatinCount = (prose.match(NON_LATIN_SCRIPT) || []).length;
    NON_LATIN_SCRIPT.lastIndex = 0;
    // Als de vraag in Latijns schrift (NL/EN) was en de uitvoer >80% Latijns is maar 4+ verdwaalde vreemde schrifttekens bevat:
    if (latinCount >= 40 && nonLatinCount >= 4 && nonLatinCount / (latinCount + nonLatinCount) < 0.25) {
      return {
        ok: false,
        code: "stray_script_tokens",
        reason: "Antwoord bevat onverwachte vreemde schrifttekens door Nederlandse tekst heen (mogelijk zwak/verkeerd model).",
        diagnostics: diag,
      };
    }
  }

  if (hasRepetitionLoop(prose)) {
    return {
      ok: false,
      code: "repetition_loop",
      reason: "Antwoord zit vast in een herhalingslus.",
      diagnostics: diag,
    };
  }

  return { ok: true, text, warnings, diagnostics: diag };
}

/**
 * Rangschikt raadsleden op geschiktheid als voorzitter (Nederlands + redeneerkwaliteit).
 * Voorkomt dat kleine/niet-Nederlandse modellen zoals allam-2-7b voorzitter worden als sterkere modellen klaarstaan.
 */
export function chairPriority(member) {
  if (!member) return -100;
  if (member.kind === "cli" && member.tool === "claude") return 100;
  const id = String(member.model || "").toLowerCase();
  if (/allam|jais|sarvam|exaone|playai|orpheus|guard|safeguard/i.test(id)) return 5;
  if (/gemini-2\.5-pro|claude-3\.7|claude-sonnet-4|claude-opus/i.test(id)) return 95;
  if (/gemini-2\.5-flash|gemini-2\.0-flash|gemini-flash-latest|gemini-pro-latest/i.test(id)) return 88;
  if (/deepseek-v3|deepseek-r1|deepseek-chat/i.test(id)) return 84;
  if (/qwen3-235b|qwen-2\.5-72b|qwen2\.5-72b|qwen3-32b|qwq-32b/i.test(id)) return 82;
  if (/llama-3\.3-70b|llama-3\.1-70b|llama-4-maverick|llama-4-scout/i.test(id)) return 78;
  if (/mistral-large|mistral-medium|mistral-small-3|mistral-small-latest/i.test(id)) return 76;
  if (/gpt-oss-120b|kimi|glm-4/i.test(id)) return 74;
  if (/32b|70b|72b|120b|235b|405b/i.test(id)) return 70;
  if (/24b|27b|30b/i.test(id)) return 62;
  if (/12b|14b|17b/i.test(id)) return 52;
  if (/7b|8b|9b/i.test(id)) return 32;
  if (/1b|2b|3b|4b/i.test(id)) return 18;
  return 45;
}
