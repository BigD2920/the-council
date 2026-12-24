import test from "node:test";
import assert from "node:assert/strict";
import {
  OUTBOX_VERSION,
  isUlid,
  decodeUlidTime,
  createUlidFactory,
  newUlid,
  clockIncrement,
  clockMerge,
  clockCompare,
  changeKey,
  isChangeRecord,
  recordTime,
  compareRecords,
  mergeRecord,
  createOutbox,
  stageChange,
  pendingRecords,
  exportChanges,
  acknowledge,
  receiveChanges,
  materialize,
} from "../src/sync-outbox.js";

const T0 = 1767225600000; // 2026-01-01T00:00:00.000Z
const bytes = (fill = 7) => () => new Uint8Array(10).fill(fill);
const ids = (start = T0, fill = 7) => createUlidFactory({ now: () => start, random: bytes(fill) });

test("ULID is 26 tekens Crockford Base32 en codeert de tijdstempel in de eerste 10 tekens", () => {
  const make = ids(T0, 42);
  const a = make();
  assert.equal(a.length, 26);
  assert.ok(isUlid(a));
  assert.equal(decodeUlidTime(a), T0);
  assert.match(a, /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/);
  for (const fout of ["", "kort", a.toLowerCase(), "8" + a.slice(1), "0" + a.slice(1).replace(/[0-9A-HJKMNP-TV-Z]/g, "I"), "0" + a.slice(1).replace(/[0-9A-HJKMNP-TV-Z]/g, "L"), null, 123]) {
    assert.equal(isUlid(fout), false, `afgekeurd: ${String(fout).slice(0, 12)}`);
  }
  assert.throws(() => decodeUlidTime("geen-ulid"), TypeError);
  const nu = newUlid({ now: () => T0 });
  assert.ok(isUlid(nu));
  assert.equal(decodeUlidTime(nu), T0);
});

test("createUlidFactory levert strikt oplopende ULID's binnen dezelfde milliseconde en bij een teruglopende klok", () => {
  let nu = T0;
  const make = createUlidFactory({ now: () => nu, random: bytes(1) });
  const lijst = Array.from({ length: 5 }, () => make());
  assert.equal(new Set(lijst).size, 5, "geen dubbele ULID's");
  for (let i = 1; i < lijst.length; i++) {
    assert.ok(lijst[i - 1] < lijst[i], "lexicografisch oplopend");
    assert.equal(decodeUlidTime(lijst[i]), T0, "zelfde milliseconde");
  }
  nu = T0 - 60_000; // klok loopt terug
  const naTerugloop = make();
  assert.ok(naTerugloop > lijst[lijst.length - 1], "blijft oplopen");
  assert.equal(decodeUlidTime(naTerugloop), T0, "gebruikt de laatst bekende tijd");
  nu = T0 + 1;
  const volgende = make();
  assert.equal(decodeUlidTime(volgende), T0 + 1);
  assert.ok(volgende > naTerugloop);
});

test("createUlidFactory loopt over naar de volgende milliseconde als de 80 random bits volloopt", () => {
  let aanroep = 0;
  const make = createUlidFactory({
    now: () => T0,
    random: () => new Uint8Array(10).fill(aanroep++ === 0 ? 0xff : 0x00),
  });
  const eerste = make();
  const tweede = make();
  const derde = make();
  assert.equal(decodeUlidTime(eerste), T0);
  assert.equal(decodeUlidTime(tweede), T0 + 1, "over-loop naar de volgende ms");
  assert.equal(decodeUlidTime(derde), T0 + 1);
  assert.ok(eerste < tweede && tweede < derde);
  assert.ok(isUlid(eerste) && isUlid(tweede) && isUlid(derde));
});

