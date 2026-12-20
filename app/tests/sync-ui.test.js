import test from "node:test";
import assert from "node:assert/strict";
import { syncDeviceRows, syncDevicesPanel } from "../src/sync.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const data = () => ({
  syncSavedAt: "2026-12-20T10:00:00Z",
  preferences: { sync: { enabled: true, lastSync: "2026-12-20T09:00:00Z", lastError: "", pendingPush: false, knownDevices: [{ device: "pc-2", platform: "pc/laptop", savedAt: "2026-12-20T08:00:00Z" }] } },
});

test("syncDeviceRows zet het eigen apparaat eerst en de-dupliceert", () => {
  const rows = syncDeviceRows(data(), "pc-1");
  assert.equal(rows.length, 2);
  assert.equal(rows[0].device, "pc-1");
  assert.equal(rows[0].isMe, true);
  assert.equal(rows[1].device, "pc-2");
  assert.equal(rows[1].isMe, false);
});

test("syncDeviceRows de-dupliceert als het apparaat al in knownDevices staat", () => {
  const d = data();
  d.preferences.sync.knownDevices.push({ device: "pc-1", platform: "pc/laptop", savedAt: "2026-12-20T07:00:00Z" });
  const rows = syncDeviceRows(d, "pc-1");
  assert.equal(rows.length, 2, "pc-1 alleen een keer");
});

test("syncDevicesPanel toont status, apparaten en een sync-knop", () => {
  const html = syncDevicesPanel(esc, data(), "pc-1");
  assert.match(html, /Synchronisatie &amp; apparaten/);
  assert.match(html, /2 apparaat\(en\)/);
  assert.match(html, /pc-1/);
  assert.match(html, /Jij/);
  assert.match(html, /pc-2/);
  assert.match(html, /id="sync-now"/);
  assert.match(html, /Nu synchroniseren/);
});

test("syncDevicesPanel escapt apparaatnamen (XSS)", () => {
  const d = data();
  d.preferences.sync.knownDevices = [{ device: "<img src=x onerror=1>", platform: "pc/laptop", savedAt: "" }];
  const html = syncDevicesPanel(esc, d, "pc-1");
  assert.equal(html.includes("<img"), false);
});
