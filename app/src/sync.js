// Synchronisatie tussen de apparaten van de eigenaar (PC, laptop en GSM).
// Elk apparaat schrijft alleen zijn eigen bestand devices/<id>.json in de privé-repo the-council-data
// (zie src-tauri/src/sync.rs). Hier staat het samenvoegen: puur JavaScript, getest met node:test.
//
// Regels:
// - Chatberichten, herinneringen en activiteit: samenvoegen (unie), niets gaat verloren.
// - Projecten, Apps (incl. AI App Studio builds), Zelfwerk-taken en AI Radar: conflict-veilig per id samenvoegen.
// - Gedeelde modelvoorkeuren (Issue #33) synchroniseren per taak, terwijl lokale apparaat-inventarissen
//   (geïnstalleerde Ollama-modellen per apparaat) strikt gescheiden blijven — nooit modelgewichten syncen!
// - Sleutels zitten nooit in deze gegevens (die staan in Windows Referentiebeheer / mobiele keystore).

export const SYNC_FORMAT = "the-council-sync-v1";
const UNION_LISTS = { chat: 2000, memory: 500, activity: 300 };
const LOCAL_ONLY = new Set(["availableModels", "logs", "jobs", "metrics", "knowledge"]);
const LOCAL_ONLY_PREFS = ["localModel", "contextFiles", "health", "rotation"];
export const SYNC_INTERVAL_MS = 60 * 1000;
export const TOMBSTONE_KINDS = ["projects", "apps", "memory"];
const MAX_TOMBSTONES_PER_KIND = 200;

export function ensureSyncPrefs(data) {
  data.preferences ??= {};
  const p = data.preferences;
  p.sync ??= {};
  // Eigenaar 2026-12-19: synchronisatie tussen apparaten is geen optie meer, het gebeurt altijd
  // (zodra je bent aangemeld). Het veld blijft bestaan voor de compatibiliteit van sync-bestanden.
  p.sync.enabled = true;
  p.sync.lastSync ??= "";
  p.sync.lastError ??= "";
  p.sync.pendingPush = p.sync.pendingPush === true;
  if (!Array.isArray(p.sync.knownDevices)) p.sync.knownDevices = [];
  return p.sync;
}

/** Zorgt voor compacte verwijder-markeringen (tombstones) zodat verwijderde items niet terugkeren via andere apparaten. */
export function ensureTombstones(data) {
  if (!data.syncTombstones || typeof data.syncTombstones !== "object") data.syncTombstones = {};
  const t = data.syncTombstones;
  for (const kind of TOMBSTONE_KINDS) {
    if (!t[kind] || typeof t[kind] !== "object" || Array.isArray(t[kind])) t[kind] = {};
  }
  return t;
}

function pruneTombstoneMap(map) {
  const entries = Object.entries(map || {})
    .filter(([id, ts]) => id && !Number.isNaN(Date.parse(String(ts || ""))))
    .sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]))
    .slice(0, MAX_TOMBSTONES_PER_KIND);
  return Object.fromEntries(entries);
}

/**
 * Registreert een expliciete verwijdering van een project, app of herinnering (met tijdstempel)
 * en verwijdert het item direct lokaal zodat andere apparaten (PC/laptop/GSM) dit overnemen.
 */
export function recordDeletion(data, kind, id, now = new Date().toISOString()) {
  if (!data || !TOMBSTONE_KINDS.includes(kind) || !id) return false;
  const key = String(id).trim();
  if (!key) return false;
  const tombstones = ensureTombstones(data);
  tombstones[kind][key] = now;
  tombstones[kind] = pruneTombstoneMap(tombstones[kind]);
  if (Array.isArray(data[kind])) {
    data[kind] = data[kind].filter(item => String(item?.id || "") !== key);
  }
  if (kind === "projects" && data.activeProjectId === key) {
    data.activeProjectId = data.projects?.[0]?.id || "";
  }
  data.syncSavedAt = now;
  return true;
}

