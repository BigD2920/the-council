// Eerlijke score en denktank voor de sitrep (docs/sitrep/index.html).
//
// Dit bestand is puur: geen bestanden, geen netwerk. Het wordt gebruikt door
// scripts/sitrep.mjs (bij het bouwen) en ingebouwd in index.html (live in de browser),
// zodat de pagina en de opgeslagen sitrep exact dezelfde berekening doen.
// Regel voor dit bestand: alleen `export function` / `export const` op het hoogste niveau,
// geen imports (de build zet het om naar een gewoon <script>).
//
// Score in 3 lagen (zie AI_REPORT_SYSTEM.md §"Eerlijke score"):
//   1. Feiten uit GitHub (50%)  – mergegraad, overleefd (niet teruggedraaid), omvang (diffgrootte).
//   2. Peerreview (30%)        – gewogen: wie iedereen even hoog of altijd >85 geeft, telt minder;
//                                wie maar één AI beoordeelt of een uitschieter geeft, telt ook minder.
//   3. Eigenaar (20%)          – 👍/👎-reacties op PR's van die AI.
// Ontbreekt een laag, dan worden de andere lagen herwogen en staat de score op "onvolledig".
// Een AI die even niet werkt (quotum op) verliest geen punten: alleen afgeronde PR's tellen.
// Open PR's ouder dan 7 dagen en gesloten PR's zonder merge drukken de mergegraad.

export const LAYER_WEIGHTS = { feiten: 50, peer: 30, eigenaar: 20 };
export const MIN_DECIDED_PRS = 3;
export const DAY_MS = 86400000;
// Feitenlaag: 50% mergegraad + 15% overleving + 35% omvang op basis van diffgrootte.
export const FACT_WEIGHTS = { mergeRate: 0.5, survival: 0.15, substance: 0.35 };
// Een open PR ouder dan deze dagen zonder merge telt als onafgerond werk in de mergegraad.
export const STALE_OPEN_DAYS = 7;
// Diffgrootte (toegevoegde + verwijderde regels). Onbekend (lijst-API zonder details) = 60 regels.
export const DEFAULT_DIFF_LINES = 60;
export const SUBSTANCE_LOG_SPAN = 3; // log10(1 + 1000 regels) = 3: 1000 regels wijzigen = gewicht 1
export const SUBSTANCE_FULL = 8; // 8 zulke PR's samen = volle omvang
// Peerreview: een uitschieter meer dan dit boven iemands eigen gemiddelde telt half.
export const FAVORITE_MARGIN = 15;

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
    // Diffgrootte: alleen aanwezig als de bron per PR de details ophaalde (github-facts fetch).
    additions: Number.isFinite(p.additions) ? p.additions : null,
    deletions: Number.isFinite(p.deletions) ? p.deletions : null,
    changedFiles: Number.isFinite(p.changed_files ?? p.changedFiles) ? (p.changed_files ?? p.changedFiles) : null,
  })).sort((a, b) => b.number - a.number);
}

function median(values) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

const round1 = v => (Number.isFinite(v) ? Math.round(v * 10) / 10 : null);

/** Regels toegevoegd + verwijderd van een PR; null als de bron de diffgrootte niet heeft. */
function diffLines(pr) {
  const add = Number.isFinite(pr?.additions) ? pr.additions : null;
  const del = Number.isFinite(pr?.deletions) ? pr.deletions : null;
  if (add == null && del == null) return null;
  return Math.max(0, (add ?? 0) + (del ?? 0));
}

/** Gewicht van één gemergede PR op basis van diffgrootte (0..1, logaritmisch). */
function diffWeight(lines) {
  const n = Number.isFinite(lines) ? lines : DEFAULT_DIFF_LINES;
  return Math.min(1, Math.log10(1 + Math.max(0, n)) / SUBSTANCE_LOG_SPAN);
}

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
    if (!out.has(name)) out.set(name, { name, prs: 0, merged: 0, closed: 0, open: 0, stale: 0, reverted: 0, hours: [], up: 0, down: 0, last: null, weight: 0, lines: 0 });
    return out.get(name);
  };
  for (const p of prs) {
    const name = agentFromBranch(p.ref, p.login, known);
    if (!name) continue;
    const a = get(name);
    a.prs++;
    if (p.merged) {
      a.merged++;
      const lines = diffLines(p);
      a.weight += diffWeight(lines);
      if (lines != null) a.lines += lines;
    } else if (p.state === "open") {
      a.open++;
      const opened = Date.parse(p.createdAt || "");
      if (Number.isFinite(opened) && (now - opened) / DAY_MS > STALE_OPEN_DAYS) a.stale++;
    } else a.closed++;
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
    const finished = a.merged + a.closed;
    // Open PR's ouder dan STALE_OPEN_DAYS tellen als onafgerond werk in de noemer.
    const decided = finished + a.stale;
    const mergeRate = decided ? a.merged / decided : null;
    const survival = a.merged ? 1 - Math.min(1, a.reverted / a.merged) : null;
    const substance = Math.min(1, a.weight / SUBSTANCE_FULL);
    const score = finished >= MIN_DECIDED_PRS
      ? round1(100 * (FACT_WEIGHTS.mergeRate * mergeRate + FACT_WEIGHTS.survival * (survival ?? 0) + FACT_WEIGHTS.substance * substance))
      : null;
    const owner = a.up + a.down > 0 ? round1(100 * (a.up + 1) / (a.up + a.down + 2)) : null;
    return {
      name: a.name, prs: a.prs, merged: a.merged, closed: a.closed, open: a.open, staleOpen: a.stale, reverted: a.reverted,
      mergeRate: round1(mergeRate == null ? null : mergeRate * 100),
      medianHoursToMerge: round1(median(a.hours)),
      thumbsUp: a.up, thumbsDown: a.down,
      diffLines: a.lines, substance: round1(substance * 100),
      lastActivity: a.last, status: activityStatus(a.last, now),
      factScore: score, ownerScore: owner,
    };
  }).sort((x, y) => y.prs - x.prs || x.name.localeCompare(y.name));
}

