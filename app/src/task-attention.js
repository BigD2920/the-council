// "Aandacht bovenaan" (verbeterplan 1): bepaalt welke taken jouw hulp nodig hebben
// (goedkeuring, fout, overdracht), sorteert de lijst zodat die bovenaan staan en
// maakt de aandachtstrook. Puur (geen DOM), zodat de UI en tests hetzelfde gebruiken.

// Volgorde in de lijst: eerst wat jou nodig heeft, dan bezig, dan wachtend, dan klaar.
const CATEGORY_BY_STATE = {
  wacht: "attention",
  fout: "attention",
  overdracht: "attention",
  plannen: "running",
  bezig: "running",
  nieuw: "queued",
  goedgekeurd: "queued",
  klaar: "done",
  gestopt: "stopped",
};
const CATEGORY_RANK = { attention: 0, running: 1, queued: 2, done: 3, stopped: 4 };

export function taskCategory(task) {
  return CATEGORY_BY_STATE[task?.state] || "queued";
}

/** Geeft aan of een taak jouw hulp nodig heeft, en sinds wanneer. */
export function attentionInfo(task) {
  const state = task?.state;
  if (state === "wacht") {
    return { kind: "goedkeuring", icon: "✋", label: "Wacht op jouw goedkeuring", since: Number(task.waitingSince) || 0 };
  }
  if (state === "fout") {
    return { kind: "fout", icon: "⚠️", label: "Mislukt — probeer opnieuw", since: Number(task.finishedAt) || 0 };
  }
  if (state === "overdracht") {
    return { kind: "overdracht", icon: "⏸", label: "Gepauzeerd — hervatten of overdragen", since: Number(task.finishedAt) || 0 };
  }
  return null;
}

/** Stabiele sortering: aandacht eerst, daarna bezig, wachtend, klaar en gestopt. */
export function sortTasksForAttention(tasks) {
  if (!Array.isArray(tasks)) return [];
  return tasks
    .map((task, index) => ({ task, index }))
    .sort((a, b) => {
      const d = CATEGORY_RANK[taskCategory(a.task)] - CATEGORY_RANK[taskCategory(b.task)];
      return d !== 0 ? d : a.index - b.index;
    })
    .map(x => x.task);
}

/** Telt hoeveel taken per soort op jou wachten. */
export function attentionSummary(tasks) {
  const counts = { goedkeuring: 0, fout: 0, overdracht: 0, total: 0 };
  for (const task of Array.isArray(tasks) ? tasks : []) {
    const info = attentionInfo(task);
    if (!info) continue;
    counts[info.kind] += 1;
    counts.total += 1;
  }
  return counts;
}

/** Korte, eerlijke wachttijd: "net", "12 min", "2 u". Leeg als het moment onbekend is. */
export function formatWaiting(since, now = Date.now()) {
  const start = Number(since) || 0;
  if (!start || start > now) return "";
  const minutes = Math.floor((now - start) / 60_000);
  if (minutes < 1) return "net";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} u`;
  return `${Math.floor(hours / 24)} d`;
}

const PLAIN_ESC = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/**
 * De aandachtstrook boven de takenlijst. Geeft "" als er nog geen taken zijn,
 * een rustige regel als niemand wacht, en anders de telling per soort.
 */
export function attentionStrip(tasks, esc = PLAIN_ESC) {
  const list = Array.isArray(tasks) ? tasks : [];
  if (!list.length) return "";
  const s = attentionSummary(list);
  if (!s.total) {
    return `<p class="obs-muted" data-attention="rustig" style="margin:10px 0 0">✔ Geen enkele taak wacht op jou.</p>`;
  }
  const parts = [];
  if (s.goedkeuring) parts.push(`${s.goedkeuring} goedkeuring${s.goedkeuring === 1 ? "" : "en"}`);
  if (s.fout) parts.push(`${s.fout} fout${s.fout === 1 ? "" : "en"}`);
  if (s.overdracht) parts.push(`${s.overdracht} overdracht${s.overdracht === 1 ? "" : "en"}`);
  return `<div data-attention="nodig" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 0;padding:10px 12px;border-radius:10px;background:var(--panel-2);border:1px solid var(--line)">✋ <b>${s.total} ${s.total === 1 ? "taak wacht" : "taken wachten"} op jou</b><span class="obs-muted">${esc(parts.join(" · "))}</span></div>`;
}
