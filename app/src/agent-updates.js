// Agent-updatecentrum: toont lokale AI-programma's met een nieuwere versie
// als een paneel ("X agent-updates") met per agent Bijwerken en Alles bijwerken.
// Puur en testbaar. Updates draaien alleen als vaste, allowlisted opdracht na een klik;
// nooit als vrije shell-opdracht uit modeltekst.

export const AGENT_CATALOG = [
  {
    id: "claude",
    name: "Claude Code",
    command: "claude",
    packageName: "@anthropic-ai/claude-code",
    updateCommand: "npm install -g @anthropic-ai/claude-code@latest",
    source: "npm",
  },
  {
    id: "gemini",
    name: "Gemini CLI",
    command: "gemini",
    packageName: "@google/gemini-cli",
    updateCommand: "npm install -g @google/gemini-cli@latest",
    source: "npm",
  },
];

export const ALLOWED_UPDATE_COMMANDS = AGENT_CATALOG.map(agent => agent.updateCommand).filter(Boolean);

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

/** "v2.6.6" of "2.6.6 (build 1)" -> [2, 6, 6]; ongeldig -> null. */
export function parseVersion(value) {
  const match = String(value ?? "").trim().match(/^v?(\d+)\.(\d+)(?:\.(\d+))?/i);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3] || 0)];
}

export function formatVersion(parts) {
  if (!Array.isArray(parts) || parts.length < 2) return "";
  return [parts[0], parts[1], parts[2] ?? 0].join(".");
}

/** Geeft -1, 0 of 1; null als één van de versies ongeldig is. */
export function compareVersions(a, b) {
  const left = Array.isArray(a) ? a : parseVersion(a);
  const right = Array.isArray(b) ? b : parseVersion(b);
  if (!left || !right) return null;
  for (let i = 0; i < 3; i += 1) {
    const x = Number(left[i] || 0);
    const y = Number(right[i] || 0);
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/** Haalt de eerste versie uit de uitvoer van bijv. `claude --version`. */
export function parseVersionOutput(output) {
  const match = String(output ?? "").match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return "";
  return formatVersion([Number(match[1]), Number(match[2]), Number(match[3] || 0)]);
}

export function updateCommandFor(id) {
  const agent = AGENT_CATALOG.find(item => item.id === String(id || "").trim());
  return agent ? agent.updateCommand : null;
}

/** Normaliseert één agent: huidige/nieuwste versie, status en of bijwerken kan. */
export function normalizeAgent(input = {}) {
  const id = String(input.id ?? "").trim();
  const known = AGENT_CATALOG.find(item => item.id === id);
  const rawCurrent = String(input.current ?? "").trim();
  const rawLatest = String(input.latest ?? "").trim();
  const currentParts = parseVersion(rawCurrent);
  const latestParts = parseVersion(rawLatest);
  const cmp = compareVersions(currentParts, latestParts);
  const status = cmp === null ? "unknown" : cmp < 0 ? "update" : "current";
  const hasUpdate = status === "update";
  const updateCommand = known ? known.updateCommand : null;
  return {
    id,
    name: String(input.name || known?.name || id || "Onbekende agent"),
    command: known?.command || "",
    current: currentParts ? formatVersion(currentParts) : rawCurrent,
    latest: latestParts ? formatVersion(latestParts) : rawLatest,
    status,
    hasUpdate,
    updateCommand,
    canUpdate: hasUpdate && Boolean(updateCommand),
  };
}

export function normalizeAgents(agents) {
  return (Array.isArray(agents) ? agents : []).map(normalizeAgent);
}

/** Alleen agents met een nieuwere versie. */
export function listAgentUpdates(agents) {
  return normalizeAgents(agents).filter(agent => agent.hasUpdate);
}

/** Volgorde voor "Alles bijwerken": alleen agents met een update en een vaste opdracht. */
export function updatePlan(agents) {
  return normalizeAgents(agents).filter(agent => agent.canUpdate).map(agent => agent.id);
}

/**
 * Paneel zoals "5 agent updates": kop met teller, per rij naam, oude → nieuwe versie
 * en Bijwerken, plus Alles bijwerken. Geeft "" terug als er niets bij te werken is.
 */
export function agentUpdatesView({ agents = [], busyId = "", esc = escapeHtml } = {}) {
  const updates = listAgentUpdates(agents);
  const count = updates.length;
  if (count === 0) return "";
  const busy = Boolean(busyId);
  const title = count === 1 ? "1 agent-update" : `${count} agent-updates`;
  const rows = updates.map(agent => {
    const id = esc(agent.id);
    const isBusy = busy && String(busyId) === agent.id;
    const canClick = agent.canUpdate && !busy;
    const label = isBusy ? "Bezig…" : agent.canUpdate ? "Bijwerken" : "Open nieuws";
    return `<li class="agent-update-row" data-agent-row="${id}">`
      + `<span class="agent-update-name">${esc(agent.name)}</span>`
      + `<span class="agent-update-versions">v${esc(agent.current)} → v${esc(agent.latest)}</span>`
      + `<button type="button" class="primary" data-agent-update="${id}"${canClick ? "" : " disabled"}>${esc(label)}</button>`
      + `</li>`;
  }).join("");
  return `<section class="agent-updates" data-agent-updates aria-label="Agent-updates">`
    + `<header class="agent-updates-head"><div><h3>${esc(title)}</h3>`
    + `<p>Nieuwere versies brengen foutoplossingen, nieuwe modellen en functies.</p></div>`
    + `<button type="button" data-agent-updates-close aria-label="Sluiten">×</button></header>`
    + `<ul class="agent-updates-list">${rows}</ul>`
    + `<footer class="agent-updates-foot"><button type="button" data-agent-update-all${busy ? " disabled" : ""}>Alles bijwerken</button></footer>`
    + `</section>`;
}