/** Voegt verwijder-markeringen van alle apparaten samen (nieuwste tijdstempel per id wint). */
export function mergeTombstones(all) {
  const merged = { projects: {}, apps: {}, memory: {} };
  for (const x of all) {
    const src = x?.d?.syncTombstones;
    if (!src || typeof src !== "object") continue;
    for (const kind of TOMBSTONE_KINDS) {
      const map = src[kind];
      if (!map || typeof map !== "object") continue;
      for (const [id, ts] of Object.entries(map)) {
        const ms = Date.parse(String(ts || ""));
        if (!id || Number.isNaN(ms)) continue;
        const prevMs = Date.parse(merged[kind][id] || "") || 0;
        if (ms > prevMs) merged[kind][id] = String(ts);
      }
    }
  }
  for (const kind of TOMBSTONE_KINDS) merged[kind] = pruneTombstoneMap(merged[kind]);
  return merged;
}

/** Geeft een leesbare Nederlandse samenvatting van de verbonden apparaten (PC, laptop, GSM) en wachtende wijzigingen. */
export function summarizeSyncDevices(data, myDevice = "") {
  const s = ensureSyncPrefs(data);
  const byId = new Map();
  if (myDevice) {
    byId.set(myDevice, {
      device: myDevice,
      platform: String(myDevice).startsWith("mob-") ? "gsm" : "pc/laptop",
      savedAt: data?.syncSavedAt || s.lastSync || "",
    });
  }
  for (const d of s.knownDevices || []) {
    if (!d?.device) continue;
    byId.set(d.device, {
      device: d.device,
      platform: d.platform || (String(d.device).startsWith("mob-") ? "gsm" : "pc/laptop"),
      savedAt: d.savedAt || "",
    });
  }
  const list = [...byId.values()];
  const mobileCount = list.filter(d => d.platform === "gsm").length;
  const desktopCount = list.length - mobileCount;
  const totalDevices = list.length;
  let summary;
  if (s.pendingPush) {
    summary = `Offline wijzigingen in wachtrij (${totalDevices || 1} apparaat/apparaten) — synchroniseert automatisch zodra er weer verbinding is.`;
  } else if (totalDevices >= 2) {
    summary = `${totalDevices} apparaten gesynchroniseerd (${desktopCount} pc/laptop, ${mobileCount} gsm).`;
  } else if (totalDevices === 1) {
    summary = "1 apparaat actief — open The Council op je andere pc, laptop of gsm om automatisch te koppelen.";
  } else {
    summary = "Nog geen gesynchroniseerde apparaten bekend.";
  }
  return {
    totalDevices,
    desktopCount,
    mobileCount,
    pendingPush: s.pendingPush,
    lastSync: s.lastSync,
    lastError: s.lastError,
    summary,
  };
}

/**
 * Koppelt automatische synchronisatie bij netwerkherstel (`online`) en terugkeer op de voorgrond
 * (`visibilitychange` -> `visible`), met debounce en overlap-beveiliging. Retourneert `cleanup()`.
 */
export function bindSyncAutoTriggers(runSync, { minGapMs = 15_000, win = globalThis.window, doc = globalThis.document, nowFn = () => Date.now() } = {}) {
  if (typeof runSync !== "function") return () => {};
  let lastTriggerAt = 0;
  let inFlight = false;
  const trigger = async reason => {
    const now = nowFn();
    if (inFlight || (lastTriggerAt && now - lastTriggerAt < minGapMs)) return false;
    lastTriggerAt = now;
    inFlight = true;
    try {
      await runSync(reason);
      return true;
    } finally {
      inFlight = false;
    }
  };
  const onOnline = () => { void trigger("online"); };
  const onVisible = () => { if (doc?.visibilityState === "visible") void trigger("visible"); };
  win?.addEventListener?.("online", onOnline);
  doc?.addEventListener?.("visibilitychange", onVisible);
  return () => {
    win?.removeEventListener?.("online", onOnline);
    doc?.removeEventListener?.("visibilitychange", onVisible);
  };
}

/** Gedeeld modelprofiel (Issue #33): voorkeuren per taak, gescheiden van lokale gewichten/inventaris. */
export function ensureSharedModelProfile(data) {
  data.sharedModelProfile ??= {};
  const mp = data.sharedModelProfile;
  mp.preferredFamily = String(mp.preferredFamily || "");
  mp.byTask ??= {};
  for (const k of ["chat", "code", "vision", "voice"]) {
    mp.byTask[k] = String(mp.byTask[k] || "");
  }
  mp.fallbackOrder = Array.isArray(mp.fallbackOrder) ? mp.fallbackOrder.map(String).filter(Boolean).slice(0, 10) : [];
  mp.updatedAt = String(mp.updatedAt || "");
  return mp;
}

