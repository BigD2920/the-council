// Skills-tab (roadmap stap 10, aansluiting op skill-loader.js en PR #257).
// Bepaalt welke skills in de tab getoond worden en in welke vorm (progressief
// laden: niveau 1 = naam + beschrijving, niveau 2/3 = volledige instructies).
// Puur (geen IO), zodat UI en tests hetzelfde gebruiken.

import { skillSummary, skillFull, matchSkills } from "./skill-loader.js";

export const VIEW_LEVELS = Object.freeze({
  SUMMARY: "summary",   // niveau 1: naam + beschrijving
  FULL: "full",         // niveau 2/3: volledige instructies
});

export function listSkills(skills, { query = "", level = VIEW_LEVELS.SUMMARY } = {}) {
  const arr = Array.isArray(skills) ? skills : [];
  const matched = query ? matchSkills(arr, query) : arr.map(skillSummary);
  if (level === VIEW_LEVELS.FULL) {
    const names = new Set(matched.map(s => s?.name));
    return arr
      .filter(s => (query ? names.has(s.name) : true))
      .map(skillFull);
  }
  return matched;
}

export function skillCard(skill, { level = VIEW_LEVELS.SUMMARY } = {}) {
  if (!skill) return null;
  if (level === VIEW_LEVELS.FULL) {
    return {
      name: skill.name,
      description: skill.description,
      source: skill.source,
      version: skill.version ?? null,
      compatibility: skill.compatibility ?? null,
      body: skill.body ?? "",
      level: VIEW_LEVELS.FULL,
    };
  }
  return {
    name: skill.name,
    description: skill.description,
    source: skill.source,
    version: skill.version ?? null,
    level: VIEW_LEVELS.SUMMARY,
  };
}

export function toggleLevel(current) {
  return current === VIEW_LEVELS.FULL ? VIEW_LEVELS.SUMMARY : VIEW_LEVELS.FULL;
}

export function emptyState(skills) {
  const arr = Array.isArray(skills) ? skills : [];
  if (arr.length === 0) {
    return { empty: true, message: "Nog geen skills. Voeg een SKILL.md toe in skills/<naam>/." };
  }
  return { empty: false, message: "" };
}

export function groupBySource(skills) {
  const arr = Array.isArray(skills) ? skills : [];
  const groups = { repo: [], personal: [] };
  for (const s of arr) {
    if (s?.source === "personal") groups.personal.push(s);
    else groups.repo.push(s);
  }
  return groups;
}

export function sourceLabel(source) {
  return source === "personal" ? "Persoonlijk" : "Repo";
}