test("clockIncrement en clockMerge zijn puur en houden de sleutels gesorteerd", () => {
  const begin = { b: 2, a: 1 };
  const opgehoogd = clockIncrement(begin, "a");
  assert.deepEqual(opgehoogd, { a: 2, b: 2 });
  assert.deepEqual(Object.keys(opgehoogd), ["a", "b"], "gesorteerde sleutels voor stabiele JSON");
  assert.deepEqual(begin, { b: 2, a: 1 }, "invoer niet gemuteerd");
  assert.deepEqual(clockIncrement(begin, "c", 3), { a: 1, b: 2, c: 3 });
  assert.deepEqual(clockIncrement({}, "a"), { a: 1 });
  assert.throws(() => clockIncrement({}, ""), TypeError);
  assert.throws(() => clockIncrement({}, "a", 0), TypeError);
  assert.throws(() => clockIncrement({}, "a", 1.5), TypeError);

  const gemengd = clockMerge({ a: 3, b: 1 }, { b: 4, c: 2 });
  assert.deepEqual(gemengd, { a: 3, b: 4, c: 2 });
  assert.deepEqual(clockMerge(null, { a: 1 }), { a: 1 });
  assert.deepEqual(clockMerge({ a: 1 }, null), { a: 1 });
});

test("clockCompare onderscheidt equal, before, after en concurrent", () => {
  assert.equal(clockCompare({ a: 1, b: 2 }, { a: 1, b: 2 }), "equal");
  assert.equal(clockCompare({}, {}), "equal");
  assert.equal(clockCompare({ a: 1 }, { a: 2 }), "before");
  assert.equal(clockCompare({ a: 2 }, { a: 1 }), "after");
  assert.equal(clockCompare({ a: 1 }, { a: 1, b: 1 }), "before", "ontbrekende teller telt als 0");
  assert.equal(clockCompare({ a: 1, b: 2 }, { a: 2, b: 1 }), "concurrent");
  const paren = [
    [{ a: 1 }, { a: 2 }],
    [{ a: 1, b: 2 }, { a: 2, b: 1 }],
    [{ a: 1 }, { a: 1, b: 1 }],
    [{ a: 1, b: 1 }, { a: 1, b: 1 }],
  ];
  const omgekeerd = { before: "after", after: "before", equal: "equal", concurrent: "concurrent" };
  for (const [a, b] of paren) assert.equal(clockCompare(b, a), omgekeerd[clockCompare(a, b)], "symmetrisch");
});

test("causale voorrang gaat voor wandkloktijd bij compareRecords en mergeRecord", () => {
  const ouder = { ulid: "01ARZ3NDEKTSV4RRFFQ69G5FAV", actor: "dev-a", deleted: false, clock: { "dev-a": 1 }, updatedAt: new Date(T0 + 999_999).toISOString() };
  const nieuwer = { ulid: "01ARZ3NDEKTSV4RRFFQ69G5FAW", actor: "dev-b", deleted: false, clock: { "dev-a": 2 }, updatedAt: new Date(T0).toISOString() };
  assert.equal(compareRecords(ouder, nieuwer), -1, "causaal ouder verliest ondanks latere wandkloktijd");
  assert.equal(compareRecords(nieuwer, ouder), 1);
  assert.equal(mergeRecord(ouder, nieuwer), nieuwer);
  assert.equal(mergeRecord(nieuwer, ouder), nieuwer);
});

test("bij gelijktijdige wijzigingen beslist tijd, dan actor, dan tombstone, dan ULID", () => {
  const basis = {
    ulid: "01ARZ3NDEKTSV4RRFFQ69G5FAV",
    actor: "dev-a",
    deleted: false,
    clock: { "dev-a": 1, "dev-b": 1 },
    updatedAt: new Date(T0).toISOString(),
  };
  const anders = { ...basis, clock: { "dev-a": 1, "dev-b": 1, "dev-c": 1 } };
  // gelijktijdig (concurrent) doordat dev-c alleen in de tweede voorkomt? Nee: dat is after; maak echt concurrent:
  const concurrentA = { ...basis, actor: "dev-a", clock: { "dev-a": 1, "dev-c": 1 } };
  const concurrentB = { ...basis, actor: "dev-b", clock: { "dev-b": 1, "dev-c": 1 } };
  assert.equal(clockCompare(concurrentA.clock, concurrentB.clock), "concurrent");

  const later = { ...concurrentA, updatedAt: new Date(T0 + 1000).toISOString() };
  assert.equal(compareRecords(concurrentA, later), -1, "nieuwere tijd wint");
  assert.equal(compareRecords(later, concurrentA), 1);
  assert.equal(compareRecords(concurrentA, concurrentB), -1, "gelijke tijd: hoogste actor wint");
  assert.equal(compareRecords(concurrentB, concurrentA), 1);

  const gelijkeActor = { ...concurrentB, actor: concurrentA.actor };
  const tombstone = { ...gelijkeActor, deleted: true };
  assert.equal(compareRecords(gelijkeActor, tombstone), -1, "tombstone wint van levende waarde bij gelijke stand");
  assert.equal(compareRecords(tombstone, gelijkeActor), 1);

  const hogereUlid = { ...tombstone, ulid: "01ARZ3NDEKTSV4RRFFQ69G5FAW" };
  assert.equal(compareRecords(tombstone, hogereUlid), -1, "hoogste ULID wint als laatste tie-break");
  assert.equal(compareRecords(hogereUlid, tombstone), 1);
  assert.equal(compareRecords(tombstone, { ...tombstone }), 0);
  assert.equal(compareRecords(anders, anders), 0);
});

