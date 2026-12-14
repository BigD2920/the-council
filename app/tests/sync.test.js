import test from "node:test";
import assert from "node:assert/strict";
import { mergeSnapshots, buildSnapshot, parseNlDate, deviceId, SYNC_FORMAT, ensureSyncPrefs } from "../src/sync.js";

const msg = (role, text, at, extra = {}) => ({ role, text, at, projectId: "p1", ...extra });

test("parseNlDate leest nl-BE tijden", () => {
  assert.ok(parseNlDate("14/12/2026, 21:52:33") < parseNlDate("14/12/2026, 21:52:34"));
  assert.ok(Number.isNaN(parseNlDate("gisteren")));
});

test("twee pc's: chats samengevoegd in tijdsvolgorde, niets kwijt, apparaat-eigen velden blijven", () => {
  const pcA = { chat: [msg("user", "vraag A", "14/12/2026, 10:00:00"), msg("assistant", "antwoord A", "14/12/2026, 10:00:05")], memory: [{ text: "hond Lola" }], projects: [{ id: "p1", name: "Council" }], activeProjectId: "p1", profile: { name: "A" }, preferences: { localModel: "llama3", sync: { enabled: true } }, availableModels: ["llama3"], syncSavedAt: "2026-12-14T10:00:10Z" };
  const pcB = { chat: [msg("user", "vraag B", "14/12/2026, 09:00:00")], memory: [{ text: "studeert C#" }], projects: [{ id: "p1", name: "Council" }, { id: "p2", name: "JobHunter" }], profile: { name: "B (nieuwer)" }, preferences: { localModel: "qwen", perRound: 4 }, availableModels: ["qwen"], syncSavedAt: "2026-12-14T11:00:00Z" };
  const snapB = buildSnapshot(pcB, "pc-bbbbbbbb");
  assert.equal(snapB.data.availableModels, undefined, "lokale modellen gaan niet mee");
  assert.equal(snapB.data.preferences.localModel, undefined);
  const r = mergeSnapshots(pcA, [snapB, buildSnapshot(structuredClone(pcA), "pc-aaaaaaaa")], "pc-aaaaaaaa");
  assert.equal(r.devices, 1); assert.ok(r.changed);
  assert.deepEqual(pcA.chat.map(m => m.text), ["vraag B", "vraag A", "antwoord A"]);
  assert.equal(pcA.memory.length, 2);
  assert.deepEqual(pcA.projects.map(p => p.id).sort(), ["p1", "p2"]);
  assert.equal(pcA.profile.name, "B (nieuwer)", "laatst bewaarde pc wint voor profiel");
  assert.equal(pcA.preferences.localModel, "llama3", "lokaal model blijft van deze pc");
  assert.equal(pcA.preferences.perRound, 4);
  assert.ok(pcA.preferences.sync.enabled, "sync-instelling van deze pc blijft");
  assert.deepEqual(pcA.availableModels, ["llama3"]);
  // tweede keer: niets dubbel
  const again = mergeSnapshots(pcA, [buildSnapshot(pcB, "pc-bbbbbbbb")], "pc-aaaaaaaa");
  assert.equal(pcA.chat.length, 3); assert.equal(again.devices, 1);
});

test("eigen en kapotte bestanden worden genegeerd; device-id is geldig en vast", () => {
  const d = { chat: [msg("user", "x", "14/12/2026, 10:00:00")] };
  assert.equal(mergeSnapshots(d, [{ format: "iets anders", device: "pc-x", data: {} }, null], "pc-aaaaaaaa").devices, 0);
  const store = new Map(); const storage = { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v) };
  const id = deviceId(storage);
  assert.match(id, /^[a-z0-9-]{8,64}$/); assert.equal(deviceId(storage), id);
  assert.equal(ensureSyncPrefs({}).enabled, false);
  assert.equal(buildSnapshot(d, id).format, SYNC_FORMAT);
});
