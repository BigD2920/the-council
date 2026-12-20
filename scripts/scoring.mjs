// Eerlijke score en denktank voor de sitrep (docs/sitrep/index.html).
//
// Dit bestand is puur: geen bestanden, geen netwerk. Het wordt gebruikt door
// scripts/sitrep.mjs (bij het bouwen) en ingebouwd in index.html (live in de browser),
// zodat de pagina en de opgeslagen sitrep exact dezelfde berekening doen.
// Regel voor dit bestand: alleen `export function` / `export const` op het hoogste niveau,
// geen imports (de build zet het om naar een gewoon <script>).
//
// Score in 3 lagen (zie AI_REPORT_SYSTEM.md §"Eerlijke score"):
//   1. Feiten uit GitHub (50%)  – mergegraad, overleefd (niet teruggedraaid), omvang.
//   2. Peerreview (30%)        – gewogen: wie iedereen even hoog of altijd >85 geeft, telt minder.
//   3. Eigenaar (20%)          – 👍/👎-reacties op PR's van die AI.
// Ontbreekt een laag, dan worden de andere lagen herwogen en staat de score op "onvolledig".
// Een AI die even niet werkt (quotum op) verliest geen punten: alleen afgeronde PR's tellen.

export const LAYER_WEIGHTS = { feiten: 50, peer: 30, eigenaar: 20 };
export const MIN_DECIDED_PRS = 3;
export const DAY_MS = 86400000;