test("createOutbox weigert een lege actor en start leeg", () => {
  assert.deepEqual(createOutbox("dev-a"), { version: OUTBOX_VERSION, actor: "dev-a", clock: {}, changes: {}, pending: [] });
  for (const actor of ["", "   ", null, undefined, 5]) assert.throws(() => createOutbox(actor), TypeError);
});

test("stageChange maakt een ULID-record, verhoogt de vector clock en houdt de oude outbox intact", () => {
  const outbox0 = createOutbox("dev-a");
  const make = ids(T0, 3);
  const outbox1 = stageChange(outbox0, { kind: "chat", id: "m1", value: "Hallo" }, { at: T0, ulid: make() });
  assert.deepEqual(outbox0, createOutbox("dev-a"), "invoer niet gemuteerd");
  assert.equal(outbox1.pending.length, 1);
  const record = outbox1.changes[changeKey("chat", "m1")];
  assert.equal(record.ulid, outbox1.pending[0]);
  assert.ok(isUlid(record.ulid));
  assert.equal(record.actor, "dev-a");
  assert.equal(record.kind, "chat");
  assert.equal(record.id, "m1");
  assert.equal(record.value, "Hallo");
  assert.equal(record.deleted, false);
  assert.equal(record.updatedAt, new Date(T0).toISOString());
  assert.deepEqual(record.clock, { "dev-a": 1 });
  assert.deepEqual(outbox1.clock, { "dev-a": 1 });

  const outbox2 = stageChange(outbox1, { kind: "chat", id: "m1", value: "Aangepast" }, { at: T0 + 5, ulid: make() });
  assert.equal(outbox2.pending.length, 1, "pending wijziging voor hetzelfde item wordt vervangen");
  assert.deepEqual(outbox2.clock, { "dev-a": 2 });
  const record2 = outbox2.changes[changeKey("chat", "m1")];
  assert.equal(record2.value, "Aangepast");
  assert.deepEqual(record2.clock, { "dev-a": 2 });
  assert.equal(outbox2.pending[0], record2.ulid);
  assert.notEqual(record2.ulid, record.ulid);
  assert.equal(pendingRecords(outbox2).length, 1);

  const outbox3 = stageChange(outbox2, { kind: "memory", id: "m2", value: { tekst: "fictie" } }, { at: T0 + 10, nextId: make });
  assert.deepEqual(outbox3.pending.map(uid => outbox3.changes[changeKey("chat", "m1")].ulid === uid ? "chat" : "memory"), ["chat", "memory"]);
  assert.deepEqual(outbox3.clock, { "dev-a": 3 });
  assert.equal(pendingRecords(outbox3).find(r => r.kind === "memory").value.tekst, "fictie");
});

