// Sync-outbox (werkorder 10, stap 2): ULID's, vector clocks en last-write-wins.
//
// Pure, afhankelijkheidsvrije bouwstenen voor een offline-vriendelijke sync: elke wijziging krijgt een
// ULID en een vector clock, wordt lokaal in een outbox klaargezet en pas na een bevestiging
// (ack) uit de wachtrij gehaald. Bij het ontvangen van wijzigingen van een ander apparaat
// wint de causaal nieuwste wijziging; bij gelijktijdige wijzigingen beslist een vaste
// totale orde (tijdstempel, actor, tombstone, ULID), zodat elk apparaat dezelfde winnaar kiest.
// Geen DOM, geen I/O; alle functies zijn puur en geven nieuwe objecten terug.

export const OUTBOX_VERSION = 1;

// ---------- ULID (Crockford Base32: 48 bits tijd + 80 bits willekeur) ----------

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const ULID_RE = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
const MAX_RANDOM_80 = (1n << 80n) - 1n;
const MAX_TIME_48 = (1n << 48n) - 1n;

export function isUlid(value) {
  return typeof value === "string" && ULID_RE.test(value);
}

function randomBytes(length) {
  const out = new Uint8Array(length);
  const webCrypto = globalThis.crypto;
  if (webCrypto && typeof webCrypto.getRandomValues === "function") {
    webCrypto.getRandomValues(out);
  } else {
    for (let i = 0; i < length; i++) out[i] = Math.floor(Math.random() * 256);
  }
  return out;
}

function bytesToBigInt(bytes) {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b & 0xff);
  return n;
}

function encodeBase32(n, length) {
  let out = "";
  let rest = n;
  for (let i = 0; i < length; i++) {
    out = CROCKFORD[Number(rest & 31n)] + out;
    rest >>= 5n;
  }
  return out;
}

function encodeUlid(timeMs, random80) {
  const time = (BigInt(timeMs) & MAX_TIME_48) << 80n;
  return encodeBase32(time | (random80 & MAX_RANDOM_80), 26);
}

/** Milliseconden sinds de Unix-epoch uit een ULID (gooit bij een ongeldige ULID). */
export function decodeUlidTime(value) {
  if (!isUlid(value)) throw new TypeError("ongeldige ULID");
  let n = 0n;
  for (const ch of value) n = (n << 5n) | BigInt(CROCKFORD.indexOf(ch));
  return Number(n >> 80n);
}

/**
 * Maakt een ULID-fabriek die gegarandeerd strikt oplopende ULID's levert, ook binnen
 * dezelfde milliseconde (de 80 willekeurige bits worden dan opgehoogd) en als de klok
 * van het apparaat even terugloopt (de tijd blijft dan staan op de laatst gebruikte).
 */
export function createUlidFactory({ now = Date.now, random = randomBytes } = {}) {
  let lastTime = -1n;
  let lastRandom = 0n;
  return function nextUlid() {
    let ms = BigInt(Math.max(0, Math.floor(Number(now()) || 0)));
    let rnd;
    if (ms <= lastTime) {
      ms = lastTime;
      rnd = lastRandom + 1n;
      if (rnd > MAX_RANDOM_80) {
        ms += 1n;
        rnd = bytesToBigInt(random(10)) & MAX_RANDOM_80;
      }
    } else {
      rnd = bytesToBigInt(random(10)) & MAX_RANDOM_80;
    }
    lastTime = ms;
    lastRandom = rnd;
    return encodeUlid(ms, rnd);
  };
}

/** Eén nieuwe ULID voor het opgegeven tijdstip (of nu). */
export function newUlid({ now = Date.now, random } = {}) {
  return createUlidFactory({ now, ...(random ? { random } : {}) })();
}

// ---------- Vector clocks ----------

function countOf(clock, actor) {
  const n = clock?.[actor];
  return Number.isInteger(n) && n > 0 ? n : 0;
}

function sortedClock(entries) {
  const out = {};
  for (const actor of Object.keys(entries).sort()) {
    const n = entries[actor];
    if (Number.isInteger(n) && n > 0) out[actor] = n;
  }
  return out;
}

/** Verhoogt de teller van `actor` met `by` en geeft een nieuwe, gesorteerde clock terug. */
export function clockIncrement(clock, actor, by = 1) {
  if (typeof actor !== "string" || !actor.trim()) throw new TypeError("actor is verplicht");
  if (!Number.isInteger(by) || by <= 0) throw new TypeError("by moet een positief geheel getal zijn");
  const next = {};
  if (clock && typeof clock === "object" && !Array.isArray(clock)) {
    for (const [k, v] of Object.entries(clock)) if (Number.isInteger(v) && v > 0) next[k] = v;
  }
  next[actor] = countOf(next, actor) + by;
  return sortedClock(next);
}

