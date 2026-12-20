// "\"Team\" als collega's" (verbeterplan 2): groepeert taken per eigenaar (AI-rol
// of mens), toont status en berekent een \"wie is bezig\"-samenvatting. Puur
// (geen DOM).

const OWNER_ROLES = new Set(["Voorzitter", "Bouwer", "Tester", "Criticus", "Eigenaar"]);

function ownerOf(task) {
  if (!task || typeof task !== "object") return "Onbekend";
  // Expliciete owner/role veld
  if (task.owner) return String(task.owner).trim() || "Onbekend";
  if (task.role) return String(task.role).trim() || "Onbekend";
  // Haal rol uit tekst "Naam (Rol)"
  const text = String(task.text || task.title || task.name || "").trim();
  const m = text.match(/\(([^)]+)\)\s*$/);
  if (m) return m[1].trim();
  return "Eigenaar";
}

function stateOf(task) {
  return String(task?.state || task?.status || "nieuw").trim();
}

function isActive(state) {
  return state === "bezig" || state === "plannen" || state === "overdracht";
}

/**
 * Groepeert taken per eigenaar.
 * Retourneert een object { eigenaar: [taken] }.
 */
export function groupTasksByOwner(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  const groups = {};
  for (const t of list) {
    const o = ownerOf(t);
    if (!groups[o]) groups[o] = [];
    groups[o].push(t);
  }
  return groups;
}

/**
 * Berekent een samenvatting per eigenaar: aantal taken per status + actief?
 */
export function teamSummary(tasks) {
  const groups = groupTasksByOwner(tasks);
  const summary = [];
  for (const [owner, list] of Object.entries(groups)) {
    const counts = { nieuw: 0, bezig: 0, plannen: 0, wacht: 0, goedgekeurd: 0, klaar: 0, fout: 0, gestopt: 0, overdracht: 0 };
    for (const t of list) {
      const s = stateOf(t);
      if (Object.prototype.hasOwnProperty.call(counts, s)) counts[s] += 1;
      else counts[s] = (counts[s] || 0) + 1;
    }
    const active = list.some(t => isActive(stateOf(t)));
    const done = counts.klaar || 0;
    const waiting = counts.wacht || 0;
    summary.push({
      owner,
      total: list.length,
      active,
      done,
      waiting,
      counts,
      // Sorteersleutel: actief eerst, dan aantal taken
      _sortKey: (active ? 0 : 1) * 10000 - list.length,
    });
  }
  // Sorteer op activiteit: actieve eigenaren eerst, dan op aantal taken desc.
  summary.sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    return b.total - a.total;
  });
  // Verwijder interne sleutel
  for (const s of summary) delete s._sortKey;
  return summary;
}

/**
 * Geeft een "wie is bezig"-tekst terug.
 */
export function whoIsBusy(tasks) {
  const summary = teamSummary(tasks);
  const busy = summary.filter(s => s.active);
  if (busy.length === 0) return "Niemand is nu bezig.";
  if (busy.length === 1) return `${busy[0].owner} is bezig.`;
  return busy.map(s => s.owner).join(", ") + " zijn bezig.";
}

/**
 * Elke taak valt in één groep: controleer dat ownerOf altijd een string teruggeeft.
 */
export function ownerFor(task) {
  return ownerOf(task);
}
