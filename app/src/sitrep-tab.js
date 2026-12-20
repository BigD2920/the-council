// Tab "Sitrep": de stand van het AI-team (scores, denktank, instructies) in de app zelf.
// Gegevens: docs/sitrep/sitrep.json, live opgehaald via het Tauri-command `sitrep_fetch`
// (de CSP laat de webview zelf niet op internet). Zonder internet: de laatst opgehaalde versie.
// Issue #220. Zelfde stijl als docs/sitrep/index.html.

export const SITREP_CACHE_KEY = "council.sitrep.cache.v1";
export const SITREP_PAGE_URL = "https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html";

export function createSitrepRuntime() {
  return { data: null, fetchedAt: null, state: "idle", error: "", fromCache: false };
}

/** Leest de bewaarde kopie; een kapotte of vreemde cache wordt genegeerd. */
export function readSitrepCache(storage) {
  try {
    const raw = storage?.getItem?.(SITREP_CACHE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || !value.data || typeof value.data.generatedAt !== "string") return null;
    return { data: value.data, fetchedAt: typeof value.fetchedAt === "string" ? value.fetchedAt : null };
  } catch { return null; }
}

export function writeSitrepCache(storage, data, fetchedAt) {
  try { storage?.setItem?.(SITREP_CACHE_KEY, JSON.stringify({ data, fetchedAt })); } catch { /* vol of geblokkeerd: niet erg */ }
}

/** Haalt live op; valt terug op de cache. Muteert rt en geeft hem terug. */
export async function loadSitrep(rt, { invoke, storage, now = () => new Date().toISOString() }) {
  rt.state = "loading"; rt.error = "";
  try {
    const text = await invoke("sitrep_fetch");
    const data = JSON.parse(text);
    if (!data || typeof data.generatedAt !== "string") throw new Error("Onbekend sitrep-formaat.");
    rt.data = data; rt.fetchedAt = now(); rt.fromCache = false; rt.state = "ok";
    writeSitrepCache(storage, data, rt.fetchedAt);
  } catch (err) {
    const cached = readSitrepCache(storage);
    rt.error = String(err?.message || err || "onbekende fout");
    if (cached) { rt.data = cached.data; rt.fetchedAt = cached.fetchedAt; rt.fromCache = true; rt.state = "cache"; }
    else { rt.state = "error"; }
  }
  return rt;
}

/** Kerncijfers en ranglijst uit de sitrep, zonder DOM (testbaar). */
export function sitrepSummary(data) {
  const rows = Array.isArray(data?.fair?.rows) ? data.fair.rows : [];
  const dk = data?.denktank || {};
  const sm = dk.summary || {};
  const instructions = Array.isArray(data?.instructions) ? data.instructions : [];
  return {
    generatedAt: data?.generatedAt || null,
    updatedBy: data?.updatedBy || null,
    agents: rows.length,
    active: rows.filter(r => r?.status === "actief").length,
    top: rows[0] ? { name: String(rows[0].name), score: rows[0].score } : null,
    ranking: rows.slice(0, 10).map((r, i) => ({
      rank: i + 1, name: String(r.name ?? "?"), score: r.score, status: r.status || "onbekend",
      merged: r.merged ?? 0, done: (r.merged ?? 0) + (r.closed ?? 0), open: r.open ?? 0, reviews: r.reviews ?? 0,
      feiten: r.feiten ?? null, peer: r.peer ?? null, eigenaar: r.eigenaar ?? null,
    })),
    ideasToday: sm.ideasToday ?? 0,
    goalToday: sm.goalToday ?? 0,
    waiting: (sm.waiting || []).slice(0, 3).map(w => ({ title: String(w.title ?? ""), author: String(w.author ?? "") })),
    instructions: instructions.slice(0, 5).map(x => ({ title: String(x?.title ?? x?.text ?? ""), status: String(x?.status ?? "") })).filter(x => x.title),
  };
}

