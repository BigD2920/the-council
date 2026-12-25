// Skills voor een Duo-sessie (issue #405). De skills komen uit de map skills/<naam>/SKILL.md van deze repo
// en reizen bij het bouwen mee in de app. Beide AI's krijgen exact dezelfde tekst.
import { loadSkills, resolveSkill } from "./skill-loader.js";

export const MAX_DUO_SKILLS = 3;
/** Samen met de vaste instructie blijft dit ruim onder de grens van 12.000 tekens per bericht. */
export const DUO_SKILL_BUDGET = 3000;
const SHORT_MARK = "\n[… skill ingekort]";

let bundled = [];
try {
  // Vite vervangt deze aanroep bij het bouwen door de bestanden zelf. In Node (tests) bestaat ze niet.
  const files = import.meta.glob("../../skills/*/SKILL.md", { query: "?raw", import: "default", eager: true });
  bundled = loadSkills(Object.values(files).map(text => ({ text }))).skills;
} catch { /* buiten Vite: geen meegebouwde skills */ }

export const repoSkills = () => bundled;

/**
 * Maakt van de gekozen namen één tekst voor beide AI's.
 * Elke skill krijgt een eigen deel van het budget, zodat een lange skill een andere nooit wegdrukt.
 */
export function buildDuoSkills(skills, names) {
  const chosen = [...new Set(Array.isArray(names) ? names : [])].map(n => resolveSkill(skills, n)).filter(Boolean).slice(0, MAX_DUO_SKILLS);
  if (!chosen.length) return { text: "", used: [] };
  const share = Math.floor(DUO_SKILL_BUDGET / chosen.length) - 2;
  const used = [];
  const parts = chosen.map(s => {
    const full = `### ${s.name}\n${s.description}\n${s.body}`.trim();
    const short = full.length > share;
    used.push({ name: s.name, short });
    return short ? full.slice(0, share - SHORT_MARK.length) + SHORT_MARK : full;
  });
  return { text: parts.join("\n\n"), used };
}