test("stageChange valideert soort, id, datum en ULID", () => {
  const outbox = createOutbox("dev-a");
  assert.throws(() => stageChange(outbox, { kind: "", id: "m1" }), TypeError);
  assert.throws(() => stageChange(outbox, { kind: "chat", id: "" }), TypeError);
  assert.throws(() => stageChange(outbox, null), TypeError);
  assert.throws(() => stageChange(outbox, { kind: "chat", id: "m1" }, { at: "geen datum" }), TypeError);
  assert.throws(() => stageChange(outbox, { kind: "chat", id: "m1" }, { at: T0, ulid: "geen-ulid" }), TypeError);
  assert.throws(() => stageChange(outbox, { kind: "chat", id: "m1" }, { nextId: () => "kort" }), TypeError);
  // Een minimaal object met alleen een actor geldt als lege outbox; de rest wordt als leeg behandeld.
  const minimaal = stageChange({ actor: "dev-b" }, { kind: "chat", id: "m1", value: "x" }, { at: T0, ulid: ids(T0)() });
  assert.equal(minimaal.version, OUTBOX_VERSION);
  assert.equal(minimaal.pending.length, 1);
});

test("pendingRecords, exportChanges en acknowledge volgen de wachtrij", () => {
  const make = ids(T0, 9);
  let outbox = createOutbox("dev-a");
  outbox = stageChange(outbox, { kind: "chat", id: "m1", value: "een" }, { at: T0, ulid: make() });
  outbox = stageChange(outbox, { kind: "memory", id: "m2", value: "twee" }, { at: T0 + 1, ulid: make() });
  const pending = pendingRecords(outbox);
  assert.deepEqual(pending.map(r => r.id), ["m1", "m2"]);
  assert.deepEqual(exportChanges(outbox), pending, "standaard alle pending records");
  assert.deepEqual(exportChanges(outbox, pending[1].ulid).map(r => r.id), ["m2"]);
  assert.deepEqual(exportChanges(outbox, [pending[0].ulid]), [pending[0]]);
  assert.deepEqual(exportChanges(outbox, ["onbekend"]), []);

  const bevestigd = acknowledge(outbox, pending[0].ulid);
  assert.deepEqual(bevestigd.pending, [pending[1].ulid]);
  assert.equal(outbox.pending.length, 2, "originele outbox niet gemuteerd");
  assert.deepEqual(pendingRecords(bevestigd).map(r => r.id), ["m2"]);
  assert.ok(bevestigd.changes[changeKey("chat", "m1")], "bevestigd record blijft in changes staan");
  assert.deepEqual(acknowledge(outbox, [pending[0].ulid, pending[1].ulid]).pending, []);
  assert.deepEqual(acknowledge(outbox, ["onbekend"]).pending, outbox.pending);
});

test("isChangeRecord en recordTime keuren binnengekomen records en data", () => {
  const outbox = stageChange(createOutbox("dev-a"), { kind: "chat", id: "m1", value: "x" }, { at: T0, ulid: ids(T0)() });
  const record = pendingRecords(outbox)[0];
  assert.equal(isChangeRecord(record), true);
  assert.equal(recordTime(record), T0);
  assert.equal(isChangeRecord({ ...record, clock: {} }), false);
  assert.equal(isChangeRecord({ ...record, clock: { a: 0 } }), false);
  assert.equal(isChangeRecord({ ...record, ulid: "kort" }), false);
  assert.equal(isChangeRecord({ ...record, updatedAt: "geen datum" }), false);
  assert.equal(isChangeRecord({ ...record, kind: "" }), false);
  assert.equal(isChangeRecord({ ...record, id: "" }), false);
  assert.equal(isChangeRecord({ ...record, actor: "" }), false);
  assert.equal(isChangeRecord(null), false);
  assert.equal(Number.isNaN(recordTime({})), true);
});

