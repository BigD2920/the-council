// Fleet board UI — taakbord (roadmap stap 8, Buffy-deel).
// Puur (geen IO): bepaalt per taak de kolom en telt/groepeert.

export const BOARD_COLUMNS = Object.freeze({
  QUEUE: "queue",
  DOING: "doing",
  WAITING: "waiting",
  REVIEW: "review",
  DONE: "done",
});

const COLUMN_LABELS = {
  [BOARD_COLUMNS.QUEUE]: "Wachtrij",
  [BOARD_COLUMNS.DOING]: "Bezig",
  [BOARD_COLUMNS.WAITING]: "Wacht op jou",
  [BOARD_COLUMNS.REVIEW]: "Review",
  [BOARD_COLUMNS.DONE]: "Klaar",
};

export const COLUMN_LABEL = COLUMN_LABELS;

export function boardColumn(task) {
  const t = task || {};
  const status = String(t.status || t.state || t.column || "").toLowerCase().trim();
  if (["done", "completed", "klaar", "finished", "merged"].includes(status)) return BOARD_COLUMNS.DONE;
  if (["review", "in_review"].includes(status)) return BOARD_COLUMNS.REVIEW;
  if (["waiting", "blocked", "blocked_owner", "awaiting_owner", "waiting_for_input", "wacht", "fout", "overdracht"].includes(status)) return BOARD_COLUMNS.WAITING;
  if (["doing", "in_progress", "running", "live", "active", "started", "bezig", "plannen"].includes(status)) return BOARD_COLUMNS.DOING;
  return BOARD_COLUMNS.QUEUE;
}

export function boardCounts(tasks) {
  const counts = {};
  for (const c of Object.values(BOARD_COLUMNS)) counts[c] = 0;
  for (const t of (Array.isArray(tasks) ? tasks : [])) {
    const col = boardColumn(t);
    counts[col] = (counts[col] || 0) + 1;
  }
  return counts;
}

export function groupByColumn(tasks) {
  const groups = {};
  for (const c of Object.values(BOARD_COLUMNS)) groups[c] = [];
  for (const t of (Array.isArray(tasks) ? tasks : [])) {
    groups[boardColumn(t)].push(t);
  }
  return groups;
}

export function columnLabel(col) {
  return COLUMN_LABELS[col] || col || "Onbekend";
}

export function boardSummary(tasks) {
  const counts = boardCounts(tasks);
  const columns = Object.values(BOARD_COLUMNS).map(col => ({ key: col, label: columnLabel(col), count: counts[col] || 0 }));
  return { columns, total: Array.isArray(tasks) ? tasks.length : 0 };
}