// Synchronisatie tussen de pc's van de eigenaar (beslissing 2026-12-14: "eerst alleen 2 pc's").
// Elke pc schrijft alleen zijn eigen bestand devices/<id>.json in de privé-repo the-council-data
// (zie src-tauri/src/sync.rs). Hier staat het samenvoegen: puur JavaScript, getest met node:test.
//
// Regels:
// - Chatberichten, herinneringen en activiteit: samenvoegen (unie), niets gaat verloren.
// - Projecten: unie op id; bij hetzelfde id wint het apparaat dat het laatst bewaarde.
// - Overige gedeelde velden (profiel, raad, kandidaten, voorkeuren…): het laatst bewaarde apparaat wint.
// - Apparaat-eigen velden (lokale modellen, gekozen contextbestanden, gezondheid van modellen) worden nooit overgenomen.
// - Sleutels zitten nooit in deze gegevens (die staan in Windows Referentiebeheer).

export const SYNC_FORMAT = "the-council-sync-v1";
const UNION_LISTS = { chat: 2000, memory: 500, activity: 300 };
const LOCAL_ONLY = new Set(["availableModels", "logs", "jobs", "metrics", "knowledge"]);
const LOCAL_ONLY_PREFS = ["localModel", "contextFiles", "health", "rotation"];
export const SYNC_INTERVAL_MS = 5 * 60 * 1000;

export function ensureSyncPrefs(data) {
  data.preferences ??= {};
  const p = data.preferences;
  p.sync ??= {};
  p.sync.enabled = p.sync.enabled === true;
  p.sync.lastSync ??= "";
  p.sync.lastError ??= "";
  return p.sync;
}

export function deviceId(storage = globalThis.localStorage, nav = globalThis.navigator) {
  let id = storage?.getItem?.("council-device-id");
  if (!id || !/^[a-z0-9-]{8,64}$/.test(id)) {
    const rnd = (globalThis.crypto?.randomUUID?.() || String(Math.random()).slice(2) + Date.now()).replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 12);
    const ua = String(nav?.userAgent || "");
    const prefix = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ? "mob-" : "pc-";
    id = prefix + rnd;
    storage?.setItem?.("council-device-id", id);
  }
  return id;
}

const TASK_RANK = { nieuw: 1, plannen: 2, wacht: 3, goedgekeurd: 4, bezig: 5, overdracht: 5, fout: 5, klaar: 6, gestopt: 7 };

function mergeSelfTasks(all) {
  const byId = new Map();
  for (const x of [...all].sort((a, b) => a.at - b.at)) {
    for (const t of Array.isArray(x.d.selfTasks) ? x.d.selfTasks : []) {
      if (!t || typeof t !== "object" || !t.id) continue;
      const prev = byId.get(t.id);
      if (!prev) { byId.set(t.id, { ...t }); continue; }
      const rPrev = TASK_RANK[prev.state] || 0;
      const rCur = TASK_RANK[t.state] || 0;
      // Bewaar de verst gevorderde taakstatus én eventuele WIP-checkpoint velden (zodat gsm/laptop/pc altijd kunnen overnemen).
      const winner = rCur >= rPrev ? t : prev;
      byId.set(t.id, {
        ...prev,
        ...winner,
        plan: winner.plan || prev.plan || "",
        output: winner.output || prev.output || "",
        checkpointBranch: winner.checkpointBranch || prev.checkpointBranch || "",
        checkpointCommit: winner.checkpointCommit || prev.checkpointCommit || "",
        draftPr: winner.draftPr || prev.draftPr || "",
        changedFiles: (Array.isArray(winner.changedFiles) && winner.changedFiles.length) ? winner.changedFiles : (prev.changedFiles || []),
      });
    }
  }
  return [...byId.values()].slice(0, 60);
}

let counter = 0;
const newId = () => (globalThis.crypto?.randomUUID?.() || `m${Date.now()}${counter++}`);

/** "14/12/2026, 21:52:33" (nl-BE) → milliseconden; anders NaN. */
export function parseNlDate(text) {
  const m = String(text || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return NaN;
  return new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)).getTime();
}

const msgKey = m => m.id || [m.role, m.projectId || "", m.at || "", String(m.text || "").slice(0, 200)].join("|");

/** Geeft elk bericht/herinnering een vast id, zodat samenvoegen betrouwbaar is. */
export function stampIds(data) {
  for (const list of ["chat", "memory"]) for (const m of Array.isArray(data[list]) ? data[list] : []) if (m && typeof m === "object" && !m.id) m.id = newId();
}

function unionList(lists, cap, sortByTime) {
  const seen = new Map();
  lists.forEach((list, li) => (Array.isArray(list) ? list : []).forEach((item, i) => {
    if (item == null) return;
    const key = typeof item === "object" ? msgKey(item) : String(item);
    if (!seen.has(key)) seen.set(key, { item, li, i });
  }));
  let out = [...seen.values()];
  if (sortByTime) {
    out.sort((a, b) => {
      const ta = parseNlDate(a.item.at), tb = parseNlDate(b.item.at);
      if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) return ta - tb;
      return a.li - b.li || a.i - b.i;
    });
    return out.map(x => x.item).slice(-cap);
  }
  return out.map(x => x.item).slice(0, cap);
}

