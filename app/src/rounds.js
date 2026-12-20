// Rondes uit de chat extraheren en per model vergelijken.
// Elke assistant-bericht met een council (antwoorden van leden) is één ronde.

export function extractRounds(chat) {
  if (!Array.isArray(chat)) return [];
  const rounds = [];
  for (const m of chat) {
    if (m?.role !== "assistant" || !Array.isArray(m.council?.answers) || !m.council.answers.length) continue;
    rounds.push({
      at: m.at || "",
      chair: m.council.chair || "",
      answers: m.council.answers.map(a => ({ label: String(a?.label ?? ""), ok: !!a?.ok, ms: Number(a?.ms) || 0 })),
    });
  }
  return rounds;
}

export function compareModels(rounds) {
  const stats = new Map();
  for (const r of rounds || []) {
    for (const a of r.answers || []) {
      let s = stats.get(a.label);
      if (!s) { s = { label: a.label, rounds: 0, ok: 0, failed: 0, totalMs: 0, msCount: 0 }; stats.set(a.label, s); }
      s.rounds += 1;
      if (a.ok) s.ok += 1; else s.failed += 1;
      if (a.ms > 0) { s.totalMs += a.ms; s.msCount += 1; }
    }
  }
  return [...stats.values()]
    .map(s => ({ ...s, successRate: s.rounds ? s.ok / s.rounds : 0, avgMs: s.msCount ? s.totalMs / s.msCount : 0 }))
    .sort((a, b) => b.rounds - a.rounds || b.ok - a.ok);
}

export function roundsPanelHtml(esc, rounds) {
  const cmp = compareModels(rounds);
  if (!rounds.length || !cmp.length) return "";
  const rows = cmp.slice(0, 8).map(s => {
    const pct = Math.round(s.successRate * 100);
    return `<tr><td>${esc(s.label)}</td><td>${s.rounds}</td><td>${s.ok}/${s.failed}</td><td>${pct}%</td><td>${s.avgMs ? (s.avgMs / 1000).toFixed(1) + " s" : "—"}</td></tr>`;
  }).join("");
  return `<section class="rounds-panel panel"><div class="paneltitle"><h3>Rondes &amp; vergelijking per model</h3><span class="pill">${rounds.length} ronde(s)</span></div><table class="rounds-table"><thead><tr><th>Model</th><th>Rondes</th><th>OK / fout</th><th>Succes</th><th>Gem.</th></tr></thead><tbody>${rows}</tbody></table></section>`;
}
