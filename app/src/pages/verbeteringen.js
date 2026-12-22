// Verbeteringen (Improvement Board): de voorstellen tonen en erover beslissen.
// Eigen module sinds 2026-12-22 (kwaliteitsroadmap punt 1), met dezelfde view/bind-afspraak.
import { esc } from "../ui/components.js";
import { formatProposalHandoffBrief } from "../improvement.js";
import { clearHandledProposals, rejectAllOpenProposals } from "../proposal-cleanup.js";

export function proposalList(items){return items.length?items.map(p=>`<article class="proposal"><div><small>${esc(p.source)} · ${esc(p.status)}${p.cost?" · "+esc(p.cost):""}</small><b>${esc(p.title)}</b><p style="white-space:pre-wrap">${esc(p.detail)}</p>${p.critique?`<details class="obs-more"><summary>Kritiek & minderheidsstandpunt</summary><p style="white-space:pre-wrap">${esc(p.critique)}</p></details>`:""}</div>${p.status==="Nieuw"||p.status==="Uitgesteld"?`<div class="actions"><button data-approve="${p.id}">✓ Goedkeuren</button><button data-defer="${p.id}" style="background:#292f40;color:#d6dbe7">⏸ Uitstellen</button><button class="reject" data-reject="${p.id}">✕ Afwijzen</button></div>`:`<div class="actions"><b>${esc(p.status)}</b>${p.status==="Goedgekeurd"?`<button data-copy-brief="${p.id}" style="background:#292f40;color:#d6dbe7">📋 Kopieer PR-brief</button>`:""}</div>`}</article>`).join(""):"<div class='panel muted'>Geen voorstellen.</div>"}

export function verbeteringenView(data) {
  const openCount = data.proposals.filter(p => p.status === "Nieuw").length;
  return `<div class="intro"><div><h2>Improvement Board</h2><p>Voorstellen uit benchmark-vergelijkingen, de Roster Manager en de All-20 verbetercyclus. Geen enkele wijziging wordt zonder jouw beslissing geactiveerd.</p></div><div class="backup-actions">${data.proposals.length?`<button id="proposals-cleanup" title="Verwijdert dubbele, afgewezen en verlopen voorstellen">🧹 Opschonen</button>`:""}${openCount>1?`<button class="reject" id="proposals-reject-all">✕ Alle ${openCount} open afwijzen</button>`:""}<b class="pill">Jij beslist</b></div></div>${proposalList(data.proposals)}<div class="panel"><button class="primary" data-page="Zelf verbeteren">🔄 Start nieuwe Council-verbetercyclus</button></div>`;
}

export function bindVerbeteringen({ getData, decide, save, addLog, rerender }) {
  const data = getData();
  document.querySelectorAll("[data-approve]").forEach(b => b.onclick = () => decide(b.dataset.approve, "approve"));
  document.querySelectorAll("[data-defer]").forEach(b => b.onclick = () => decide(b.dataset.defer, "defer"));
  document.querySelectorAll("[data-reject]").forEach(b => b.onclick = () => decide(b.dataset.reject, "reject"));
  const propCleanup = document.querySelector("#proposals-cleanup");
  if (propCleanup) propCleanup.onclick = () => {
    const r = clearHandledProposals(data);
    addLog(`Verbeteringen opgeschoond (${r.removed} dubbele/afgehandelde verwijderd)`);
    save(); rerender();
  };
  const propRejectAll = document.querySelector("#proposals-reject-all");
  if (propRejectAll) propRejectAll.onclick = () => {
    if (!confirm("Alle openstaande voorstellen op Verbeteringen in één keer afwijzen?")) return;
    const n = rejectAllOpenProposals(data);
    addLog(`${n} open voorstellen afgewezen`);
    save(); rerender();
  };
  document.querySelectorAll("[data-copy-brief]").forEach(b => b.onclick = async () => {
    const p = data.proposals.find(x => x.id === b.dataset.copyBrief);
    if (!p) return;
    const brief = formatProposalHandoffBrief(p);
    try { await navigator.clipboard?.writeText(brief); alert("PR/Issue-brief gekopieerd naar klembord."); }
    catch { prompt("Kopieer deze PR/Issue-brief:", brief); }
  });
}
