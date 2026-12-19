// Statusscherm van de raad (eigenaar 2026-12-15: "een status schermpje en de leden activiteit zien met kleurtjes").
import { ensureCouncilPrefs, memberKey, memberLabel } from "./council-round.js";
import { classifyModel } from "./connections.js";

const STATES = {
  ok: { label: "Werkt", cls: "ms-ok" },
  rest: { label: "Rust (limiet)", cls: "ms-rest" },
  fout: { label: "Fout", cls: "ms-err" },
  nieuw: { label: "Nog niet gebruikt", cls: "ms-new" },
};

/** Status van één lid op basis van rustperiodes en de laatste meting. */
export function memberState(data, m, now = Date.now()) {
  const prefs = ensureCouncilPrefs(data);
  const h = prefs.health?.[memberKey(m)];
  if (h && (h.until || 0) > now) return { state: "rest", note: h.last || "" };
  const last = (Array.isArray(data.metrics) ? data.metrics : []).find(x => x.provider === m.provider && x.model === m.model);
  if (!last) return { state: h?.fails ? "fout" : "nieuw", note: h?.last || "" };
  if (last.ok) {
    const ms = typeof last.ms === "number" && Number.isFinite(last.ms) && last.ms >= 0 ? last.ms : NaN;
    const at = typeof last.at === "string" && last.at.trim() ? Date.parse(last.at) : NaN;
    const msText = Number.isFinite(ms) ? `${(ms / 1000).toFixed(1)} s` : "tijd onbekend";
    const atText = Number.isFinite(at) ? new Date(at).toLocaleString("nl-BE") : "datum onbekend";
    return { state: "ok", note: `${msText} · ${atText}` };
  }
  return { state: "fout", note: last.error || "" };
}

export function statusPanel(data, esc) {
  const prefs = ensureCouncilPrefs(data);
  const all = [...prefs.councilMembers.map(m => ({ m, bench: false })), ...prefs.bench.map(m => ({ m, bench: true }))];
  const counts = { ok: 0, rest: 0, fout: 0, nieuw: 0 };
  const tiles = all.map(({ m, bench }) => {
    const s = memberState(data, m); counts[s.state]++;
    const st = STATES[s.state];
    return `<div class="ms-tile ${st.cls}${bench ? " ms-bench" : ""}" title="${esc(s.note)}"><i></i><div><b>${esc(memberLabel(m))}</b><small>${bench ? "Bank · " : "Raad · "}${esc(classifyModel(m.model))} · ${st.label}</small></div></div>`;
  }).join("");
  const chips = Object.entries(counts).map(([k, n]) => `<span class="ms-chip ${STATES[k].cls}"><i></i>${n} ${STATES[k].label.toLowerCase()}</span>`).join("");
  return `<section class="panel ms-panel"><div class="paneltitle"><h3>Status van je raad</h3><div class="ms-chips">${chips}</div></div>
${tiles ? `<div class="ms-grid">${tiles}</div>` : `<p class="obs-muted">Nog geen leden. Ga naar AI-verbindingen → Kandidaten en klik op "Stel mijn raad automatisch samen".</p>`}
<small class="obs-muted">Groen = laatste antwoord gelukt · Oranje = rust na limiet · Rood = laatste poging mislukt · Grijs = nog niet gebruikt. Live wie nu nadenkt zie je in Chat.</small></section>`;
}
