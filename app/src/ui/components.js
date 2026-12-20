// Gedeelde UI-componenten voor The Council.
//
// Afspraak: tekstvelden (label, titel, placeholder, ...) worden hier geëscaped;
// de slots `body`, `actions` en `extra` verwachten al veilige HTML van de aanroeper.
// Zo blijft elk scherm consistent zonder zijn eigen losse HTML te tekenen.

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

const VARIANTS = new Set(["default", "primary", "reject", "ghost", "link"]);

/** Knop: variant default|primary|reject|ghost|link. `attrs` is veilige HTML (id, data-*, disabled). */
export function button({ label, variant = "default", attrs = "", icon = "" } = {}) {
  const kind = VARIANTS.has(variant) ? variant : "default";
  const cls = ["btn", kind === "default" ? "" : kind].filter(Boolean).join(" ");
  return `<button type="button" class="${cls}" ${attrs}>${icon ? `<span aria-hidden="true">${esc(icon)}</span> ` : ""}${esc(label)}</button>`;
}

/** Kaart met optionele titel, tekst en acties. */
export function card({ title = "", text = "", body = "", actions = "", extra = "", className = "" } = {}) {
  return `<article class="card ${esc(className)}">${title ? `<h3>${esc(title)}</h3>` : ""}${text ? `<p>${esc(text)}</p>` : ""}${body}${actions ? `<div class="row">${actions}</div>` : ""}${extra}</article>`;
}

/** Klein label. tone: ok|warn|bad|info of leeg. */
export function pill(label, tone = "") {
  const kind = ["ok", "warn", "bad", "info"].includes(tone) ? tone : "";
  return `<span class="pill ${kind}">${esc(label)}</span>`;
}

/** Invoerveld met label. */
export function field({ label, id, type = "text", value = "", placeholder = "", attrs = "" } = {}) {
  const input = type === "textarea"
    ? `<textarea id="${esc(id)}" placeholder="${esc(placeholder)}" ${attrs}>${esc(value)}</textarea>`
    : `<input id="${esc(id)}" type="${esc(type)}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${attrs}>`;
  return `<div class="field">${label ? `<label for="${esc(id)}">${esc(label)}</label>` : ""}${input}</div>`;
}

/** Lege staat met optionele actie. */
export function emptyState({ title, text = "", action = "" } = {}) {
  return `<div class="empty"><b>${esc(title)}</b>${text ? `<p>${esc(text)}</p>` : ""}${action}</div>`;
}

/** Sectiekop. */
export function section(title, count = null) {
  return `<h3 class="conn-section">${esc(title)}${count !== null ? ` (${Number(count) || 0})` : ""}</h3>`;
}
