// Geschiedenis zoeken (nieuwe werkorder 9, stappen 1-4): bouwt lokaal een index over
// chats (huidige chat + gearchiveerde sessies), zelfwerk-taken en hun artefacten
// (plan, gewijzigde bestanden, PR-link, resultaat, fout, checkpoint) en zoekt daarin
// met volledige zoektermen. Puur (geen DOM, geen netwerk, geen opslag): de aanroeper
// geeft `data` mee en krijgt resultaten terug. Alles blijft lokaal en gratis.
//
// - `buildHistoryIndex(data)` maakt een herbruikbare, serialiseerbare index.
// - `searchHistory(indexOfData, query, opts)` zoekt case- en accentongevoelig; alle
//   termen moeten voorkomen (AND). Elk resultaat bevat een snippet rond de eerste treffer.
// - `opts.types` filtert op "chat", "taak" of "artefact"; `from`/`to` op (lokale)
//   kalenderdag en `projectId` op project. Sorteren gebeurt deterministisch.

import { dayKey } from "./quota-ledger.js";
import { taskArtifacts } from "./task-timeline.js";

export const HISTORY_INDEX_VERSION = 1;
export const HISTORY_TYPES = Object.freeze(["chat", "taak", "artefact"]);

const ROLE_LABELS = Object.freeze({ user: "Gebruiker", assistant: "Raad", system: "Systeem" });
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 500;
const SNIPPET_MAX = 160;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const asArray = value => (Array.isArray(value) ? value : []);

/** Kleine tekst voor titels: whitespace samengevat en afgekapt met "…". */
function shortLine(value, max = 80) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  return text.length > max ? text.slice(0, Math.max(1, max - 1)).trimEnd() + "…" : text;
}

/** Lowercase zonder accenten; de positie in gewone tekst blijft daardoor gelijk. */
function fold(value) {
  return String(value ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Leest een tijdstip als epoch-ms: nummer, Date, ISO-string of de Nederlandse
 * datumnotatie van chatberichten ("24/12/2026, 02:00:00" of "24/12/2026 2:05").
 * Geeft null bij onzin of een onbestaande datum.
 */
export function parseHistoryTime(value) {
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isFinite(time) ? time : null;
  }
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  const nl = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+)(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (nl) {
    const day = Number(nl[1]);
    const month = Number(nl[2]);
    const year = Number(nl[3]);
    const hour = Number(nl[4]);
    const minute = Number(nl[5]);
    const second = nl[6] === undefined ? 0 : Number(nl[6]);
    if (hour > 23 || minute > 59 || second > 59) return null;
    const date = new Date(year, month - 1, day, hour, minute, second, 0);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date.getTime();
  }
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Geldige kalenderdag als "JJJJ-MM-DD", of null. */
function dayString(value) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!DATE_RE.test(text)) return null;
  const [year, month, day] = text.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return text;
}

/** Filtergrens als lokale kalenderdag: dagstring, ISO-datum, Date of epoch-ms. */
function boundDay(value) {
  if (value == null || value === "") return null;
  if (typeof value === "string") {
    const text = value.trim();
    if (DATE_RE.test(text)) return dayString(text);
    if (!text) return null;
  }
  const time = parseHistoryTime(value);
  return time === null ? null : dayKey(time);
}

function parseTypeFilter(types) {
  if (types == null || types === "") return null;
  const list = Array.isArray(types) ? types : [types];
  const cleaned = list.map(value => String(value ?? "").trim().toLowerCase());
  if (cleaned.some(value => value === "alle" || value === "all" || value === "*")) return null;
  return new Set(cleaned.filter(value => HISTORY_TYPES.includes(value)));
}

/** Zoektermen: lowercase, zonder accenten, gesplitst op niet-letters/cijfers. */
export function tokenizeHistoryQuery(query) {
  const folded = fold(query).trim();
  if (!folded) return [];
  const seen = new Set();
  const terms = [];
  for (const term of folded.split(/[^\p{L}\p{N}]+/u)) {
    if (!term || seen.has(term)) continue;
    seen.add(term);
    terms.push(term);
  }
  return terms;
}

function roleLabel(role, fallback = "Chat") {
  const key = String(role ?? "").trim().toLowerCase();
  return ROLE_LABELS[key] || shortLine(role, 40) || fallback;
}

function messageText(message) {
  return String(message?.text ?? message?.content ?? "").trim();
}