/** Bepaalt welke voorkeursmodellen uit het gedeelde profiel nog niet lokaal op DIT apparaat staan. */
export function missingPreferredModelsOnDevice(data, installedModels = []) {
  const mp = ensureSharedModelProfile(data);
  const installed = new Set((installedModels || []).map(m => String(typeof m === "string" ? m : m?.name || "").toLowerCase()).filter(Boolean));
  const wanted = [
    ...Object.entries(mp.byTask).filter(([, v]) => v).map(([task, model]) => ({ task, model })),
    ...mp.fallbackOrder.map(model => ({ task: "fallback", model })),
  ];
  const seen = new Set();
  const missing = [];
  for (const item of wanted) {
    const low = item.model.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    const hasMatch = [...installed].some(m => m === low || m.startsWith(low.split(":")[0]));
    if (!hasMatch) missing.push(item);
  }
  return missing;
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
        agent: winner.agent || prev.agent || "",
        checkpointBranch: winner.checkpointBranch || prev.checkpointBranch || "",
        checkpointCommit: winner.checkpointCommit || prev.checkpointCommit || "",
        draftPr: winner.draftPr || prev.draftPr || "",
        changedFiles: (Array.isArray(winner.changedFiles) && winner.changedFiles.length) ? winner.changedFiles : (prev.changedFiles || []),
      });
    }
  }
  return [...byId.values()].slice(0, 60);
}

function itemTimestampMs(item, fallbackMs = 0) {
  if (!item || typeof item !== "object") return fallbackMs;
  const updated = Date.parse(String(item.updatedAt || ""));
  if (!Number.isNaN(updated)) return updated;
  const isoAt = Date.parse(String(item.at || ""));
  if (!Number.isNaN(isoAt)) return isoAt;
  const nlAt = parseNlDate(item.at);
  if (!Number.isNaN(nlAt)) return nlAt;
  return fallbackMs;
}

/** Voegt apps en hun AI App Studio builds conflict-veilig samen per app-id en build-versie, met tombstone-ondersteuning. */
function mergeApps(all, appTombstones = {}) {
  const byId = new Map();
  for (const x of [...all].sort((a, b) => a.at - b.at)) {
    for (const a of Array.isArray(x.d.apps) ? x.d.apps : []) {
      if (!a || typeof a !== "object" || !a.id) continue;
      const buildTimes = (Array.isArray(a.builds) ? a.builds : []).map(b => itemTimestampMs(b, 0)).filter(Boolean);
      const ownAt = Math.max(itemTimestampMs(a, 0), ...buildTimes);
      const appAt = ownAt || (x.at || 0);
      const prev = byId.get(a.id);
      if (!prev) {
        byId.set(a.id, { item: { ...a, builds: Array.isArray(a.builds) ? [...a.builds] : [] }, at: appAt });
        continue;
      }
      const buildMap = new Map();
      for (const b of [...(prev.item.builds || []), ...(Array.isArray(a.builds) ? a.builds : [])]) {
        if (!b || !b.html) continue;
        const bKey = `${b.version || 0}|${b.at || ""}`;
        buildMap.set(bKey, b);
      }
      const mergedBuilds = [...buildMap.values()]
        .sort((b1, b2) => (Number(b2.version) || 0) - (Number(b1.version) || 0))
        .slice(0, 6);
      byId.set(a.id, {
        item: {
          ...prev.item,
          ...a,
          builds: mergedBuilds,
        },
        at: Math.max(prev.at, appAt),
      });
    }
  }
  const out = [];
  for (const [id, entry] of byId.entries()) {
    const deletedAt = Date.parse(appTombstones[id] || "") || 0;
    if (deletedAt > entry.at) continue;
    out.push(entry.item);
  }
  return out;
}