test("receiveChanges neemt nieuwe en causaal nieuwere remote wijzigingen over en werkt de klok bij", () => {
  const make = ids(T0, 5);
  const lokaal = stageChange(createOutbox("dev-a"), { kind: "chat", id: "m1", value: "lokaal" }, { at: T0, ulid: make() });
  const remoteMemory = {
    ulid: ids(T0 + 100, 2)(),
    kind: "memory",
    id: "m2",
    actor: "dev-b",
    clock: { "dev-b": 1 },
    updatedAt: new Date(T0 + 100).toISOString(),
    deleted: false,
    value: "van dev-b",
  };
  const eerste = receiveChanges(lokaal, [remoteMemory]);
  assert.deepEqual(eerste.accepted, [remoteMemory]);
  assert.deepEqual(eerste.rejected, []);
  assert.deepEqual(eerste.invalid, []);
  assert.deepEqual(eerste.outbox.clock, { "dev-a": 1, "dev-b": 1 });
  assert.deepEqual(eerste.outbox.pending, lokaal.pending, "eigen pending blijft staan");
  assert.deepEqual(materialize(eerste.outbox), { chat: { m1: "lokaal" }, memory: { m2: "van dev-b" } });
  assert.deepEqual(lokaal.pending.length, 1, "invoer niet gemuteerd");
  assert.equal(lokaal.changes[changeKey("memory", "m2")], undefined);

  // Causaal nieuwere versie van hetzelfde item (dev-b heeft onze eerdere versie gezien) wint en haalt onze pending eruit.
  const remoteChat = {
    ulid: ids(T0 + 200, 4)(),
    kind: "chat",
    id: "m1",
    actor: "dev-b",
    clock: { "dev-a": 1, "dev-b": 1 },
    updatedAt: new Date(T0 + 200).toISOString(),
    deleted: false,
    value: "van dev-b (nieuwer)",
  };
  const tweede = receiveChanges(lokaal, [remoteChat]);
  assert.deepEqual(tweede.accepted, [remoteChat]);
  assert.deepEqual(tweede.outbox.pending, [], "onze verliezende pending wijziging is geschrapt");
  assert.equal(tweede.outbox.changes[changeKey("chat", "m1")], remoteChat);
  assert.deepEqual(tweede.outbox.clock, { "dev-a": 1, "dev-b": 1 });
  assert.deepEqual(materialize(tweede.outbox), { chat: { m1: "van dev-b (nieuwer)" } });
});

test("receiveChanges weigert een oudere of gelijke versie en laat de eigen pending wijziging staan", () => {
  const make = ids(T0, 8);
  let outbox = createOutbox("dev-a");
  outbox = stageChange(outbox, { kind: "chat", id: "m1", value: "v1" }, { at: T0, ulid: make() });
  outbox = stageChange(outbox, { kind: "chat", id: "m1", value: "v2" }, { at: T0 + 10, ulid: make() });
  const eigen = outbox.changes[changeKey("chat", "m1")];

  const oud = { ...eigen, ulid: ids(T0 - 100, 1)(), actor: "dev-b", clock: { "dev-a": 1 }, updatedAt: new Date(T0 - 100).toISOString(), value: "oud" };
  const gelijk = { ...eigen };
  const resultaat = receiveChanges(outbox, [oud, gelijk]);
  assert.deepEqual(resultaat.accepted, []);
  assert.deepEqual(resultaat.rejected, [oud, gelijk]);
  assert.deepEqual(resultaat.outbox.pending, outbox.pending, "eigen nieuwere versie blijft klaarstaan");
  assert.equal(resultaat.outbox.changes[changeKey("chat", "m1")], eigen);
  assert.deepEqual(materialize(resultaat.outbox), { chat: { m1: "v2" } });
});

test("receiveChanges beslist bij gelijktijdige wijzigingen met LWW en houdt pending consistent", () => {
  const lokaal = stageChange(createOutbox("dev-a"), { kind: "chat", id: "m1", value: "van dev-a" }, { at: T0, ulid: ids(T0, 1)() });

  const later = { ulid: ids(T0 + 50, 2)(), kind: "chat", id: "m1", actor: "dev-b", clock: { "dev-b": 1 }, updatedAt: new Date(T0 + 50).toISOString(), deleted: false, value: "later van dev-b" };
  const wint = receiveChanges(lokaal, [later]);
  assert.equal(clockCompare(lokaal.changes[changeKey("chat", "m1")].clock, later.clock), "concurrent");
  assert.deepEqual(wint.accepted, [later]);
  assert.deepEqual(wint.outbox.pending, [], "onze gelijktijdige maar oudere pending wijziging is vervangen");
  assert.deepEqual(materialize(wint.outbox), { chat: { m1: "later van dev-b" } });

  const eerder = { ...later, ulid: ids(T0 - 50, 2)(), updatedAt: new Date(T0 - 50).toISOString(), value: "eerder van dev-b" };
  const verliest = receiveChanges(lokaal, [eerder]);
  assert.deepEqual(verliest.accepted, []);
  assert.deepEqual(verliest.rejected, [eerder]);
  assert.deepEqual(verliest.outbox.pending, lokaal.pending, "onze nieuwere pending wijziging blijft klaarstaan");
  assert.deepEqual(materialize(verliest.outbox), { chat: { m1: "van dev-a" } });
  assert.deepEqual(verliest.outbox.clock, { "dev-a": 1, "dev-b": 1 }, "waargenomen klok telt mee");
});

