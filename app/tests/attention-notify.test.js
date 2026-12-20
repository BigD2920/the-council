import test from "node:test";
import assert from "node:assert/strict";
import {
  waitingCount, notifyTitle, notifyText, normalizeSettings, shouldNotify, notifyPayload,
  DEFAULT_SETTINGS, attentionTasks, maybeNotify,
} from "../src/attention-notify.js";

test("DEFAULT_SETTINGS geluid uit", () => {
  assert.equal(DEFAULT_SETTINGS.sound, false);
  assert.equal(DEFAULT_SETTINGS.enabled, true);
});

test("waitingCount", () => {
  const tasks = [{ status: "awaiting_owner" }, { status: "done" }, { status: "blocked" }];
  assert.equal(waitingCount(tasks), 2);
});

test("notifyTitle", () => {
  assert.equal(notifyTitle(0), "Geen taken wachten op jou");
  assert.equal(notifyTitle(1), "1 taak wacht op jou");
  assert.equal(notifyTitle(3), "3 taken wachten op jou");
});

test("notifyText", () => {
  const tasks = [{ status: "awaiting_owner", title: "Fix bug" }];
  assert.match(notifyText(tasks), /Fix bug/);
  assert.equal(notifyText([]), "Alles is up-to-date.");
});

test("normalizeSettings geluid standaard uit", () => {
  const s = normalizeSettings({});
  assert.equal(s.sound, false);
  assert.equal(s.enabled, true);
});

test("normalizeSettings sound true", () => {
  const s = normalizeSettings({ sound: true });
  assert.equal(s.sound, true);
});

test("shouldNotify", () => {
  const tasks = [{ status: "awaiting_owner" }];
  assert.equal(shouldNotify(tasks, { enabled: true }), true);
  assert.equal(shouldNotify(tasks, { enabled: false }), false);
  assert.equal(shouldNotify([], { enabled: true }), false);
});

test("notifyPayload", () => {
  const tasks = [{ status: "awaiting_owner", title: "X" }];
  const p = notifyPayload(tasks, { enabled: true, sound: false });
  assert.equal(p.shouldNotify, true);
  assert.equal(p.sound, false);
  assert.equal(p.count, 1);
});

test("attentionTasks", () => {
  const tasks = [{ state: "wacht", waitingSince: 1 }, { state: "klaar" }];
  const att = attentionTasks(tasks);
  assert.equal(att.length, 1);
});

test("maybeNotify debounce", () => {
  const tasks = [{ state: "wacht", waitingSince: 1, title: "X" }];
  const n1 = maybeNotify(tasks, 0, 1000, { debounceMs: 0 });
  assert.ok(n1);
  const n2 = maybeNotify(tasks, 990, 1000);
  assert.equal(n2, null);
});