/** Voegt Leercentrum & AI Radar bladwijzers, gelezen status en briefings samen (unie). */
function mergeLearningRadar(all) {
  const bookmarks = new Set();
  const readIds = new Set();
  const briefingMap = new Map();
  let found = false;
  for (const x of [...all].sort((a, b) => a.at - b.at)) {
    const lr = x.d.learningRadar;
    if (!lr || typeof lr !== "object") continue;
    found = true;
    for (const id of Array.isArray(lr.bookmarks) ? lr.bookmarks : []) bookmarks.add(String(id));
    for (const id of Array.isArray(lr.readIds) ? lr.readIds : []) readIds.add(String(id));
    for (const b of Array.isArray(lr.briefings) ? lr.briefings : []) {
      if (b?.id) briefingMap.set(b.id, b);
    }
  }
  if (!found) return null;
  return {
    bookmarks: [...bookmarks],
    readIds: [...readIds],
    briefings: [...briefingMap.values()].slice(0, 30),
  };
}

/** Voegt apparaat-inventarissen per device-id samen zonder ooit andermans apparaat te overschrijven. */
function mergeDeviceInventories(all, myDevice, localData) {
  const map = {};
  for (const x of [...all].sort((a, b) => a.at - b.at)) {
    const invs = x.d.deviceInventories;
    if (invs && typeof invs === "object") {
      for (const [dev, entry] of Object.entries(invs)) {
        if (dev && entry && typeof entry === "object") map[dev] = { ...entry, device: dev };
      }
    }
    if (x.device && x.localInventory && typeof x.localInventory === "object") {
      map[x.device] = { ...x.localInventory, device: x.device };
    }
  }
  if (myDevice && localData) {
    const installed = Array.isArray(localData.availableModels)
      ? localData.availableModels.map(m => String(typeof m === "string" ? m : m?.name || "")).filter(Boolean).slice(0, 80)
      : [];
    map[myDevice] = {
      device: myDevice,
      platform: myDevice.startsWith("mob-") ? "mobile" : "desktop",
      installedModels: installed,
      updatedAt: localData.syncSavedAt || new Date().toISOString(),
    };
  }
  return map;
}

/**
 * Voegt Council-leden, reservebank en gekozen provider-modellen samen (unie, nooit sleutels).
 * Een lege of nieuw geïnstalleerde laptop/gsm kan nooit de op de huis-pc toegevoegde modellen overschrijven.
 */
function mergeCouncilRoster(all) {
  const byNewest = [...all].sort((a, b) => b.at - a.at);
  const memberKey = m => (m && typeof m === "object" && m.provider && m.model ? `${m.provider}|${m.model}` : "");
  const members = [];
  const memberKeys = new Set();
  for (const x of byNewest) {
    for (const m of Array.isArray(x.d.preferences?.councilMembers) ? x.d.preferences.councilMembers : []) {
      const k = memberKey(m);
      if (!k || memberKeys.has(k) || members.length >= 20) continue;
      memberKeys.add(k);
      members.push({ provider: m.provider, model: m.model });
    }
  }
  const bench = [];
  const benchKeys = new Set(memberKeys);
  for (const x of byNewest) {
    for (const m of Array.isArray(x.d.preferences?.bench) ? x.d.preferences.bench : []) {
      const k = memberKey(m);
      if (!k || benchKeys.has(k) || bench.length >= 100) continue;
      benchKeys.add(k);
      bench.push({ provider: m.provider, model: m.model });
    }
  }
  const connections = {};
  for (const x of [...all].sort((a, b) => a.at - b.at)) {
    const conns = x.d.preferences?.connections;
    if (!conns || typeof conns !== "object") continue;
    for (const [prov, entry] of Object.entries(conns)) {
      const model = typeof entry?.model === "string" ? entry.model.trim() : "";
      if (model) connections[prov] = { model };
      else if (!(prov in connections)) connections[prov] = { model: "" };
    }
  }
  const hasRoster = byNewest.some(x => Array.isArray(x.d.preferences?.councilMembers) || Array.isArray(x.d.preferences?.bench));
  const hasConns = Object.keys(connections).length > 0;
  return { hasRoster, members, bench, hasConns, connections };
}