test("receiveChanges slaat ongeldige records over zonder de outbox aan te tasten", () => {
  const outbox = stageChange(createOutbox("dev-a"), { kind: "chat", id: "m1", value: "x" }, { at: T0, ulid: ids(T0)() });
  const kapot = [null, {}, { ulid: "kort" }, { ...pendingRecords(outbox)[0], kind: "" }, { ...pendingRecords(outbox)[0], clock: {} }, { ...pendingRecords(outbox)[0], updatedAt: "x" }];
  const resultaat = receiveChanges(outbox, kapot);
  assert.equal(resultaat.invalid.length, kapot.length);
  assert.deepEqual(resultaat.accepted, []);
  assert.deepEqual(resultaat.rejected, []);
  assert.deepEqual(resultaat.outbox, outbox);
  assert.throws(() => receiveChanges(outbox, null), TypeError);
});

test("tombstones verwijderen items, overleven een round-trip door JSON en werken ook voor onbekende id's", () => {
  let outbox = createOutbox("dev-a");
  outbox = stageChange(outbox, { kind: "chat", id: "m1", value: "hallo" }, { at: T0, ulid: ids(T0, 1)() });
  outbox = stageChange(outbox, { kind: "chat", id: "m2", value: "blijft" }, { at: T0 + 1, ulid: ids(T0 + 1, 2)() });
  outbox = stageChange(outbox, { kind: "memory", id: "m3", value: { feit: "fictief" } }, { at: T0 + 2, ulid: ids(T0 + 2, 3)() });
  assert.deepEqual(materialize(outbox), { chat: { m1: "hallo", m2: "blijft" }, memory: { m3: { feit: "fictief" } } });

  const verwijderd = stageChange(outbox, { kind: "chat", id: "m1", deleted: true }, { at: T0 + 3, ulid: ids(T0 + 3, 4)() });
  assert.equal(verwijderd.pending.length, 3);
  assert.deepEqual(materialize(verwijderd), { chat: { m2: "blijft" }, memory: { m3: { feit: "fictief" } } });
  const tombstoneRecord = verwijderd.changes[changeKey("chat", "m1")];
  assert.equal(tombstoneRecord.deleted, true);
  assert.equal(tombstoneRecord.value, undefined);

  const roundtrip = JSON.parse(JSON.stringify(verwijderd));
  assert.deepEqual(roundtrip, verwijderd, "outbox is platte JSON");
  assert.deepEqual(materialize(roundtrip), materialize(verwijderd));
  assert.equal(isChangeRecord(roundtrip.changes[changeKey("chat", "m1")]), true);

  // Een remote tombstone voor een item dat wij nog niet kennen, telt als wijziging en wordt niet levend.
  const vreemdeTombstone = { ulid: ids(T0 + 4, 5)(), kind: "projects", id: "p9", actor: "dev-b", clock: { "dev-b": 1 }, updatedAt: new Date(T0 + 4).toISOString(), deleted: true };
  const naRemote = receiveChanges(outbox, [vreemdeTombstone]);
  assert.deepEqual(naRemote.accepted, [vreemdeTombstone]);
  assert.deepEqual(materialize(naRemote.outbox).projects, undefined);

  // Een latere levende wijziging van een verwijderd item wint weer (LWW op de klok).
  const hersteld = stageChange(verwijderd, { kind: "chat", id: "m1", value: "terug" }, { at: T0 + 5, ulid: ids(T0 + 5, 6)() });
  assert.deepEqual(materialize(hersteld).chat, { m1: "terug", m2: "blijft" });
});
