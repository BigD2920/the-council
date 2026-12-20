// Compacte eindstatus onder een antwoord, met alleen tellers die echt bestaan:
// aantal bevraagde AI's, geldige antwoorden en de gemeten tijd. Geen verzonnen tool-calls.

export function turnStatus(m) {
  if (!m || m.role !== "assistant") return null;
  const c = m.council;
  if (c && Array.isArray(c.answers) && c.answers.length) {
    const total = c.answers.length;
    const ok = c.answers.filter(a => a.ok).length;
    const times = c.answers.map(a => Number(a.ms)).filter(ms => Number.isFinite(ms) && ms > 0);
    const ms = times.reduce((n, x) => n + x, 0);
    const parts = [`${total} AI's`, `${ok}/${total} geldig`];
    if (ms) parts.push(`${(ms / 1000).toFixed(1)} s`);
    if (c.critique) parts.push("kritiek");
    return { ok: ok === total, parts, summary: parts.join(" · ") };
  }
  if (m.agent) {
    const parts = [String(m.agent)];
    if (Array.isArray(m.changedFiles) && m.changedFiles.length) parts.push(`${m.changedFiles.length} bestanden`);
    return { ok: true, parts, summary: parts.join(" · ") };
  }
  return null;
}

export function turnStatusView(m, esc) {
  const s = turnStatus(m);
  if (!s) return "";
  return `<div class="turn-status ${s.ok ? "ok" : "warn"}" title="${esc(s.summary)}"><span aria-hidden="true">${s.ok ? "✓" : "!"}</span> ${s.parts.map(p => esc(p)).join(" · ")}</div>`;
}