/** Voegt Top-3/5/10 specialistenteams per rol samen: nieuwste gevulde team wint, leeg wist nooit een gevuld team. */
function mergeSpecialistTeams(all) {
  const byNewest = [...all].sort((a, b) => b.at - a.at);
  const roles = new Set();
  for (const x of byNewest) {
    if (x.d.specialistTeams && typeof x.d.specialistTeams === "object") {
      for (const r of Object.keys(x.d.specialistTeams)) roles.add(r);
    }
  }
  if (!roles.size) return null;
  const merged = {};
  for (const r of roles) {
    const filled = byNewest.find(x => Array.isArray(x.d.specialistTeams?.[r]) && x.d.specialistTeams[r].length > 0);
    merged[r] = filled ? filled.d.specialistTeams[r].map(item => ({ ...item })) : [];
  }
  return merged;
}

/** Unie van kandidaten op id (nieuwste wint per id), zodat zetelverwijzingen op elk apparaat kloppen. */
function mergeCandidates(all) {
  const byId = new Map();
  for (const x of [...all].sort((a, b) => a.at - b.at)) {
    for (const c of Array.isArray(x.d.candidates) ? x.d.candidates : []) {
      if (c && typeof c === "object" && c.id) byId.set(c.id, { ...c });
    }
  }
  return byId.size ? [...byId.values()] : null;
}