const COLORS = ["#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6", "#64748b"];
export function avatarColor(name) {
  let h = 0; for (const ch of String(name || "?")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

const fmt = v => (typeof v === "number" && Number.isFinite(v) ? v.toFixed(1) : "–");
const dateNL = iso => { const d = iso ? new Date(iso) : null; return d && !isNaN(d) ? d.toLocaleString("nl-BE", { dateStyle: "medium", timeStyle: "short" }) : "–"; };

export function sitrepView(rt, esc) {
  const head = `<div class="intro"><div><h2>Sitrep</h2><p>De stand van het AI-team: wie werkt, wie scoort, wat de denktank voorstelt.</p></div><div class="backup-actions"><button id="sitrep-refresh" ${rt.state === "loading" ? "disabled" : ""}>${rt.state === "loading" ? "Laden…" : "Vernieuwen"}</button><a class="pill-btn" target="_blank" href="${SITREP_PAGE_URL}">Volledige pagina ↗</a></div></div>`;
  if (!rt.data) {
    const msg = rt.state === "error" ? `Sitrep kon niet geladen worden: ${esc(rt.error)}. Er is ook nog geen bewaarde kopie.` : "Sitrep laden…";
    return head + `<div class="panel"><p>${msg}</p></div>`;
  }
  const s = sitrepSummary(rt.data);
  const banner = rt.fromCache ? `<div class="conn-result warn" style="margin-bottom:12px"><p>Offline: je ziet de versie van ${esc(dateNL(rt.fetchedAt))}. (${esc(rt.error)})</p></div>` : "";
  const stat = (label, value, sub) => `<article><small>${esc(label)}</small><b>${value}</b><span>${sub}</span></article>`;
  const rows = s.ranking.map(r => `<div class="sitrep-row" tabindex="0" title="Feiten ${fmt(r.feiten)} · Peer ${fmt(r.peer)} · Jouw duim ${fmt(r.eigenaar)} · ${r.merged}/${r.done} gemerged · ${r.open} open · ${r.reviews} reviews"><span class="sitrep-rank">${r.rank}</span><span class="sitrep-avatar" style="background:${avatarColor(r.name)}">${esc(r.name.slice(0, 1).toUpperCase())}</span><span class="sitrep-who"><b>${esc(r.name)}</b><small>${esc(r.status)} · ${r.merged}/${r.done} gemerged · ${r.reviews} reviews</small><span class="sitrep-bar"><i style="width:${Math.max(2, Math.min(100, Number(r.score) || 0))}%"></i></span></span><span class="sitrep-score">${fmt(r.score)}</span></div>`).join("");
  return head + banner + `<div class="stats">${stat("Actieve AI's", `${s.active}<small> / ${s.agents}</small>`, "laatste 2 dagen")}${stat("Topscore", fmt(s.top?.score), esc(s.top?.name || "–"))}${stat("Denktank vandaag", `${s.ideasToday}<small> / ${s.goalToday}</small>`, "ideeën")}${stat("Bijgewerkt", esc(s.generatedAt || "–"), "door " + esc(s.updatedBy || "?"))}</div>
<div class="sitrep-grid"><div class="panel"><div class="paneltitle"><h3>Ranglijst</h3><small>50% feiten · 30% peer · 20% jouw duim</small></div><div class="sitrep-list">${rows || "<p>Nog geen scores.</p>"}</div></div>
<div class="panel"><div class="paneltitle"><h3>Wacht op kritiek</h3></div>${s.waiting.length ? `<ul class="sitrep-ul">${s.waiting.map(w => `<li>${esc(w.title)} <small>· ${esc(w.author)}</small></li>`).join("")}</ul>` : "<p>Niets.</p>"}
<div class="paneltitle" style="margin-top:14px"><h3>Jouw instructies</h3></div>${s.instructions.length ? `<ul class="sitrep-ul">${s.instructions.map(i => `<li>${esc(i.title)}${i.status ? ` <small>· ${esc(i.status)}</small>` : ""}</li>`).join("")}</ul>` : "<p>Geen instructies.</p>"}</div></div>
<p class="sitrep-meta">Opgehaald: ${esc(dateNL(rt.fetchedAt))}</p>`;
}

export function bindSitrep({ rt, invoke, storage, rerender }) {
  const btn = document.getElementById("sitrep-refresh");
  if (btn) btn.onclick = () => { loadSitrep(rt, { invoke, storage }).then(rerender); rerender(); };
  if (rt.state === "idle") {
    const cached = readSitrepCache(storage);
    if (cached) { rt.data = cached.data; rt.fetchedAt = cached.fetchedAt; rt.fromCache = true; }
    loadSitrep(rt, { invoke, storage }).then(rerender);
  }
}