/** Leidt de AI af uit een bot-account (cline-cloud[bot] → cline) of de branchnaam: ai/<naam>/…, claude/…, council/… */
export function agentFromBranch(ref, login = "", known = null) {
  const bot = String(login || "").match(/^([a-z0-9]+)(?:-[a-z0-9-]+)?\[bot\]$/i);
  if (bot) { const b = bot[1].toLowerCase(); return !known || known.has(b) ? b : null; }
  const r = String(ref || "");
  const m = r.match(/^ai\/([a-z0-9][a-z0-9._-]{0,39})\//i);
  if (m) {
    const name = m[1].toLowerCase();
    // Een onbekende naam (bv. ai/actie/…) is meestal een onderwerp, geen AI: alleen bekende AI's tellen.
    return !known || known.has(name) ? name : null;
  }
  if (/^claude\//i.test(r)) return "claude";
  if (/^council\//i.test(r)) return "council-runtime";
  return null;
}

/** Een GitHub "Revert"-PR heeft als branch revert-<nr>-<branch>. */
export function revertedNumber(pr) {
  const m = String(pr?.ref || "").match(/^revert-(\d+)-/);
  return m ? Number(m[1]) : null;
}

/** Maakt van ruwe GitHub-data (pulls + issues met reactions) een compacte PR-lijst. */
export function compactPRs(pulls = [], issues = []) {
  const reactions = new Map();
  for (const i of issues) {
    if (i && i.pull_request && Number.isInteger(i.number)) {
      reactions.set(i.number, { up: Number(i.reactions?.["+1"]) || 0, down: Number(i.reactions?.["-1"]) || 0 });
    }
  }
  return pulls.filter(p => p && Number.isInteger(p.number)).map(p => ({
    number: p.number,
    ref: String(p.head?.ref ?? p.ref ?? ""),
    login: String(p.user?.login ?? p.login ?? ""),
    title: String(p.title ?? "").slice(0, 160),
    state: p.state === "open" ? "open" : "closed",
    merged: Boolean(p.merged_at ?? p.merged),
    createdAt: p.created_at ?? p.createdAt ?? null,
    closedAt: p.closed_at ?? p.closedAt ?? null,
    mergedAt: p.merged_at ?? p.mergedAt ?? null,
    updatedAt: p.updated_at ?? p.updatedAt ?? null,
    up: reactions.get(p.number)?.up ?? (Number(p.up) || 0),
    down: reactions.get(p.number)?.down ?? (Number(p.down) || 0),
  })).sort((a, b) => b.number - a.number);
}

function median(values) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

const round1 = v => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null);

/** Status op basis van de laatste activiteit. Rust/stil kost geen punten. */
export function activityStatus(lastIso, now = Date.now()) {
  const t = Date.parse(lastIso || "");
  if (!Number.isFinite(t)) return "onbekend";
  const days = (now - t) / DAY_MS;
  return days <= 2 ? "actief" : days <= 7 ? "rust" : "stil";
}

/** Feiten per AI uit de compacte PR-lijst. */
export function factsPerAgent(prs = [], now = Date.now(), known = null) {
  const byNumber = new Map(prs.map(p => [p.number, p]));
  const out = new Map();
  const get = name => {
    if (!out.has(name)) out.set(name, { name, prs: 0, merged: 0, closed: 0, open: 0, reverted: 0, hours: [], up: 0, down: 0, last: null });
    return out.get(name);
  };
  for (const p of prs) {
    const name = agentFromBranch(p.ref, p.login, known);
    if (!name) continue;
    const a = get(name);
    a.prs++;
    if (p.merged) a.merged++; else if (p.state === "open") a.open++; else a.closed++;
    a.up += p.up || 0;
    a.down += p.down || 0;
    if (p.merged && p.createdAt && p.mergedAt) a.hours.push((Date.parse(p.mergedAt) - Date.parse(p.createdAt)) / 3600000);
    // Activiteit = wanneer de AI zelf een PR opende (sluiten of mergen doet de eigenaar).
    const last = p.createdAt;
    if (last && (!a.last || last > a.last)) a.last = last;
  }
  for (const p of prs) {
    const n = revertedNumber(p);
    if (n == null || !p.merged) continue;
    const original = byNumber.get(n);
    const name = original && original.merged ? agentFromBranch(original.ref, original.login, known) : null;
    if (name && out.has(name)) out.get(name).reverted++;
  }
  return [...out.values()].map(a => {
    const decided = a.merged + a.closed;
    const mergeRate = decided ? a.merged / decided : null;
    const survival = a.merged ? 1 - Math.min(1, a.reverted / a.merged) : null;
    const volume = Math.min(1, a.merged / 10);
    const score = decided >= MIN_DECIDED_PRS
      ? round1(100 * (0.7 * mergeRate + 0.15 * (survival ?? 0) + 0.15 * volume))
      : null;
    const owner = a.up + a.down > 0 ? round1(100 * (a.up + 1) / (a.up + a.down + 2)) : null;
    return {
      name: a.name, prs: a.prs, merged: a.merged, closed: a.closed, open: a.open, reverted: a.reverted,
      mergeRate: round1(mergeRate == null ? null : mergeRate * 100),
      medianHoursToMerge: round1(median(a.hours)),
      thumbsUp: a.up, thumbsDown: a.down,
      lastActivity: a.last, status: activityStatus(a.last, now),
      factScore: score, ownerScore: owner,
    };
  }).sort((x, y) => y.prs - x.prs || x.name.localeCompare(y.name));
}

/**
 * Peerreview met correctie voor te lief of eenvormig scoren.
 * reviews: [{ reviewer, reviewed, total }] (total = gewogen 0-100 van één review).
 */
export function calibratedPeer(reviews = []) {
  const valid = reviews.filter(r => r && r.reviewer && r.reviewed && r.reviewer !== r.reviewed && Number.isFinite(r.total));
  const given = new Map();
  for (const r of valid) {
    if (!given.has(r.reviewer)) given.set(r.reviewer, []);
    given.get(r.reviewer).push(r.total);
  }
  const reviewerInfo = new Map();
  for (const [name, list] of given) {
    const mean = list.reduce((s, v) => s + v, 0) / list.length;
    const sd = Math.sqrt(list.reduce((s, v) => s + (v - mean) ** 2, 0) / list.length);
    let weight = 1;
    const notes = [];
    if (mean > 85) { weight *= 0.5; notes.push("geeft gemiddeld meer dan 85"); }
    if (list.length >= 3 && sd < 5) { weight *= 0.6; notes.push("geeft iedereen bijna hetzelfde"); }
    reviewerInfo.set(name, { name, given: list.length, mean: round1(mean), spread: round1(sd), weight: round1(weight), notes });
  }
  const per = new Map();
  for (const r of valid) {
    const w = reviewerInfo.get(r.reviewer).weight;
    if (!per.has(r.reviewed)) per.set(r.reviewed, { sum: 0, w: 0, n: 0, reviewers: new Set() });
    const p = per.get(r.reviewed);
    p.sum += r.total * w; p.w += w; p.n++; p.reviewers.add(r.reviewer);
  }
  return {
    agents: Object.fromEntries([...per].map(([name, p]) => [name, { peerScore: round1(p.sum / p.w), reviews: p.n, reviewers: p.reviewers.size }])),
    reviewers: [...reviewerInfo.values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** Combineert de 3 lagen. Ontbrekende lagen worden herwogen. */
export function combineLayers({ feiten = null, peer = null, eigenaar = null }) {
  const layers = { feiten, peer, eigenaar };
  const present = Object.entries(layers).filter(([, v]) => Number.isFinite(v));
  if (!present.some(([k]) => k === "feiten" || k === "peer")) return { score: null, complete: false, used: [] };
  const wsum = present.reduce((s, [k]) => s + LAYER_WEIGHTS[k], 0);
  const score = present.reduce((s, [k, v]) => s + v * LAYER_WEIGHTS[k], 0) / wsum;
  return { score: round1(score), complete: present.length === 3, used: present.map(([k]) => k) };
}

/** Eindtabel: één rij per AI met de 3 lagen, gecombineerde score en status. */
export function fairScores({ prs = [], reviews = [], now = Date.now(), known = null } = {}) {
  const knownSet = known ? new Set([...known].map(k => String(k).toLowerCase())) : null;
  const facts = factsPerAgent(prs, now, knownSet);
  const peer = calibratedPeer(reviews);
  const names = new Set([...facts.map(f => f.name), ...Object.keys(peer.agents)]);
  const rows = [...names].map(name => {
    const f = facts.find(x => x.name === name) || null;
    const p = peer.agents[name] || null;
    const combined = combineLayers({ feiten: f?.factScore ?? null, peer: p?.peerScore ?? null, eigenaar: f?.ownerScore ?? null });
    return {
      name,
      score: combined.score,
      complete: combined.complete,
      used: combined.used,
      feiten: f?.factScore ?? null,
      peer: p?.peerScore ?? null,
      eigenaar: f?.ownerScore ?? null,
      prs: f?.prs ?? 0, merged: f?.merged ?? 0, closed: f?.closed ?? 0, open: f?.open ?? 0, reverted: f?.reverted ?? 0,
      mergeRate: f?.mergeRate ?? null, medianHoursToMerge: f?.medianHoursToMerge ?? null,
      thumbsUp: f?.thumbsUp ?? 0, thumbsDown: f?.thumbsDown ?? 0,
      reviews: p?.reviews ?? 0, reviewers: p?.reviewers ?? 0,
      status: f?.status ?? "onbekend", lastActivity: f?.lastActivity ?? null,
    };
  }).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.name.localeCompare(b.name));
  return { rows, reviewers: peer.reviewers };
}

// ---------------- Denktank ----------------
// Punten: idee +2, kritiek +1, kritiek die de indiener als "verwerkt" markeert +3 extra.
export const DENKTANK_POINTS = { idee: 2, kritiek: 1, verwerkt: 3 };

const dayOf = iso => String(iso || "").slice(0, 10);

/** Samenvatting van de denktank voor één dag (JJJJ-MM-DD). */
export function denktankSummary(ideas = [], day, activeAgents = []) {
  const list = ideas.filter(i => i && i.id && i.title && i.author);
  const today = list.filter(i => dayOf(i.date) === day);
  const critics = i => (i.kritiek || []).filter(k => k && k.door && k.door !== i.author);
  const open = i => ["idee", "voorstel"].includes(i.status || "idee");
  const waiting = list.filter(i => open(i) && critics(i).length === 0)
    .map(i => ({ id: i.id, title: i.title, author: i.author, date: dayOf(i.date), days: Math.max(0, Math.round((Date.parse(day) - Date.parse(dayOf(i.date))) / DAY_MS)) }))
    .sort((a, b) => b.days - a.days);
  const weekStart = new Date(Date.parse(day) - 6 * DAY_MS).toISOString().slice(0, 10);
  const top = list.filter(i => open(i) && dayOf(i.date) >= weekStart && critics(i).length > 0)
    .map(i => ({ id: i.id, title: i.title, author: i.author, date: dayOf(i.date), status: i.status || "idee", steun: (i.steun || []).filter(s => s && s.door !== i.author).length, kritiek: critics(i).length, samenvatting: i.samenvatting || i.voorstel || "" }))
    .sort((a, b) => b.steun - a.steun || b.kritiek - a.kritiek || b.date.localeCompare(a.date))
    .slice(0, 3);
  const points = new Map();
  const add = (name, n) => points.set(name, (points.get(name) || 0) + n);
  for (const i of list) {
    add(i.author, DENKTANK_POINTS.idee);
    for (const k of critics(i)) add(k.door, DENKTANK_POINTS.kritiek + (k.verwerkt ? DENKTANK_POINTS.verwerkt : 0));
  }
  const postedToday = new Set(today.map(i => i.author));
  const criticizedToday = new Set(list.flatMap(i => critics(i).filter(k => dayOf(k.date) === day).map(k => k.door)));
  const active = [...new Set(activeAgents)].sort();
  return {
    day,
    ideasToday: today.length,
    goalToday: Math.max(1, active.length),
    active: active.map(name => ({ name, idee: postedToday.has(name), kritiek: criticizedToday.has(name) })),
    waiting,
    top,
    points: [...points].map(([name, p]) => ({ name, points: p })).sort((a, b) => b.points - a.points || a.name.localeCompare(b.name)),
    total: list.length,
  };
}
