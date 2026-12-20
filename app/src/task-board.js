// Takenbord met kolommen (verbeterplan 3): groepeert taken per status in
// kanban-achtige kolommen en berekent een samenvatting per kolom. Puur
// (geen DOM), zodat UI en tests hetzelfde gebruiken.

const COLUMN_ORDER = ["nieuw", "goedgekeurd", "bezig", "plannen", "wacht", "klaar", "fout", "gestopt", "overdracht"];

function stateOf(task) {
  return String(task?.state || task?.status || "nieuw").trim();
}

/**
 * Groepeert taken per status in bord-kolommen.
 * Retourneert { columns: [{ label, count, key, tasks[] }] }.
 */
export function boardSummary(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  const byState = {};
  for (const t of list) {
    const s = stateOf(t);
    if (!byState[s]) byState[s] = [];
    byState[s].push(t);
  }
  const columns = COLUMN_ORDER.filter(key => byState[key] && byState[key].length > 0).map(key => ({
    key,
    label: key.charAt(0).toUpperCase() + key.slice(1),
    count: byState[key].length,
    tasks: byState[key],
  }));
  // Voeg lege kolommen toe voor consistente weergave
  for (const key of COLUMN_ORDER) {
    if (!columns.find(c => c.key === key)) {
      columns.push({ key, label: key.charAt(0).toUpperCase() + key.slice(1), count: 0, tasks: [] });
    }
  }
  // Onbekende statussen mogen niet stil verdwijnen: toon ze als eigen kolom.
  for (const key of Object.keys(byState)) {
    if (!columns.find(c => c.key === key)) {
      columns.push({ key, label: key, count: byState[key].length, tasks: byState[key] });
    }
  }
  return { columns };
}

/**
 * Berekent hoeveel taken in een specifieke kolom/status zitten.
 */
export function countByState(tasks, state) {
  const list = Array.isArray(tasks) ? tasks : [];
  return list.filter(t => stateOf(t) === state).length;
}

/**
 * Berekent het totale aantal taken.
 */
export function totalTasks(tasks) {
  return Array.isArray(tasks) ? tasks.length : 0;
}
