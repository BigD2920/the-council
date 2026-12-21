// Zoeken in geheugen (top 5, stap 2).
// Puur (geen IO). Substring-match + tag-filter.

export function normalizeQuery(q) {
  return String(q || "").trim().toLowerCase();
}

export function matchesText(memory, query) {
  const q = normalizeQuery(query);
  if (!q) return true;
  const text = String(memory?.text || memory?.content || memory?.claim || "").toLowerCase();
  const tags = Array.isArray(memory?.tags) ? memory.tags.join(" ").toLowerCase() : "";
  return text.includes(q) || tags.includes(q);
}

export function matchesTags(memory, tags) {
  if (!Array.isArray(tags) || tags.length === 0) return true;
  const mt = Array.isArray(memory?.tags) ? memory.tags.map((t) => String(t).toLowerCase()) : [];
  return tags.every((t) => mt.includes(String(t).toLowerCase()));
}

export function searchMemories(memories = [], { query = "", tags = [], scope = null, limit = 50 } = {}) {
  const list = Array.isArray(memories) ? memories : [];
  const q = normalizeQuery(query);
  const filtered = list.filter((m) => {
    if (!matchesText(m, q)) return false;
    if (!matchesTags(m, tags)) return false;
    return true;
  });
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 50;
  return filtered.slice(0, safeLimit);
}

export function highlightMatches(text, query) {
  const q = normalizeQuery(query);
  const t = String(text || "");
  if (!q) return t;
  const idx = t.toLowerCase().indexOf(q);
  if (idx === -1) return t;
  return t.slice(0, idx) + "<<" + t.slice(idx, idx + q.length) + ">>" + t.slice(idx + q.length);
}

export function searchSummary(memories = [], opts = {}) {
  const res = searchMemories(memories, opts);
  return {
    total: Array.isArray(memories) ? memories.length : 0,
    matched: res.length,
    query: normalizeQuery(opts?.query || ""),
    tags: Array.isArray(opts?.tags) ? opts.tags : [],
  };
}
