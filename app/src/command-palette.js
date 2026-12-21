// Commandopalet (Ctrl+K): snel naar een pagina of actie.
// Het matchen is puur en getest; het palet zelf hangt aan de bestaande router.

/** Scoort hoe goed een commando bij de zoektekst past (0 = niet). */
function scoreCommand(command, query) {
  const label = String(command?.label || "").toLowerCase();
  const q = String(query || "").trim().toLowerCase();
  if (!label || !q) return 0;
  if (label === q) return 100;
  if (label.startsWith(q)) return 80;
  if (label.includes(q)) return 60;
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 1 && words.every(w => label.includes(w))) return 40;
  const initials = label.split(/[^a-z0-9]+/).filter(Boolean).map(w => w[0]).join("");
  if (initials.startsWith(q)) return 20;
  return 0;
}

/** Geeft de best passende commando's, maximaal `limit`. Leeg zoeken toont de eerste commando's. */
export function matchCommands(commands = [], query = "", limit = 12) {
  const list = Array.isArray(commands) ? commands.filter(c => c && c.label) : [];
  const q = String(query || "").trim().toLowerCase();
  if (!q) return list.slice(0, limit);
  return list
    .map(command => ({ command, score: scoreCommand(command, q) }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || String(a.command.label).localeCompare(String(b.command.label)))
    .slice(0, limit)
    .map(item => item.command);
}

/** Houdt de gekozen index binnen de lijst (bv. na het typen). */
export function clampIndex(index, length) {
  if (!length) return 0;
  const n = Number(index) || 0;
  return Math.max(0, Math.min(length - 1, n));
}
