import test from "node:test";
import assert from "node:assert/strict";
import {
  NOTIFY_BODY_MAX,
  NOTIFY_MIN_INTERVAL_MS,
  attentionTasks,
  buildNotificationPayload,
  maybeNotify,
  shouldNotify,
} from "../src/attention-notify.js";

test("shouldNotify: nooit eerder gemeld → true", () => {
  assert.equal(shouldNotify(1000, 0), true);
  assert.equal(shouldNotify(1000, null), true);
});

test("shouldNotify: binnen interval → false", () => {
  assert.equal(shouldNotify(1000, 900, 30000), false);
});

test("shouldNotify: na interval → true", () => {
  assert.equal(shouldNotify(40000, 1000, 30000), true);
});

test("shouldNotify: ongeldige now → false", () => {
  assert.equal(shouldNotify(-1, 0), false);
  assert.equal(shouldNotify(NaN, 0), false);
});

test("buildNotificationPayload: 0 taken → count 0", () => {
  const p = buildNotificationPayload([]);
  assert.equal(p.count, 0);
  assert.equal(p.taskIds.length, 0);
});

test("buildNotificationPayload: 1 taak → titel met 1", () => {
  const p = buildNotificationPayload([{ id: "t1", text: "Review nodig" }]);
  assert.equal(p.count, 1);
  assert.ok(p.title.includes("1 taak"));
  assert.deepEqual(p.taskIds, ["t1"]);
  assert.equal(p.body, "Review nodig");
});

test("buildNotificationPayload: meerdere taken → titel met count", () => {
  const p = buildNotificationPayload([
    { id: "t1", text: "Taak 1" },
    { id: "t2", text: "Taak 2" },
  ]);
  assert.equal(p.count, 2);
  assert.ok(p.title.includes("2 taken"));
});

test("buildNotificationPayload: body ≤ 140 tekens", () => {
  const p = buildNotificationPayload([{ id: "t1", text: "x".repeat(300) }]);
  assert.ok(p.body.length <= NOTIFY_BODY_MAX);
});

test("buildNotificationPayload: body bevat geen persoonsgegevens", () => {
  // Geen email/adres in payload; gewoon tekst van taak.
  const p = buildNotificationPayload([{ id: "t1", text: "Taak zonder PII" }]);
  assert.ok(!/@/.test(p.body));
});

test("attentionTasks filtert op state", () => {
  const tasks = [
    { id: "a", state: "wacht" },
    { id: "b", state: "bezig" },
    { id: "c", state: "fout" },
    { id: "d", state: "klaar" },
  ];
  const att = attentionTasks(tasks);
  assert.equal(att.length, 2);
  assert.ok(att.some(t => t.id === "a"));
  assert.ok(att.some(t => t.id === "c"));
});

test("maybeNotify: geen aandacht-taken → null", () => {
  const r = maybeNotify([{ id: "a", state: "bezig" }], 0, 1000);
  assert.equal(r, null);
});

test("maybeNotify: debounce blokkeert → null", () => {
  const r = maybeNotify([{ id: "a", state: "wacht" }], 900, 1000, { minIntervalMs: 30000 });
  assert.equal(r, null);
});

test("maybeNotify: alles ok → payload", () => {
  const r = maybeNotify([{ id: "a", state: "wacht", text: "Help" }], 0, 1000);
  assert.ok(r);
  assert.equal(r.count, 1);
});

test("NOTIFY_MIN_INTERVAL_MS is 30000", () => {
  assert.equal(NOTIFY_MIN_INTERVAL_MS, 30000);
});
