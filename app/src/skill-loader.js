// Gedeelde skills (roadmap stap 5): laadt skills in de open Agent Skills-vorm
// (map skills/<naam>/SKILL.md met YAML-frontmatter name + description, daarna
// instructies). Puur (geen bestandssysteem of netwerk), zodat UI en tests het
//zelfde gebruiken. De app leest de bestanden en geeft de teksten door; deze
// module doet het parsen, valideren, selecteren en het progressief laden.

const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function splitFrontmatter(text) {
  const s = String(text ?? "");
  const m = s.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { frontmatter: null, body: s };
  return { frontmatter: m[1], body: m[2] };
}

function parseYamlSimple(yaml) {
  const out = {};
  for (const line of String(yaml ?? "").split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (/^\s/.test(line)) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

export function parseSkill(text, { source = "repo" } = {}) {
  const { frontmatter, body } = splitFrontmatter(text);
  if (frontmatter === null) {
    return { ok: false, error: "geen geldige frontmatter (verwacht --- ... ---)" };
  }
  const fm = parseYamlSimple(frontmatter);
  const name = String(fm.name ?? "").trim();
  const description = String(fm.description ?? "").trim();
  if (!name) return { ok: false, error: "ontbrekend veld: name" };
  if (!NAME_RE.test(name)) return { ok: false, error: "ongeldige naam (kleine letters, cijfers, koppeltekens)" };
  if (!description) return { ok: false, error: "ontbrekend veld: description" };
  const skill = {
    name,
    description,
    version: fm.version ? String(fm.version).trim() : null,
    compatibility: fm.compatibility ? String(fm.compatibility).trim() : null,
    metadata: fm.metadata ? fm.metadata : null,
    body: String(body ?? "").trim(),
    source: source === "personal" ? "personal" : "repo",
  };
  return { ok: true, skill };
}

export function skillSummary(skill) {
  if (!skill) return null;
  return { name: skill.name, description: skill.description, source: skill.source, version: skill.version };
}

export function skillFull(skill) {
  return skill ? { ...skill } : null;
}

export function loadSkills(entries) {
  const skills = [];
  const skipped = [];
  for (const e of Array.isArray(entries) ? entries : []) {
    const source = e?.source === "personal" ? "personal" : "repo";
    const r = parseSkill(e?.text, { source });
    if (r.ok) skills.push(r.skill);
    else skipped.push({ source, error: r.error, preview: String(e?.text ?? "").slice(0, 80) });
  }
  return { skills: dedupeSkills(skills), skipped };
}

export function dedupeSkills(skills) {
  const byName = new Map();
  for (const s of Array.isArray(skills) ? skills : []) {
    const existing = byName.get(s.name);
    if (!existing || (s.source === "repo" && existing.source !== "repo")) {
      byName.set(s.name, s);
    }
  }
  return [...byName.values()];
}

export function resolveSkill(skills, name) {
  const list = Array.isArray(skills) ? skills : [];
  const matches = list.filter(s => s?.name === name);
  if (!matches.length) return null;
  const repo = matches.find(s => s.source === "repo");
  return repo || matches[0];
}

export function matchSkills(skills, query) {
  const list = Array.isArray(skills) ? skills : [];
  const q = String(query ?? "").trim().toLowerCase();
  if (!q) return list.map(skillSummary);
  const words = q.split(/\s+/).filter(Boolean);
  return list
    .filter(s => {
      const hay = `${s.name} ${s.description}`.toLowerCase();
      return words.some(w => hay.includes(w));
    })
    .map(skillSummary);
}

export function skillPromptBlock(skills, query) {
  const matched = matchSkills(skills, query);
  if (!matched.length) return "";
  return `Beschikbare skills:\n${matched.map(s => `- ${s.name}: ${s.description}`).join("\n")}`;
}

export function mergeSkillSources(repoEntries, personalEntries) {
  const { skills: repoSkills } = loadSkills((repoEntries || []).map(e => ({ ...e, source: "repo" })));
  const { skills: personalSkills } = loadSkills((personalEntries || []).map(e => ({ ...e, source: "personal" })));
  return dedupeSkills([...repoSkills, ...personalSkills]);
}