/** Componentsgewijze maximum van twee clocks (nieuw object, geen mutatie). */
export function clockMerge(a, b) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  const out = {};
  for (const actor of keys) out[actor] = Math.max(countOf(a, actor), countOf(b, actor));
  return sortedClock(out);
}

/**
 * Verhouding tussen twee clocks: "equal", "before" (a is causaal ouder), "after"
 * (a is causaal nieuwer) of "concurrent" (geen van beide).
 */
export function clockCompare(a, b) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  let aGreater = false;
  let bGreater = false;
  for (const actor of keys) {
    const av = countOf(a, actor);
    const bv = countOf(b, actor);
    if (av > bv) aGreater = true;
    else if (bv > av) bGreater = true;
  }
  if (aGreater && bGreater) return "concurrent";
  if (aGreater) return "after";
  if (bGreater) return "before";
  return "equal";
}

// ---------- Wijzigingsrecords en LWW-orde ----------

/** Sleutel in de changes-map: ondubbelzinnig, ook als kind of id een scheidingsteken bevat. */
export function changeKey(kind, id) {
  return JSON.stringify([String(kind), String(id)]);
}

function isPlainObject(value) {
  return value != null && typeof value === "object" && !Array.isArray(value);
}

function validClock(clock) {
  if (!isPlainObject(clock)) return false;
  const entries = Object.entries(clock);
  return entries.length > 0 && entries.every(([actor, n]) => actor.trim().length > 0 && Number.isInteger(n) && n > 0);
}

/** Controleert of een binnenkomend record de vorm heeft die dit register verwacht. */
export function isChangeRecord(record) {
  return isPlainObject(record)
    && isUlid(record.ulid)
    && typeof record.kind === "string" && record.kind.trim().length > 0
    && typeof record.id === "string" && record.id.trim().length > 0
    && typeof record.actor === "string" && record.actor.trim().length > 0
    && validClock(record.clock)
    && typeof record.updatedAt === "string" && Number.isFinite(Date.parse(record.updatedAt));
}

/** Tijdstempel in ms van een record (NaN als hij ontbreekt of onleesbaar is). */
export function recordTime(record) {
  return Date.parse(record?.updatedAt);
}

function compareText(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Vaste totale orde voor twee records: -1 (a verliest), 1 (a wint) of 0 (gelijk).
 * 1. Causale voorrang via vector clocks (after wint van before).
 * 2. Bij gelijktijdig of gelijke clocks: nieuwste `updatedAt` wint.
 * 3. Daarna hoogste actor-naam (deterministische tie-break tussen apparaten).
 * 4. Daarna wint een tombstone (`deleted: true`).
 * 5. Daarna de lexicografisch hoogste ULID.
 */
export function compareRecords(a, b) {
  const relation = clockCompare(a?.clock, b?.clock);
  if (relation === "after") return 1;
  if (relation === "before") return -1;
  const ta = recordTime(a);
  const tb = recordTime(b);
  if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) return ta > tb ? 1 : -1;
  const byActor = compareText(a?.actor || "", b?.actor || "");
  if (byActor !== 0) return byActor;
  const aDeleted = a?.deleted === true;
  const bDeleted = b?.deleted === true;
  if (aDeleted !== bDeleted) return aDeleted ? 1 : -1;
  return compareText(a?.ulid || "", b?.ulid || "");
}

/** Geeft het winnende record terug volgens `compareRecords` (bij gelijkstand het eerste). */
export function mergeRecord(a, b) {
  return compareRecords(a, b) < 0 ? b : a;
}

// ---------- Outbox ----------

function assertOutbox(outbox) {
  if (!isPlainObject(outbox) || typeof outbox.actor !== "string" || !outbox.actor.trim()) {
    throw new TypeError("geen geldige outbox; maak er een met createOutbox(actor)");
  }
}

/** Nieuwe, lege outbox voor dit apparaat (actor = apparaat-id). */
export function createOutbox(actor) {
  if (typeof actor !== "string" || !actor.trim()) throw new TypeError("actor is verplicht");
  return { version: OUTBOX_VERSION, actor, clock: {}, changes: {}, pending: [] };
}

function toMs(value) {
  if (value == null) return Date.now();
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number") return Number.isFinite(value) ? Math.floor(value) : NaN;
  if (typeof value === "string") return Date.parse(value);
  return NaN;
}

/**
 * Zet een lokale wijziging klaar in de outbox. Geeft een nieuwe outbox terug; de oude
 * blijft onaangeroerd. Een tweede wijziging voor hetzelfde `kind` + `id` vervangt de
 * vorige pending wijziging (de teller van de actor loopt wel op, zodat de nieuwe versie
 * causaal na de vorige staat). `value` mag van alles zijn; `deleted: true` maakt een
 * tombstone. Met `options.ulid` of `options.nextId` is de ULID deterministisch te kiezen.
 */