/** Wat dit apparaat (pc, laptop of gsm) doorstuurt. */
export function buildSnapshot(data, device, now = new Date().toISOString()) {
  stampIds(data);
  const shared = {};
  for (const [k, v] of Object.entries(data)) if (!LOCAL_ONLY.has(k)) shared[k] = v;
  if (shared.preferences) {
    shared.preferences = { ...shared.preferences };
    for (const k of LOCAL_ONLY_PREFS) delete shared.preferences[k];
    if (shared.preferences.sync) shared.preferences.sync = { enabled: true };
  }
  return { format: SYNC_FORMAT, device, savedAt: data.syncSavedAt || now, data: shared };
}

/**
 * Voegt de bestanden van andere apparaten (pc, laptop, gsm) samen met de lokale gegevens (muteert `data`).
 * Geeft { changed, devices } terug.
 */
export function mergeSnapshots(data, snapshots, myDevice) {
  const others = snapshots.filter(s => s && s.format === SYNC_FORMAT && s.device !== myDevice && s.data && typeof s.data === "object");
  if (!others.length) return { changed: false, devices: 0 };
  const before = JSON.stringify(data);
  stampIds(data);
  const mineAt = Date.parse(data.syncSavedAt || "") || 0;
  const all = [{ at: mineAt, d: data, local: true }, ...others.map(s => ({ at: Date.parse(s.savedAt) || 0, d: s.data }))];
  const newest = all.reduce((a, b) => (b.at > a.at ? b : a));
  // 1. lijsten samenvoegen
  for (const [k, cap] of Object.entries(UNION_LISTS)) data[k] = unionList(all.map(x => x.d[k]), cap, k === "chat");
  // 2. projecten op id
  const byId = new Map();
  for (const x of [...all].sort((a, b) => a.at - b.at)) for (const p of Array.isArray(x.d.projects) ? x.d.projects : []) if (p?.id) byId.set(p.id, p);
  if (byId.size) data.projects = [...byId.values()];
  // 2b. zelfwerk-taken samenvoegen op id (hoogste voortgang wint; gsm kan taken indienen voor pc)
  const mergedTasks = mergeSelfTasks(all);
  if (mergedTasks.length) data.selfTasks = mergedTasks;
  // 3. overige gedeelde velden van het laatst bewaarde apparaat
  if (!newest.local) {
    for (const [k, v] of Object.entries(newest.d)) {
      if (LOCAL_ONLY.has(k) || k in UNION_LISTS || k === "projects" || k === "selfTasks" || k === "activeProjectId" || k === "syncSavedAt") continue;
      if (k === "preferences") {
        const keep = Object.fromEntries(LOCAL_ONLY_PREFS.filter(p => data.preferences && p in data.preferences).map(p => [p, data.preferences[p]]));
        const sync = data.preferences?.sync;
        data.preferences = { ...v, ...keep, ...(sync ? { sync } : {}) };
        continue;
      }
      data[k] = v;
    }
  }
  if (data.activeProjectId && !data.projects?.some(p => p.id === data.activeProjectId)) data.activeProjectId = data.projects?.[0]?.id || "";
  return { changed: JSON.stringify(data) !== before, devices: others.length };
}

/** Eén synchronisatieronde: ophalen + samenvoegen, daarna eigen bestand wegschrijven. */
export async function syncNow({ data, invoke, save, addLog, storage }) {
  const s = ensureSyncPrefs(data);
  const me = deviceId(storage);
  try {
    const files = await invoke("sync_pull");
    const snapshots = [];
    for (const f of files || []) { try { snapshots.push(JSON.parse(f.content)); } catch { /* kapot bestand van een ander apparaat: overslaan */ } }
    const r = mergeSnapshots(data, snapshots, me);
    data.syncSavedAt = new Date().toISOString();
    await invoke("sync_push", { deviceId: me, content: JSON.stringify(buildSnapshot(data, me)) });
    // Kennisbestanden (kennis/*.md) uit de datarepo: los van de rest, mag falen.
    try {
      const kn = await invoke("sync_knowledge");
      if (Array.isArray(kn)) data.knowledge = kn.map(f => ({ name: String(f.name), text: String(f.content || "") }));
    } catch { /* oudere app of geen map: niets doen */ }
    s.lastSync = new Date().toISOString(); s.lastError = "";
    save();
    if (r.changed) addLog(`Synchronisatie: gegevens van ${r.devices} ander(e) apparaat/apparaten samengevoegd`);
    return { ok: true, ...r };
  } catch (e) {
    s.lastError = String(e?.message ?? e);
    save();
    return { ok: false, error: s.lastError };
  }
}