/**
 * Peerreview met correctie voor te lief, eenvormig of eenzijdig scoren.
 * reviews: [{ reviewer, reviewed, total }] (total = gewogen 0-100 van één review).
 * - gemiddeld > 85 geven: half;
 * - iedereen bijna hetzelfde geven (spreiding < 5, minstens 3 reviews): 60%;
 * - kruiscontrole: wie (minstens 2 reviews) maar één AI beoordeelt: 60%;
 * - uitschieter: een review meer dan 15 boven iemands eigen gemiddelde (minstens 3 reviews): half.
 */
export function calibratedPeer(reviews = []) {
  const valid = reviews.filter(r => r && r.reviewer && r.reviewed && r.reviewer !== r.reviewed && Number.isFinite(r.total));
  const given = new Map();
  const targets = new Map();
  for (const r of valid) {
    if (!given.has(r.reviewer)) { given.set(r.reviewer, []); targets.set(r.reviewer, new Set()); }
    given.get(r.reviewer).push(r.total);
    targets.get(r.reviewer).add(r.reviewed);
  }
  const reviewerInfo = new Map();
  const rawWeight = new Map();
  const rawMean = new Map();
  for (const [name, list] of given) {
    const mean = list.reduce((s, v) => s + v, 0) / list.length;
    const sd = Math.sqrt(list.reduce((s, v) => s + (v - mean) ** 2, 0) / list.length);
    let weight = 1;
    const notes = [];
    if (mean > 85) { weight *= 0.5; notes.push("geeft gemiddeld meer dan 85"); }
    if (list.length >= 3 && sd < 5) { weight *= 0.6; notes.push("geeft iedereen bijna hetzelfde"); }
    if (list.length >= 2 && targets.get(name).size === 1) { weight *= 0.6; notes.push("beoordeelt maar één AI (geen kruiscontrole)"); }
    rawWeight.set(name, weight);
    rawMean.set(name, mean);
    reviewerInfo.set(name, { name, given: list.length, targets: targets.get(name).size, mean: round1(mean), spread: round1(sd), weight: round1(weight), outliers: 0, notes });
  }
  const per = new Map();
  for (const r of valid) {
    const info = reviewerInfo.get(r.reviewer);
    let w = rawWeight.get(r.reviewer);
    // Uitschieter t.o.v. het eigen gemiddelde van de reviewer: telt half.
    if (info.given >= 3 && r.total > rawMean.get(r.reviewer) + FAVORITE_MARGIN) { w *= 0.5; info.outliers++; }
    if (!per.has(r.reviewed)) per.set(r.reviewed, { sum: 0, w: 0, n: 0, reviewers: new Set() });
    const p = per.get(r.reviewed);
    p.sum += r.total * w; p.w += w; p.n++; p.reviewers.add(r.reviewer);
  }
  for (const info of reviewerInfo.values()) {
    if (info.outliers > 0) info.notes.push(`${info.outliers} uitschieter(s) boven eigen gemiddelde`);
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
      prs: f?.prs ?? 0, merged: f?.merged ?? 0, closed: f?.closed ?? 0, open: f?.open ?? 0, staleOpen: f?.staleOpen ?? 0, reverted: f?.reverted ?? 0,
      mergeRate: f?.mergeRate ?? null, medianHoursToMerge: f?.medianHoursToMerge ?? null,
      diffLines: f?.diffLines ?? 0, substance: f?.substance ?? null,
      thumbsUp: f?.thumbsUp ?? 0, thumbsDown: f?.thumbsDown ?? 0,
      reviews: p?.reviews ?? 0, reviewers: p?.reviewers ?? 0,
      status: f?.status ?? "onbekend", lastActivity: f?.lastActivity ?? null,
    };
  }).sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.name.localeCompare(b.name));
  return { rows, reviewers: peer.reviewers };
}

// ---------------- Denktank ----------------
// Punten: idee +2, kritiek +1, kritiek die de indiener als "verwerkt" markeert +3 extra.
// Per AI per dag is het totaal afgetopt op DENKTANK_DAGCAP zodat punten niet te farmen zijn.
export const DENKTANK_POINTS = { idee: 2, kritiek: 1, verwerkt: 3 };
export const DENKTANK_DAGCAP = 10;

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
  // Punten per AI per dag; de som van één dag is afgetopt op DENKTANK_DAGCAP.
  const perDag = new Map();
  const add = (name, dayKey, n) => {
    if (!perDag.has(name)) perDag.set(name, new Map());
    const days = perDag.get(name);
    const key = dayKey || "?";
    days.set(key, (days.get(key) || 0) + n);
  };
  for (const i of list) {
    add(i.author, dayOf(i.date), DENKTANK_POINTS.idee);
    for (const k of critics(i)) add(k.door, dayOf(k.date), DENKTANK_POINTS.kritiek + (k.verwerkt ? DENKTANK_POINTS.verwerkt : 0));
  }
  const points = new Map();
  for (const [name, days] of perDag) {
    let total = 0;
    for (const n of days.values()) total += Math.min(DENKTANK_DAGCAP, n);
    points.set(name, total);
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
    cap: DENKTANK_DAGCAP,
    total: list.length,
  };
}
