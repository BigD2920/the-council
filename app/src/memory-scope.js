// Project/scope-isolatie van geheugen (top 5, stap 2).
// Puur (geen IO). Geen lek tussen projecten.

export function normalizeScope(scope) {
  if (scope === null || scope === undefined) return null;
  const s = String(scope).trim();
  return s ? s : null;
}

export function scopeKey(memory) {
  if (!memory || typeof memory !== "object") return null;
  return normalizeScope(memory.scope ?? memory.project ?? memory.projectId);
}

export function inScope(memory, scope) {
  const ms = scopeKey(memory);
  const target = normalizeScope(scope);
  if (ms === null) return true;
  return ms === target;
}

export function filterByScope(memories = [], scope) {
  const list = Array.isArray(memories) ? memories : [];
  const target = normalizeScope(scope);
  return list.filter((m) => {
    const ms = scopeKey(m);
    if (ms === null) return true;
    return ms === target;
  });
}

export function groupByScope(memories = []) {
  const list = Array.isArray(memories) ? memories : [];
  const groups = {};
  for (const m of list) {
    const key = scopeKey(m) || "__global__";
    if (!groups[key]) groups[key] = [];
    groups[key].push(m);
  }
  return groups;
}

export function hasLeak(memories = [], scope) {
  const target = normalizeScope(scope);
  const list = Array.isArray(memories) ? memories : [];
  return list.some((m) => {
    const ms = scopeKey(m);
    if (ms === null) return false;
    return ms !== target;
  });
}

export function isolateMemories(memories = [], scope) {
  return filterByScope(memories, scope);
}
