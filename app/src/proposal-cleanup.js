// Voorkomt en schoont dubbele voorstellen op het Verbeteringen-bord (o.a. dubbele Zetelvoorstellen).

export function proposalKey(p) {
  return String(p?.title || "").trim().replace(/\s+/g, " ").toLowerCase();
}

export function hasOpenProposal(proposals, title) {
  if (!Array.isArray(proposals)) return false;
  const key = String(title || "").trim().replace(/\s+/g, " ").toLowerCase();
  if (!key) return false;
  return proposals.some(p => (p?.status === "Nieuw" || p?.status === "Uitgesteld") && proposalKey(p) === key);
}

/**
 * Verwijdert dubbele identieke open voorstellen en dubbele open Zetelvoorstellen
 * waarvoor al een goedgekeurd voorstel bestaat (of de zetel al door die kandidaat bezet is).
 */
export function dedupeProposals(workspace) {
  if (!workspace || !Array.isArray(workspace.proposals)) return { removed: 0, remaining: 0 };
  const before = workspace.proposals.length;

  // Welke Zetelvoorstel-titels zijn al goedgekeurd of al daadwerkelijk op de zetel geplaatst?
  const settledSeatTitles = new Set();
  for (const p of workspace.proposals) {
    if (String(p?.title || "").startsWith("Zetelvoorstel:") && p?.status === "Goedgekeurd") {
      settledSeatTitles.add(proposalKey(p));
    }
  }
  if (Array.isArray(workspace.seats) && Array.isArray(workspace.candidates)) {
    for (const s of workspace.seats) {
      if (!s?.candidateId) continue;
      const cand = workspace.candidates.find(c => c.id === s.candidateId);
      if (cand && s.label) {
        settledSeatTitles.add(`zetelvoorstel: ${String(cand.name || "").trim().toLowerCase()} → ${String(s.label || "").trim().toLowerCase()}`);
      }
    }
  }

  const seenOpen = new Set();
  const seenHandled = new Set();
  const kept = [];

  for (const p of workspace.proposals) {
    if (!p || typeof p !== "object") continue;
    const key = proposalKey(p);
    const status = String(p.status || "Nieuw");
    const isOpen = status === "Nieuw" || status === "Uitgesteld";

    if (isOpen && key && settledSeatTitles.has(key)) {
      continue; // Zetel is al goedgekeurd/bezet: verwijder overtollige open kopieën.
    }
    if (isOpen && key) {
      if (seenOpen.has(key)) continue;
      seenOpen.add(key);
    } else if (!isOpen && key) {
      const handledKey = `${status.toLowerCase()}|${key}`;
      if (seenHandled.has(handledKey)) continue;
      seenHandled.add(handledKey);
    }
    kept.push(p);
  }

  workspace.proposals = kept;
  return { removed: before - kept.length, remaining: kept.length };
}

/** Verwijdert afgewezen/verlopen voorstellen en ontdubbelt de rest. */
export function clearHandledProposals(workspace) {
  if (!workspace || !Array.isArray(workspace.proposals)) return { removed: 0, remaining: 0 };
  const before = workspace.proposals.length;
  dedupeProposals(workspace);
  workspace.proposals = workspace.proposals.filter(p => p?.status === "Nieuw" || p?.status === "Uitgesteld" || p?.status === "Goedgekeurd");
  return { removed: before - workspace.proposals.length, remaining: workspace.proposals.length };
}

/** Wijst alle openstaande 'Nieuw' voorstellen in één klik af (voor snelle opschoning). */
export function rejectAllOpenProposals(workspace) {
  if (!workspace || !Array.isArray(workspace.proposals)) return 0;
  let count = 0;
  for (const p of workspace.proposals) {
    if (p?.status === "Nieuw") {
      p.status = "Afgewezen";
      count++;
    }
  }
  return count;
}
