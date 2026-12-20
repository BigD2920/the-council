import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDevices, deviceAge, conflictLabel, platformIcon } from "../src/sync-ui.js";

test("normalizeDevices zet dit apparaat eerst en verwijdert dubbels", () => {
  const list = normalizeDevices([
    { device: "pc-b", platform: "pc/laptop", savedAt: "2026-12-19T10:00:00Z" },
    { device: "pc-a", platform: "pc/laptop", savedAt: "2026-12-18T10:00:00Z" },
    { device: "pc-b", platform: "pc/laptop", savedAt: "2026-12-20T10:00:00Z" },
    { device: "", platform: "x" },
    null,
  ], "pc-a");
  assert.equal(list.length, 2);
  assert.equal(list[0].device, "pc-a");
  assert.equal(list[0].isThis, true);
  assert.equal(list[1].device, "pc-b");
});

test("deviceAge geeft korte Nederlandse leeftijden", () => {
  const now = Date.parse("2026-12-20T12:00:00Z");
  assert.equal(deviceAge("", now), "");
  assert.equal(deviceAge("2026-12-20T11:59:30Z", now), "net actief");
  assert.equal(deviceAge("2026-12-20T11:30:00Z", now), "30 min geleden");
  assert.equal(deviceAge("2026-12-20T07:00:00Z", now), "5 u geleden");
  assert.equal(deviceAge("2026-12-17T12:00:00Z", now), "3 dagen geleden");
});

test("conflictLabel noemt het soort en de naam van het item", () => {
  assert.equal(conflictLabel({ kind: "projects", id: "p1" }, { projects: [{ id: "p1", name: "Mijn project" }] }), "Project: Mijn project");
  assert.equal(conflictLabel({ kind: "memory", id: "m1" }, { memory: [{ id: "m1", text: "Ik wil Nederlands" }] }), "Herinnering: Ik wil Nederlands");
  assert.equal(conflictLabel({ kind: "apps", id: "onbekend" }, {}), "App: onbekend");
});

test("platformIcon onderscheidt gsm en pc", () => {
  assert.equal(platformIcon("pc/laptop"), "💻");
  assert.equal(platformIcon("gsm (Android)"), "📱");
});