/** Behoudt de vaste 20 zetels (5/5/5/5): een bezette zetel op bv. de huis-pc wordt nooit gewist door een lege zetel op een nieuwe laptop/gsm. */
function mergeSeats(all, newest) {
  const byNewest = [...all].sort((a, b) => b.at - a.at);
  const base = Array.isArray(newest.d.seats) && newest.d.seats.length
    ? newest.d.seats
    : (byNewest.find(x => Array.isArray(x.d.seats) && x.d.seats.length)?.d.seats || null);
  if (!base) return null;
  return base.map(seat => {
    if (!seat || typeof seat !== "object") return seat;
    if (seat.candidateId) return { ...seat };
    const filled = byNewest.find(x => Array.isArray(x.d.seats) && x.d.seats.some(s => s?.id === seat.id && s.candidateId));
    if (!filled) return { ...seat };
    const match = filled.d.seats.find(s => s?.id === seat.id && s.candidateId);
    return { ...seat, candidateId: match.candidateId, pinned: Boolean(seat.pinned || match.pinned) };
  });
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

/** Wat dit apparaat (pc, laptop of gsm) doorstuurt (nooit sleutels of grote modelbestanden). */
export function buildSnapshot(data, device, now = new Date().toISOString()) {
  stampIds(data);
  const shared = {};
  for (const [k, v] of Object.entries(data)) if (!LOCAL_ONLY.has(k)) shared[k] = v;
  if (shared.preferences) {
    shared.preferences = { ...shared.preferences };
    for (const k of LOCAL_ONLY_PREFS) delete shared.preferences[k];
    if (shared.preferences.sync) shared.preferences.sync = { enabled: true };
  }
  const installedModels = Array.isArray(data.availableModels)
    ? data.availableModels.map(m => String(typeof m === "string" ? m : m?.name || "")).filter(Boolean).slice(0, 80)
    : [];
  return {
    format: SYNC_FORMAT,
    device,
    savedAt: data.syncSavedAt || now,
    localInventory: {
      device,
      platform: String(device || "").startsWith("mob-") ? "mobile" : "desktop",
      installedModels,
      updatedAt: data.syncSavedAt || now,
    },
    data: shared,
  };
}

/**
 * Voegt de bestanden van andere apparaten (pc, laptop, gsm) samen met de lokale gegevens (muteert `data`).
 * Geeft { changed, devices, knownDevices } terug.
 */
export function mergeSnapshots(data, snapshots, myDevice) {
  const others = snapshots.filter(s => s && s.format === SYNC_FORMAT && s.device !== myDevice && s.data && typeof s.data === "object");
  if (!others.length) return { changed: false, devices: 0, knownDevices: [] };
  const before = JSON.stringify(data);
  stampIds(data);
  const mineAt = Date.parse(data.syncSavedAt || "") || 0;
  const all = [
    { at: mineAt, d: data, local: true, device: myDevice },
    ...others.map(s => ({ at: Date.parse(s.savedAt) || 0, d: s.data, device: s.device, localInventory: s.localInventory })),
  ];
  const newest = all.reduce((a, b) => (b.at > a.at ? b : a));
  const tombstones = mergeTombstones(all);
  const hasTombstones = TOMBSTONE_KINDS.some(k => Object.keys(tombstones[k]).length > 0);
  // 1. lijsten samenvoegen (+ tombstone-filtering voor verwijderde herinneringen)
  const memLatestAt = new Map();
  for (const x of all) {
    for (const m of Array.isArray(x.d.memory) ? x.d.memory : []) {
      if (!m || typeof m !== "object" || !m.id) continue;
      const mAt = itemTimestampMs(m, x.at || 0);
      if (mAt > (memLatestAt.get(m.id) || 0)) memLatestAt.set(m.id, mAt);
    }
  }
  for (const [k, cap] of Object.entries(UNION_LISTS)) data[k] = unionList(all.map(x => x.d[k]), cap, k === "chat");
  if (Object.keys(tombstones.memory).length && Array.isArray(data.memory)) {
    data.memory = data.memory.filter(m => {
      if (!m || typeof m !== "object" || !m.id) return true;
      const deletedAt = Date.parse(tombstones.memory[m.id] || "") || 0;
      return !(deletedAt > (memLatestAt.get(m.id) || 0));
    });
  }
  // 2. projecten op id (+ tombstone-filtering zodat verwijderde projecten niet terugkeren)
  const byId = new Map();
  for (const x of [...all].sort((a, b) => a.at - b.at)) {
    for (const p of Array.isArray(x.d.projects) ? x.d.projects : []) {
      if (!p?.id) continue;
      const pAt = itemTimestampMs(p, x.at || 0);
      const prev = byId.get(p.id);
      byId.set(p.id, { item: p, at: prev ? Math.max(prev.at, pAt) : pAt });
    }
  }
  const mergedProjects = [];
  for (const [id, entry] of byId.entries()) {
    const deletedAt = Date.parse(tombstones.projects[id] || "") || 0;
    if (deletedAt > entry.at) continue;
    mergedProjects.push(entry.item);
  }
  if (byId.size || Object.keys(tombstones.projects).length) data.projects = mergedProjects;
  // 2b. zelfwerk-taken samenvoegen op id (hoogste voortgang wint; gsm kan taken indienen voor pc)
  const mergedTasks = mergeSelfTasks(all);
  if (mergedTasks.length) data.selfTasks = mergedTasks;
  // 2c. apps en AI App Studio builds conflict-veilig samenvoegen op id + versie (+ tombstones)
  const mergedApps = mergeApps(all, tombstones.apps);
  if (mergedApps.length || Object.keys(tombstones.apps).length) data.apps = mergedApps;
  // 2d. Leercentrum & AI Radar bladwijzers + briefings samenvoegen
  const mergedRadar = mergeLearningRadar(all);
  if (mergedRadar) data.learningRadar = mergedRadar;
  // 2e. Gedeelde modelvoorkeuren (Issue #33): nieuwste tijdstempel wint, lokale inventarissen blijven strikt per apparaat gescheiden
  const inventories = mergeDeviceInventories(all, myDevice, data);
  if (Object.keys(inventories).length) data.deviceInventories = inventories;
  // 2f. Council-leden, reservebank, specialistenteams, kandidaten en 20 zetels conflict-veilig samenvoegen
  // (zodat een nieuwe of lege laptop/gsm nooit de op je huis-pc gerekruteerde modellen overschrijft!)
  const roster = mergeCouncilRoster(all);
  const mergedTeams = mergeSpecialistTeams(all);
  const mergedCandidates = mergeCandidates(all);
  const mergedSeats = mergeSeats(all, newest);
  // 3. overige gedeelde velden van het laatst bewaarde apparaat
  const handledKeys = new Set(["projects", "selfTasks", "apps", "learningRadar", "deviceInventories", "specialistTeams", "candidates", "seats", "activeProjectId", "syncSavedAt", "syncTombstones"]);
  if (!newest.local) {
    for (const [k, v] of Object.entries(newest.d)) {
      if (LOCAL_ONLY.has(k) || k in UNION_LISTS || handledKeys.has(k)) continue;
      if (k === "preferences") {
        const keep = Object.fromEntries(LOCAL_ONLY_PREFS.filter(p => data.preferences && p in data.preferences).map(p => [p, data.preferences[p]]));
        const sync = data.preferences?.sync;
        data.preferences = { ...v, ...keep, ...(sync ? { sync } : {}) };
        continue;
      }
      data[k] = v;
    }
  }
  if (roster.hasRoster || roster.hasConns) {
    data.preferences ??= {};
    if (roster.hasRoster) {
      data.preferences.councilMembers = roster.members;
      data.preferences.bench = roster.bench;
    }
    if (roster.hasConns) data.preferences.connections = roster.connections;
  }
  if (mergedTeams) data.specialistTeams = mergedTeams;
  if (mergedCandidates) data.candidates = mergedCandidates;
  if (mergedSeats) data.seats = mergedSeats;
  if (hasTombstones) data.syncTombstones = tombstones;
  const knownDevices = others.map(s => ({
    device: s.device,
    platform: String(s.device || "").startsWith("mob-") ? "gsm" : "pc/laptop",
    savedAt: s.savedAt || "",
  }));
  if (data.preferences?.sync) data.preferences.sync.knownDevices = knownDevices;
  if (data.activeProjectId && !data.projects?.some(p => p.id === data.activeProjectId)) data.activeProjectId = data.projects?.[0]?.id || "";
  return { changed: JSON.stringify(data) !== before, devices: others.length, knownDevices };
}

/** Eén synchronisatieronde: ophalen + samenvoegen, daarna eigen bestand wegschrijven (offline-vriendelijk). */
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
    s.lastSync = new Date().toISOString(); s.lastError = ""; s.pendingPush = false;
    save();
    if (r.changed) addLog(`Synchronisatie: gegevens van ${r.devices} ander(e) apparaat/apparaten samengevoegd`);
    return { ok: true, ...r };
  } catch (e) {
    s.lastError = String(e?.message ?? e);
    s.pendingPush = true;
    save();
    return { ok: false, error: s.lastError, pendingPush: true };
  }
}