function addDoc(docs, doc) {
  const text = String(doc.text ?? "").trim();
  if (!text) return;
  const title = shortLine(doc.title, 120) || "Zonder titel";
  const ts = doc.ts === undefined ? null : doc.ts;
  const foldedTitle = fold(title);
  const foldedText = fold(text);
  docs.push({
    id: String(doc.id),
    type: doc.type,
    title,
    text,
    projectId: String(doc.projectId ?? ""),
    taskId: String(doc.taskId ?? ""),
    at: ts !== null ? new Date(ts).toISOString() : String(doc.at ?? ""),
    ts,
    foldedTitle,
    foldedText,
    foldedFlat: `${foldedTitle} ${foldedText}`.replace(/\s+/g, " ").trim(),
  });
}

/**
 * Bouwt een index over `data.chat`, `data.chatSessions` (beide als type "chat"),
 * `data.selfTasks` (type "taak") en de artefacten van elke taak (type "artefact").
 * De meegegeven `data` wordt niet aangeraakt. Een lege of beschadigde `data` geeft
 * een lege index in plaats van een fout.
 */
export function buildHistoryIndex(data) {
  const docs = [];
  const source = isObject(data) ? data : {};

  asArray(source.chat).forEach((raw, index) => {
    if (!isObject(raw)) return;
    const text = messageText(raw);
    if (!text) return;
    const ts = parseHistoryTime(raw.at);
    addDoc(docs, {
      id: `chat:${index}`,
      type: "chat",
      title: roleLabel(raw.role),
      text,
      projectId: raw.projectId ?? "",
      taskId: "",
      ts,
      at: raw.at ?? "",
    });
  });

  asArray(source.chatSessions).forEach((session, sessionIndex) => {
    if (!isObject(session)) return;
    const sessionAt = parseHistoryTime(session.at);
    const sessionTitle = shortLine(session.title, 80);
    asArray(session.messages).forEach((raw, messageIndex) => {
      if (!isObject(raw)) return;
      const text = messageText(raw);
      if (!text) return;
      const ownAt = parseHistoryTime(raw.at);
      const ts = ownAt !== null ? ownAt : sessionAt;
      addDoc(docs, {
        id: `sessie:${sessionIndex}:${messageIndex}`,
        type: "chat",
        title: sessionTitle || roleLabel(raw.role),
        text,
        projectId: raw.projectId || session.projectId || "",
        taskId: "",
        ts,
        at: raw.at ?? session.at ?? "",
      });
    });
  });

  asArray(source.selfTasks).forEach((task, taskIndex) => {
    if (!isObject(task)) return;
    const taskId = String(task.id ?? `taak-${taskIndex}`);
    let ts = null;
    for (const key of ["startedAt", "finishedAt", "createdAt", "at"]) {
      const time = parseHistoryTime(task[key]);
      if (time !== null && time > 0) {
        ts = time;
        break;
      }
    }
    const label = shortLine(task.text, 80) || "Taak";
    addDoc(docs, {
      id: `taak:${taskIndex}`,
      type: "taak",
      title: `Taak: ${label}`,
      text: [task.text, task.track].map(value => String(value ?? "").trim()).filter(Boolean).join("\n"),
      projectId: task.projectId ?? "",
      taskId,
      ts,
      at: task.at ?? "",
    });

    taskArtifacts(task).forEach((artifact, artifactIndex) => {
      if (!isObject(artifact)) return;
      const parts = [];
      if (artifact.label) parts.push(String(artifact.label));
      if (artifact.value) parts.push(String(artifact.value));
      if (Array.isArray(artifact.files)) parts.push(artifact.files.map(value => String(value ?? "")).join(" "));
      if (artifact.url) parts.push(String(artifact.url));
      if (artifact.branch) parts.push(String(artifact.branch));
      if (artifact.commit) parts.push(String(artifact.commit));
      addDoc(docs, {
        id: `artefact:${taskIndex}:${artifactIndex}`,
        type: "artefact",
        title: `${label} — ${shortLine(artifact.label || artifact.kind || "Artefact", 40)}`,
        text: parts.join("\n"),
        projectId: task.projectId ?? "",
        taskId,
        ts,
        at: task.at ?? "",
      });
    });
  });

  return { version: HISTORY_INDEX_VERSION, docs };
}

function countOccurrences(haystack, needle) {
  if (!needle) return 0;
  let count = 0;
  let from = 0;
  while (from <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, from);
    if (index < 0) break;
    count += 1;
    from = index + needle.length;
  }
  return count;
}

/**
 * Kort stukje tekst rond de eerste treffer: whitespace samengevat, "…" waar er
 * afgekapt is en zonder midden in een woord te snijden waar dat kan.
 */
