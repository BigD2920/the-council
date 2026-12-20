import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDevices, deviceAge, conflictLabel, platformIcon } from "../src/sync-ui.js";
import { syncDeviceRows, syncDevicesPanel } from "../src/sync-ui.js";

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

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

test("syncDeviceRows zet dit apparaat eerst en de-dupliceert via normalizeDevices", () => {
  const rows = syncDeviceRows({ preferences: { sync: { knownDevices: [
    { device: "pc-b", platform: "pc/laptop", savedAt: "2026-12-19T10:00:00Z" },
    { device: "pc-a", platform: "pc/laptop", savedAt: "2026-12-20T10:00:00Z" },
    { device: "pc-a", platform: "pc/laptop", savedAt: "2026-12-20T11:00:00Z" },
  ] } } }, "pc-a");
  assert.equal(rows.length, 2, "pc-a gedupliceerd weg");
  assert.equal(rows[0].device, "pc-a");
  assert.equal(rows[0].isThis, true);
});

test("syncDevicesPanel toont status, apparaten met icoon/leeftijd en sync-knop", () => {
  const html = syncDevicesPanel(esc, { preferences: { sync: { knownDevices: [{ device: "pc-2", platform: "gsm", savedAt: "2026-12-20T09:00:00Z" }], lastSync: "2026-12-20T09:00:00Z", lastError: "", pendingPush: false } }, syncSavedAt: "2026-12-20T10:00:00Z" }, "pc-1");
  assert.match(html, /Synchronisatie &amp; apparaten/);
  assert.match(html, /2 apparaat\(en\)/);
  assert.match(html, /pc-1/);
  assert.match(html, /Jij/);
  assert.match(html, /pc-2/);
  assert.match(html, /📱/);
  assert.match(html, /id="sync-now"/);
  assert.match(html, /Nu synchroniseren/);
});

test("syncDevicesPanel escapt apparaatnamen (XSS)", () => {
  const html = syncDevicesPanel(esc, { preferences: { sync: { knownDevices: [{ device: "<img src=x onerror=1>", platform: "pc/laptop", savedAt: "" }], lastSync: "", lastError: "", pendingPush: false } } }, "pc-1");
  assert.equal(html.includes("<img"), false);
});
