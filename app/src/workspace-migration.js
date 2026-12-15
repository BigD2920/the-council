import { assignLegacyChatToProject } from "./project-chat.js";
import { dedupeProposals } from "./proposal-cleanup.js";

export const CANDIDATE_CATALOG_VERSION = 1;

export const DEFAULT_CANDIDATES = [
  ["Mistral", "Mistral AI", "Europa", "Frankrijk"],
  ["Apertus", "Swiss AI Initiative", "Europa", "Zwitserland"],
  ["Qwen", "Alibaba", "Azië", "China"],
  ["DeepSeek", "DeepSeek", "Azië", "China"],
  ["Kimi", "Moonshot AI", "Azië", "China"],
  ["OpenAI", "OpenAI", "Amerika's", "Verenigde Staten"],
  ["Anthropic", "Anthropic", "Amerika's", "Verenigde Staten"],
  ["Falcon", "TII", "Andere regio's", "VAE"],
  ["YandexGPT", "Yandex", "Andere regio's", "Rusland"],
];

export function createDefaultCandidates() {
  return DEFAULT_CANDIDATES.map((x, i) => ({
    id: "c" + i,
    name: x[0],
    provider: x[1],
    bloc: x[2],
    origin: x[3],
    notes: "Onderzoeks-kandidaat; API, legaliteit, privacy en prestaties nog te verifiëren.",
  }));
}

/**
 * Eenmalige migratie voor bestaande werkruimtes: voegt ontbrekende standaardkandidaten
 * toe zonder duplicaten of overschrijving van bestaande keuzes, en slaat daarna versie 1 op.
 * Geeft { changed, added } terug zodat de caller altijd weet of persist nodig is.
 */
export function migrateDefaultCandidates(workspace) {
  if (!workspace || typeof workspace !== "object") return { changed: false, added: 0 };
  if ((workspace.candidateCatalogVersion || 0) >= CANDIDATE_CATALOG_VERSION) {
    return { changed: false, added: 0 };
  }
  workspace.candidates = Array.isArray(workspace.candidates) ? workspace.candidates : [];
  let added = 0;
  for (const [name, provider, bloc, origin] of DEFAULT_CANDIDATES) {
    const exists = workspace.candidates.some(
      c =>
        String(c?.name || "").toLowerCase() === name.toLowerCase() &&
        String(c?.provider || "").toLowerCase() === provider.toLowerCase()
    );
    if (!exists) {
      workspace.candidates.push({
        id: "seed-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        name,
        provider,
        bloc,
        origin,
        notes: "Onderzoeks-kandidaat; API, legaliteit, privacy en prestaties nog te verifiëren.",
      });
      added++;
    }
  }
  workspace.candidateCatalogVersion = CANDIDATE_CATALOG_VERSION;
  if (added) {
    workspace.activity = Array.isArray(workspace.activity) ? workspace.activity : [];
    workspace.activity.unshift({
      at: new Date().toISOString(),
      text: `${added} standaard-AI-kandidaten automatisch toegevoegd aan de bestaande werkruimte.`,
    });
  }
  return { changed: true, added };
}

/**
 * Past werkruimtemigraties toe na het laden of importeren (SQLite, back-up, sync):
 * 1. Koppelt oude chatberichten zonder projectId eenmalig aan het actieve project.
 * 2. Herstelt eenmalig ontbrekende standaardkandidaten op basis van candidateCatalogVersion.
 * 3. Verwijdert dubbele open/afgehandelde identieke voorstellen (o.a. dubbele Zetelvoorstellen).
 */
export function migrateWorkspaceState(workspace) {
  if (!workspace || typeof workspace !== "object") return { changed: false, legacyScoped: 0, candidatesAdded: 0, proposalsDeduped: 0 };
  workspace.chat = Array.isArray(workspace.chat) ? workspace.chat : [];
  const legacyCount = workspace.activeProjectId
    ? workspace.chat.filter(m => !m?.projectId).length
    : 0;
  if (legacyCount > 0) {
    workspace.chat = assignLegacyChatToProject(workspace.chat, workspace.activeProjectId);
  }
  const cand = migrateDefaultCandidates(workspace);
  const dedup = dedupeProposals(workspace);
  return {
    changed: legacyCount > 0 || cand.changed || dedup.removed > 0,
    legacyScoped: legacyCount,
    candidatesAdded: cand.added,
    proposalsDeduped: dedup.removed,
  };
}
