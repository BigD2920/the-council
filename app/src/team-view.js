// Fleet board UI — teamweergave (roadmap stap 8, Buffy-deel).
// Puur (geen IO): per lopende taak het team (Voorzitter, Criticus, Verkenner,
// Bouwer, Tester) met icoon, status in gewone woorden, laatste stap.

export const TEAM_ROLES = Object.freeze([
  { id: "voorzitter", label: "Voorzitter", icon: "👑" },
  { id: "criticus", label: "Criticus", icon: "🔍" },
  { id: "verkenner", label: "Verkenner", icon: "🧭" },
  { id: "bouwer", label: "Bouwer", icon: "🛠️" },
  { id: "tester", label: "Tester", icon: "🧪" },
]);

const PLAIN_STATUS = {
  idle: "Wacht",
  running: "Bezig",
  done: "Klaar",
  failed: "Mislukt",
  blocked: "Geblokkeerd",
  waiting: "Wacht op jou",
};

export function statusInPlainWords(status) {
  const s = String(status || "").toLowerCase().trim();
  if (PLAIN_STATUS[s]) return PLAIN_STATUS[s];
  if (s.includes("run") || s.includes("bezig")) return "Bezig";
  if (s.includes("done") || s.includes("klaar")) return "Klaar";
  if (s.includes("fail") || s.includes("mislukt")) return "Mislukt";
  if (s.includes("block") || s.includes("geblok")) return "Geblokkeerd";
  if (s.includes("wait")) return "Wacht";
  return "Onbekend";
}

export function teamView(task) {
  const t = task || {};
  const team = (t.team && typeof t.team === "object") ? t.team : {};
  return TEAM_ROLES.map(r => {
    const member = team[r.id] || {};
    return {
      role: r.label,
      icon: r.icon,
      id: r.id,
      status: statusInPlainWords(member.status),
      lastStep: member.lastStep != null ? String(member.lastStep) : null,
      member: member.name || member.id || null,
    };
  });
}

export function teamSummary(task) {
  const view = teamView(task);
  const active = view.filter(v => v.status === "Bezig").length;
  const done = view.filter(v => v.status === "Klaar").length;
  return { total: view.length, active, done, members: view };
}

export function whoIsBusy(tasks) {
  const list = Array.isArray(tasks) ? tasks : [];
  const active = list.filter(t => !["klaar", "fout", "gestopt", "overdracht"].includes(String(t?.state || "").toLowerCase()));
  if (!active.length) return "Niemand bezig";
  const agents = [...new Set(active.map(t => t?.agent).filter(Boolean))];
  if (agents.length) return agents.join(", ");
  return `${active.length} taak bezig`;
}