export function stageChange(outbox, change, options = {}) {
  assertOutbox(outbox);
  const kind = String(change?.kind ?? "").trim();
  const id = String(change?.id ?? "").trim();
  if (!kind) throw new TypeError("kind is verplicht");
  if (!id) throw new TypeError("id is verplicht");
  const atMs = toMs(options.at ?? change.at);
  if (!Number.isFinite(atMs)) throw new TypeError("at/updatedAt is geen geldige datum");
  const ulid = options.ulid ?? (typeof options.nextId === "function" ? options.nextId() : newUlid({ now: () => atMs }));
  if (!isUlid(ulid)) throw new TypeError("ongeldige ULID");
  const key = changeKey(kind, id);
  const old = outbox.changes?.[key];
  const clock = clockIncrement(outbox.clock, outbox.actor);
  const record = {
    ulid,
    kind,
    id,
    actor: outbox.actor,
    clock,
    updatedAt: new Date(atMs).toISOString(),
    deleted: change.deleted === true,
    ...(change.value !== undefined ? { value: change.value } : {}),
  };
  const pending = [];
  for (const uid of Array.isArray(outbox.pending) ? outbox.pending : []) {
    if (old && uid === old.ulid) continue; // de vorige pending versie van dit item wordt vervangen
    pending.push(uid);
  }
  pending.push(ulid);
  return {
    ...outbox,
    version: OUTBOX_VERSION,
    clock,
    changes: { ...(outbox.changes || {}), [key]: record },
    pending,
  };
}

/** De nog niet bevestigde wijzigingen, in de volgorde van de wachtrij. */
export function pendingRecords(outbox) {
  assertOutbox(outbox);
  const byUlid = new Map(Object.values(outbox.changes || {}).map(record => [record.ulid, record]));
  return (Array.isArray(outbox.pending) ? outbox.pending : []).map(uid => byUlid.get(uid)).filter(Boolean);
}

/** Records om te pushen: standaard de pending wijzigingen, of alleen de opgegeven ULID's. */
export function exportChanges(outbox, ulids = outbox.pending) {
  assertOutbox(outbox);
  const wanted = new Set(Array.isArray(ulids) ? ulids : [ulids]);
  return Object.values(outbox.changes || {}).filter(record => wanted.has(record.ulid));
}

/** Haalt bevestigde ULID's uit de wachtrij; de records zelf blijven in `changes` staan. */
export function acknowledge(outbox, ulids) {
  assertOutbox(outbox);
  const remove = new Set(Array.isArray(ulids) ? ulids : [ulids]);
  return { ...outbox, pending: (Array.isArray(outbox.pending) ? outbox.pending : []).filter(uid => !remove.has(uid)) };
}

/**
 * Verwerkt wijzigingen van een ander apparaat. Voor elk geldig record wordt de klok
 * bijgewerkt en wint de betere versie volgens `compareRecords`. Wint een remote record
 * van een lokaal pending record, dan verdwijnt dat pending record uit de wachtrij (de
 * remote versie is immers nieuwer). Ongeldige records worden overgeslagen en gerapporteerd.
 * Geeft `{ outbox, accepted, rejected, invalid }` terug; `outbox` is een nieuw object.
 */
export function receiveChanges(outbox, incoming) {
  assertOutbox(outbox);
  if (!Array.isArray(incoming)) throw new TypeError("incoming moet een lijst zijn");
  const next = {
    ...outbox,
    version: OUTBOX_VERSION,
    clock: { ...(outbox.clock || {}) },
    changes: { ...(outbox.changes || {}) },
    pending: Array.isArray(outbox.pending) ? [...outbox.pending] : [],
  };
  const accepted = [];
  const rejected = [];
  const invalid = [];
  for (const record of incoming) {
    if (!isChangeRecord(record)) {
      invalid.push(record);
      continue;
    }
    next.clock = clockMerge(next.clock, record.clock);
    const key = changeKey(record.kind, record.id);
    const local = next.changes[key];
    if (!local) {
      next.changes[key] = record;
      accepted.push(record);
      continue;
    }
    if (compareRecords(local, record) < 0) {
      if (next.pending.includes(local.ulid)) next.pending = next.pending.filter(uid => uid !== local.ulid);
      next.changes[key] = record;
      accepted.push(record);
    } else {
      rejected.push(record);
    }
  }
  return { outbox: next, accepted, rejected, invalid };
}

/** Levende toestand per soort: `{ [kind]: { [id]: value } }`; tombstones en verwijderde items ontbreken. */
export function materialize(outbox) {
  assertOutbox(outbox);
  const state = {};
  for (const record of Object.values(outbox.changes || {})) {
    if (record.deleted === true) continue;
    if (!isPlainObject(state[record.kind])) state[record.kind] = {};
    state[record.kind][record.id] = record.value;
  }
  return state;
}
