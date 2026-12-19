// Rekrutering: kandidaten als een strakke lijst met zoekveld, kleine filters en een detailpaneel,
// in dezelfde stijl als de AI-console. Alleen weergave; de acties (zetel, veto, verwijderen)
// blijven de bestaande knoppen met hun bestaande handlers.
import { ensureGovernance, isCandidateVetoed } from "./roster-policy.js";
import { ensureBenchmarks } from "./benchmarks.js";

export const RECRUIT_STATUSES = [
  ["", "Alle statussen"],
  ["beschikbaar", "Beschikbaar"],
  ["in-raad", "In de raad"],
  ["veto", "Veto"],
];

export function candidateStatus(c, isVetoed, isSeated) {
  if (isVetoed(c)) return { id: "veto", label: "veto", tone: "bad" };
  if (isSeated(c)) return { id: "in-raad", label: "in raad", tone: "ok" };
  return { id: "beschikbaar", label: "beschikbaar", tone: "" };
}

/** Filtert op vrije zoektekst, geografisch blok en status. Puur, zodat het los getest kan worden. */
export function filterCandidates(candidates, { query = "", bloc = "", status = "" } = {}, isVetoed = () => false, isSeated = () => false) {
  const q = String(query).trim().toLowerCase();
  return (Array.isArray(candidates) ? candidates : []).filter(c => {
    if (!c) return false;
    if (bloc && c.bloc !== bloc) return false;
    const vetoed = isVetoed(c);
    const seated = isSeated(c);
    if (status === "veto" && !vetoed) return false;
    if (status === "in-raad" && !seated) return false;
    if (status === "beschikbaar" && (vetoed || seated)) return false;
    if (!q) return true;
    return [c.name, c.provider, c.origin, c.bloc, c.notes].some(value => String(value ?? "").toLowerCase().includes(q));
  });
}

const initials = name => String(name || "?").trim().slice(0, 2).toUpperCase();
const seated = (data, c) => (data.seats || []).some(s => s && s.candidateId === c.id);

function context(data) {
  const gov = ensureGovernance(data);
  return {
    gov,
    isVetoed: c => isCandidateVetoed(gov, c),
    isSeated: c => seated(data, c),
  };
}

export function recruitRows(data, state, esc) {
  const { isVetoed, isSeated } = context(data);
  const list = filterCandidates(data.candidates, state, isVetoed, isSeated);
  if (!list.length) return `<div class="empty">Geen AI's gevonden met deze filters.</div>`;
  return list.map(c => {
    const status = candidateStatus(c, isVetoed, isSeated);
    return `<button type="button" class="recruit-row ${state.selected === c.id ? "sel" : ""}" data-cand-select="${esc(c.id)}">
      <span class="recruit-avatar">${esc(initials(c.name))}</span>
      <span class="recruit-name"><b>${esc(c.name)}</b><small>${esc(c.provider)} · ${esc(c.origin)}</small></span>
      <span class="pill">${esc(c.bloc)}</span>
      <span class="pill ${status.tone}">${esc(status.label)}</span>
      <span class="recruit-chevron" aria-hidden="true">›</span>
    </button>`;
  }).join("");
}

export function recruitDetail(data, state, esc) {
  const candidate = (data.candidates || []).find(c => c.id === state.selected);
  if (!candidate) return `<div class="empty">Kies links een AI om details, benchmark en acties te zien.</div>`;
  const { isVetoed, isSeated } = context(data);
  const status = candidateStatus(candidate, isVetoed, isSeated);
  const bench = candidate.benchmarkKey ? ensureBenchmarks(data)[candidate.benchmarkKey] : null;
  return `<div class="ai-detail-head"><span class="recruit-avatar">${esc(initials(candidate.name))}</span><div><h3>${esc(candidate.name)}</h3><small>${esc(candidate.provider)} · ${esc(candidate.origin)}</small></div><span class="pill ${status.tone}">${esc(status.label)}</span></div>
    <div class="chips"><span class="pill">${esc(candidate.bloc)}</span>${bench ? `<span class="pill ${bench.safetyPassed ? "ok" : "bad"}">benchmark ${esc(String(bench.score))}/100</span>` : `<span class="pill">nog geen benchmark</span>`}</div>
    <p class="ai-detail-hint">${esc(candidate.notes || "Geen notities.")}</p>
    <div class="conn-row">
      <button data-nominate="${esc(candidate.id)}" ${isVetoed(candidate) ? "disabled" : ""}>Zetel voorstellen</button>
      <button data-veto="${esc(candidate.id)}">${isVetoed(candidate) ? "Veto opheffen" : "🚫 Veto"}</button>
      <button class="reject" data-remove="${esc(candidate.id)}">Verwijderen</button>
    </div>`;
}

export function recruitFilters(data, state, esc) {
  const blocks = [...new Set((data.candidates || []).map(c => c && c.bloc).filter(Boolean))].sort();
  return `<div class="recruit-bar">
    <input id="search" class="search" placeholder="Zoek AI, provider, land of regio…" value="${esc(state.query)}" aria-label="Zoek kandidaten">
    <select id="recruit-bloc" aria-label="Filter op regio"><option value="">Alle regio's</option>${blocks.map(b => `<option value="${esc(b)}" ${state.bloc === b ? "selected" : ""}>${esc(b)}</option>`).join("")}</select>
    <select id="recruit-status" aria-label="Filter op status">${RECRUIT_STATUSES.map(([value, label]) => `<option value="${value}" ${state.status === value ? "selected" : ""}>${esc(label)}</option>`).join("")}</select>
  </div>`;
}

export function recruitmentConsole(data, state, esc) {
  return `${recruitFilters(data, state, esc)}
  <div class="recruit-console">
    <div class="recruit-list" id="candidates">${recruitRows(data, state, esc)}</div>
    <aside class="recruit-detail" id="recruit-detail">${recruitDetail(data, state, esc)}</aside>
  </div>`;
}