function makeSnippet(text, terms) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= SNIPPET_MAX) return clean;
  const folded = fold(clean);
  let hit = -1;
  for (const term of terms) {
    const index = folded.indexOf(term);
    if (index >= 0 && (hit < 0 || index < hit)) hit = index;
  }
  if (hit < 0) return clean.slice(0, SNIPPET_MAX - 1).trimEnd() + "…";
  let start = Math.max(0, hit - 50);
  let end = Math.min(clean.length, start + SNIPPET_MAX);
  if (end < clean.length) {
    const space = clean.lastIndexOf(" ", end);
    if (space > hit + 2) end = space;
  }
  if (start > 0) {
    const space = clean.indexOf(" ", start);
    if (space >= 0 && space < hit) start = space + 1;
  }
  let snippet = clean.slice(start, end).trim();
  if (start > 0) snippet = "…" + snippet;
  if (end < clean.length) snippet = snippet + "…";
  return snippet;
}

function compareText(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareTsDesc(a, b) {
  const at = a.ts ?? null;
  const bt = b.ts ?? null;
  if (at === bt) return 0;
  if (at === null) return 1;
  if (bt === null) return -1;
  return bt - at;
}

function isIndex(value) {
  return isObject(value) && value.version !== undefined && Array.isArray(value.docs);
}

/**
 * Doorzoekt de geschiedenis. `source` is `data` of een eerder gebouwde index.
 * Geeft `{ query, terms, total, results }` terug; `total` telt alle treffers en
 * `results` is het gevraagde venster (`offset`, `limit`, standaard 50, max 500).
 * Elke treffer: `{ id, type, title, snippet, at, ts, projectId, taskId, score }`.
 * Ongeldige filters worden genegeerd; een onbekend type levert geen treffers op.
 * Zonder (bruikbare) zoektermen is het resultaat leeg.
 */
export function searchHistory(source, query, options = {}) {
  const index = isIndex(source) ? source : buildHistoryIndex(source);
  const queryText = String(query ?? "").trim();
  const terms = tokenizeHistoryQuery(query);
  if (!terms.length) return { query: queryText, terms: [], total: 0, results: [] };
  const opts = isObject(options) ? options : {};
  const typeSet = parseTypeFilter(opts.types);
  const fromDay = boundDay(opts.from);
  const toDay = boundDay(opts.to);
  const project = String(opts.projectId ?? "").trim();
  const limitRaw = Number(opts.limit);
  const limit = Number.isFinite(limitRaw) ? Math.max(0, Math.min(MAX_LIMIT, Math.trunc(limitRaw))) : DEFAULT_LIMIT;
  const offsetRaw = Number(opts.offset);
  const offset = Number.isFinite(offsetRaw) ? Math.max(0, Math.trunc(offsetRaw)) : 0;
  const phrase = terms.length > 1 ? terms.join(" ") : "";
  const dateFiltered = Boolean(fromDay || toDay);
  const matched = [];

  for (const doc of asArray(index.docs)) {
    if (!isObject(doc)) continue;
    if (typeSet && !typeSet.has(doc.type)) continue;
    if (project && String(doc.projectId ?? "") !== project) continue;
    if (dateFiltered) {
      if (doc.ts === null || doc.ts === undefined) continue;
      const day = dayKey(doc.ts);
      if (fromDay && day < fromDay) continue;
      if (toDay && day > toDay) continue;
    }
    const title = String(doc.foldedTitle ?? fold(doc.title));
    const text = String(doc.foldedText ?? fold(doc.text));
    let score = 0;
    let hasAll = true;
    for (const term of terms) {
      const inTitle = countOccurrences(title, term);
      const inText = countOccurrences(text, term);
      if (inTitle + inText === 0) {
        hasAll = false;
        break;
      }
      score += inText + 3 * inTitle;
    }
    if (!hasAll) continue;
    if (phrase) {
      const flat = String(doc.foldedFlat ?? `${title} ${text}`.replace(/\s+/g, " "));
      if (flat.includes(phrase)) score += 5;
    }
    matched.push({
      id: String(doc.id ?? ""),
      type: doc.type,
      title: String(doc.title ?? ""),
      snippet: makeSnippet(doc.text || doc.title, terms),
      at: String(doc.at ?? ""),
      ts: doc.ts ?? null,
      projectId: String(doc.projectId ?? ""),
      taskId: String(doc.taskId ?? ""),
      score,
    });
  }

  matched.sort((a, b) => b.score - a.score || compareTsDesc(a, b) || compareText(a.id, b.id));
  return {
    query: queryText,
    terms,
    total: matched.length,
    results: matched.slice(offset, offset + limit),
  };
}
