// "\"Ik heb je nodig\"-kaart" (verbeterplan 4): bouwt één kaart met de vraag in
// één zin, maximaal drie antwoordknoppen, \"Zo is het goed\", en bij een actie
// een korte preview. Puur (geen DOM).

const PLAIN_ESC = s => String(s ?? "").replace(/[&<>\"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const INPUT_CARD_MAX_QUESTION = 240;
export const INPUT_CARD_MAX_OPTIONS = 3;
export const INPUT_CARD_DEFAULT_ACCEPT = "Zo is het goed";

function truncate(value, max) {
  const s = String(value ?? "").trim();
  if (!s) return "";
  return s.length <= max ? s : s.slice(0, max) + "…";
}

function cleanOption(opt, index) {
  if (!opt || typeof opt !== "object") return null;
  const label = String(opt.label ?? opt.text ?? "").trim();
  if (!label) return null;
  const id = String(opt.id ?? `opt-${index + 1}`).trim() || `opt-${index + 1}`;
  const preview = String(opt.preview ?? opt.description ?? "").trim();
  return { id, label: truncate(label, 120), preview: truncate(preview, 200) };
}

/**
 * Bouwt een input-kaart.
 * @param {object} params
 * @param {string} params.question - de vraag in één zin
 * @param {Array} params.options - max 3 antwoordopties {id, label, preview}
 * @param {string} params.icceptLabel - label voor "Zo is het goed"
 * @param {string} params.preview - korte preview van wat er gebeurt
 * @returns {object} card
 */
export function buildInputCard(params = {}) {
  const { question = "", options = [], acceptLabel = INPUT_CARD_DEFAULT_ACCEPT, preview = "" } = params || {};
  // Vraag: leeg of te lang → veilig terugvallen
  let q = String(question ?? "").trim();
  if (!q) q = "De AI heeft een vraag, maar die is niet goed doorgekomen.";
  if (q.length > INPUT_CARD_MAX_QUESTION) q = q.slice(0, INPUT_CARD_MAX_QUESTION) + "…";

  // Opties: maximaal 3, ongeldige wegfilteren
  const cleaned = [];
  const seen = new Set();
  for (let i = 0; i < (Array.isArray(options) ? options.length : 0) && cleaned.length < INPUT_CARD_MAX_OPTIONS; i++) {
    const c = cleanOption(options[i], i);
    if (!c) continue;
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    cleaned.push(c);
  }

  const accept = String(acceptLabel ?? "").trim() || INPUT_CARD_DEFAULT_ACCEPT;

  return {
    question: q,
    options: cleaned,
    acceptLabel: accept,
    preview: truncate(preview, 200),
    // De getoonde keuzes (ids) — een antwoord moet altijd één hiervan zijn.
    choices: [...cleaned.map(o => o.id), "accept"],
  };
}

/**
 * Valideert een antwoord: het moet één van de getoonde keuzes zijn.
 * Retourneert het antwoord-object of null als ongeldig.
 */
export function parseInputAnswer(card, answerId) {
  if (!card || typeof card !== "object") return null;
  const id = String(answerId ?? "").trim();
  if (!id) return null;
  const choices = Array.isArray(card.choices) ? card.choices : [];
  if (!choices.includes(id)) return null;

  if (id === "accept") {
    return { choice: "accept", label: card.acceptLabel || INPUT_CARD_DEFAULT_ACCEPT };
  }
  const opt = (card.options || []).find(o => o.id === id);
  if (!opt) return null;
  return { choice: opt.id, label: opt.label, preview: opt.preview || "" };
}

/**
 * Rendert de kaart als HTML. Leeg als er geen vraag is.
 */
export function inputCardHtml(card, esc = PLAIN_ESC) {
  if (!card || typeof card !== "object" || !card.question) return "";
  const opts = Array.isArray(card.options) ? card.options : [];
  const btns = opts.map(o => {
    const preview = o.preview ? `<small class="obs-muted" style="display:block;margin-top:2px">${esc(o.preview)}</small>` : "";
    return `<button data-input-choice="${esc(o.id)}" style="margin:4px 4px 4px 0">${esc(o.label)}${preview}</button>`;
  }).join("");
  const acceptBtn = `<button class="primary" data-input-choice="accept" style="margin:4px 4px 4px 0">${esc(card.acceptLabel)}</button>`;
  const previewBlock = card.preview ? `<p class="obs-muted" style="margin:6px 0 0;font-size:0.84rem">📋 ${esc(card.preview)}</p>` : "";
  return `<div class="tk-input-card" style="margin:8px 0 0;padding:12px;border-radius:10px;background:var(--panel-2);border:1px solid var(--line)">
  <p style="margin:0 0 8px"><b>✋ ${esc(card.question)}</b></p>
  ${previewBlock}
  <div style="margin-top:8px">${btns}${acceptBtn}</div>
</div>`;
}

export function inputCardChoices(card) {
  if (!card || typeof card !== "object") return [];
  return Array.isArray(card.choices) ? [...card.choices] : [];
}