/** Geeft een duidelijke Nederlandse synchronisatiestatus voor de UI. */
export function syncStatus(data) {
  const s = ensureSyncPrefs(data);
  const now = Date.now();
  const lastSyncMs = Date.parse(s.lastSync || "") || 0;
  const staleMinutes = lastSyncMs > 0 ? Math.round((now - lastSyncMs) / 60_000) : null;
  const online = globalThis.navigator?.onLine !== false;
  const pendingPush = s.pendingPush === true;
  const deviceCount = Array.isArray(s.knownDevices) ? s.knownDevices.length : 0;
  let summary;
  if (pendingPush) {
    summary = "Er staan wijzigingen klaar om te uploaden — probeert opnieuw zodra er verbinding is.";
  } else if (!online) {
    summary = "Geen internetverbinding — wijzigingen worden lokaal bewaard en gesynchroniseerd bij herstel.";
  } else if (staleMinutes !== null && staleMinutes > 120) {
    summary = `Laatste synchronisatie was ${staleMinutes} minuten geleden.`;
  } else if (deviceCount >= 2) {
    summary = `${deviceCount} apparaten gesynchroniseerd.`;
  } else if (deviceCount === 1) {
    summary = "1 apparaat actief — koppel een tweede pc, laptop of gsm om automatisch te syncen.";
  } else {
    summary = "Nog geen gesynchroniseerde apparaten bekend.";
  }
  return {
    enabled: s.enabled === true,
    online,
    pendingPush,
    lastSync: s.lastSync || "",
    lastError: s.lastError || "",
    deviceCount,
    staleMinutes,
    summary,
  };
}

/** Detecteert conflicts: twee apparaten die hetzelfde item (project, app of herinnering)
 *  op overlappende tijden hebben gewijzigd. Retourneert een lijst met conflict-objecten. */
