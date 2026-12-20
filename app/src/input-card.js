// "Ik heb je nodig"-kaart (roadmap stap 2 + ui-verbeterplan voorstel 4).
// Puur (geen IO). Bouwt één kaart met vraag in één zin, max 3 antwoordknoppen,
// een bevestigingsknop "Zo is het goed", en optioneel een preview van de actie.
// Zonder antwoord gebeurt er niets (fail-closed).

export const DEFAULT_OK_LABEL = "Zo is het goed";
export const MAX_BUTTONS = 3;
export const MAX_QUESTION_LENGTH = 200;
export const FALLBACK_QUESTION = "Mag ik verder gaan?";

function cleanText(value, max = 400) {
  return String(value || "").trim().slice(0, max);
}

function normalizeButtons(buttons) {
  if (!Array.isArray(buttons)) return [];
  const out = [];
  for (const b of buttons) {
    if (out.length >= MAX_BUTTONS) break;
    let label = "";
    let value = "";
    if (typeof b === "string") {
      label = b.trim();
      value = b.trim();
    } else if (b && typeof b === "object") {
      label = String(b.label || b.text || b.value || "").trim();
      value = String(b.value ?? b.label ?? b.text ?? "").trim();
    }
    if (!label) continue;
    out.push({ label: label.slice(0, 60), value: value.slice(0, 120) });
  }
  return out;
}

function normalizeQuestion(question) {
  const q = cleanText(question, MAX_QUESTION_LENGTH * 2);
  if (!q) return FALLBACK_QUESTION;
  if (q.length > MAX_QUESTION_LENGTH) return FALLBACK_QUESTION;
  const firstSentence = q.split(/(?<=[.!?])\s+/)[0];
  return firstSentence.trim() || FALLBACK_QUESTION;
}

export function buildInputCard({ question = "", buttons = [], okLabel = DEFAULT_OK_LABEL, preview = "", action = null, id = null } = {}) {
  const cardId = id || ("ic-" + Math.random().toString(36).slice(2, 10));
  const normalizedButtons = normalizeButtons(buttons);
  const normalizedQuestion = normalizeQuestion(question);
  const card = {
    id: cardId,
    question: normalizedQuestion,
    buttons: normalizedButtons,
    okLabel: cleanText(okLabel || DEFAULT_OK_LABEL, 40) || DEFAULT_OK_LABEL,
    preview: cleanText(preview, 240),
    action: action && typeof action === "object" ? { ...action } : null,
    answered: false,
    answer: null,
    answeredAt: null,
    canProceed: false,
  };
  return card;
}

export function answerInputCard(card, choice, { now = Date.now() } = {}) {
  if (!card || typeof card !== "object") {
    return { ok: false, error: "Geen kaart." };
  }
  if (card.answered) {
    return { ok: false, error: "Kaart is al beantwoord." };
  }
  const allowed = card.buttons.map(b => b.value);
  if (!allowed.includes(String(choice))) {
    return { ok: false, error: "Antwoord is geen van de getoonde keuzes." };
  }
  card.answered = true;
  card.answer = String(choice);
  card.answeredAt = now;
  card.canProceed = true;
  return { ok: true, answer: card.answer, card };
}

export function confirmInputCard(card, { now = Date.now() } = {}) {
  if (!card || typeof card !== "object") return { ok: false, error: "Geen kaart." };
  if (card.answered) return { ok: false, error: "Kaart is al beantwoord." };
  if (card.buttons.length > 1) {
    return { ok: false, error: "Kies eerst een van de knoppen." };
  }
  if (card.buttons.length === 0) {
    card.answered = true;
    card.answer = "ok";
    card.answeredAt = now;
    card.canProceed = true;
    return { ok: true, answer: card.answer, card };
  }
  return answerInputCard(card, card.buttons[0].value, { now });
}

export function canProceed(card) {
  return !!card && card.answered === true && card.canProceed === true;
}

export function resetInputCard(card) {
  if (!card || typeof card !== "object") return null;
  card.answered = false;
  card.answer = null;
  card.answeredAt = null;
  card.canProceed = false;
  return card;
}

export function inputCardSummary(card) {
  if (!card) return null;
  return {
    id: card.id,
    question: card.question,
    buttonCount: card.buttons.length,
    hasPreview: !!card.preview,
    answered: card.answered,
    answer: card.answer,
    canProceed: card.canProceed,
  };
}

const PLAIN_ESC = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function inputCardHtml(card, esc = PLAIN_ESC) {
  if (!card || typeof card !== "object") return "";
  const buttons = (card.buttons || []).map(b =>
    `<button data-input-choice="${esc(b.value)}" style="margin:4px 4px 4px 0">${esc(b.label)}</button>`
  ).join("");
  const preview = card.preview ? `<div class="obs-muted" style="margin:4px 0;white-space:pre-wrap">${esc(card.preview)}</div>` : "";
  return `<div class="input-card" data-input-card="${esc(card.id)}" style="margin:8px 0;padding:10px;border:1px solid var(--border,#ccc);border-radius:8px">
  <p style="margin:0 0 6px;font-weight:600">${esc(card.question)}</p>
  ${preview}
  <div style="margin:6px 0">${buttons}</div>
  <button class="primary" data-input-confirm="${esc(card.id)}" style="margin-top:6px">${esc(card.okLabel || DEFAULT_OK_LABEL)}</button>
</div>`;
}

export function safeFallback(card) {
  if (!card || typeof card !== "object") {
    return buildInputCard({ question: FALLBACK_QUESTION, buttons: [], okLabel: DEFAULT_OK_LABEL });
  }
  return card;
}