export function detectConflicts(snapshots) {
  const conflicts = [];
  const byKind = {};
  for (const s of snapshots) {
    if (!s || !s.data || typeof s.data !== "object") continue;
    for (const kind of ["projects", "apps", "memory"]) {
      const list = Array.isArray(s.data[kind]) ? s.data[kind] : [];
      for (const item of list) {
        if (!item || typeof item !== "object" || !item.id) continue;
        const key = `${kind}|${item.id}`;
        if (!byKind[key]) byKind[key] = [];
        byKind[key].push({ device: s.device, at: itemTimestampMs(item, Date.parse(s.savedAt || "") || 0), item });
      }
    }
  }
  for (const [key, entries] of Object.entries(byKind)) {
    const [kind, id] = key.split("|");
    // Nieuwste versie per apparaat: twee wijzigingen op hetzelfde apparaat zijn geen conflict.
    const perDevice = new Map();
    for (const e of entries) {
      const prev = perDevice.get(e.device);
      if (!prev || e.at > prev.at) perDevice.set(e.device, e);
    }
    if (perDevice.size < 2) continue;
    const ranked = [...perDevice.values()].sort((a, b) => b.at - a.at);
    const newest = ranked[0];
    const second = ranked[1];
    // Na een normale sync staat hetzelfde item met dezelfde inhoud op beide apparaten: geen conflict.
    if (JSON.stringify(newest.item) === JSON.stringify(second.item)) continue;
    if (Math.abs(newest.at - second.at) <= 15 * 60_000) {
      conflicts.push({ kind, id, devices: [newest.device, second.device], newestAt: newest.at, secondAt: second.at });
    }
  }
  return conflicts;
}

/** Apparaten in de sync-lijst (eigen apparaat eerst), met platform en laatste zicht-tijd. */
export function syncDeviceRows(data, myDevice = "") {
  const s = ensureSyncPrefs(data);
  const me = myDevice || deviceId();
  const rows = [];
  const seen = new Set();
  if (me) {
    rows.push({ device: me, platform: String(me).startsWith("mob-") ? "gsm" : "pc/laptop", savedAt: data?.syncSavedAt || s.lastSync || "", isMe: true });
    seen.add(me);
  }
  for (const d of s.knownDevices || []) {
    if (!d?.device || seen.has(d.device)) continue;
    rows.push({ device: d.device, platform: d.platform || (String(d.device).startsWith("mob-") ? "gsm" : "pc/laptop"), savedAt: d.savedAt || "", isMe: false });
    seen.add(d.device);
  }
  return rows;
}

/** Paneel "Synchronisatie & apparaten" met status, apparaatlijst en een sync-knop. */
export function syncDevicesPanel(esc, data, myDevice = "") {
  const st = syncStatus(data);
  const rows = syncDeviceRows(data, myDevice);
  const devs = rows.length
    ? rows.map(d => `<li><b>${esc(d.device)}</b> <span class="pill">${d.isMe ? "Jij" : esc(d.platform)}</span>${d.savedAt ? ` <small>· ${esc(new Date(d.savedAt).toLocaleString("nl-BE"))}</small>` : ""}</li>`).join("")
    : `<li>Nog geen apparaten gekoppeld.</li>`;
  const btn = st.enabled
    ? `<button class="primary" id="sync-now" type="button">Nu synchroniseren</button>`
    : `<button class="primary" id="sync-now" type="button" disabled>Synchronisatie uit</button>`;
  const last = st.lastSync ? `Laatste sync: ${esc(new Date(st.lastSync).toLocaleString("nl-BE"))}` : "Nog niet gesynchroniseerd";
  const err = st.lastError ? ` · Fout: ${esc(st.lastError)}` : "";
  return `<section class="sync-panel panel"><div class="paneltitle"><h3>Synchronisatie &amp; apparaten</h3><span class="pill">${rows.length} apparaat(en)</span></div><p>${esc(st.summary)}</p><ul class="sync-devices">${devs}</ul><div class="conn-row">${btn}<small>${last}${err}</small></div></section>`;
}

export function bindSyncPanel({ getData, invoke, save, addLog, storage, rerender }) {
  const btn = document.querySelector("#sync-now");
  if (!btn) return;
  btn.onclick = async () => {
    btn.disabled = true;
    try { await syncNow({ data: getData(), invoke, save, addLog, storage }); }
    finally { btn.disabled = false; if (typeof rerender === "function") rerender(); }
  };
}
