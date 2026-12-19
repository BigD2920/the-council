import test from "node:test";
import assert from "node:assert/strict";
import { runDeviceLogin, formatUserCode, authSummary, updatesCard, createUpdateRuntime, DEVICE_LOGIN_URL, availableUpdateNotice, confirmInstall } from "../src/updates-ui.js";

const START = { device_code: "3584d83530557fdd1f46af8289938c8ef79f9dc5", user_code: "WDJB-MJHT", verification_uri: "https://github.com/login/device", expires_in: 900, interval: 5 };

function fakeInvoke(pollStates, start = START) {
  const calls = [];
  const queue = [...pollStates];
  const invoke = async (cmd, args) => {
    calls.push([cmd, args]);
    assert.equal(cmd, "update_save_token", "sign-in loopt via het bestaande commando; geen nieuwe handler nodig");
    if (args.mode === "device_start") return start;
    assert.equal(args.mode, "device_poll");
    assert.equal(args.token, START.device_code);
    const next = queue.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  return { invoke, calls };
}

function clock() {
  let t = 0;
  return { now: () => t, sleep: async ms => { t += ms; } };
}

test("user codes are normalised and anything unsafe is rejected", () => {
  assert.equal(formatUserCode("wdjb-mjht"), "WDJB-MJHT");
  assert.equal(formatUserCode("WDJBMJHT"), "WDJB-MJHT");
  assert.equal(formatUserCode("<img src=x onerror=alert(1)>"), "");
  assert.equal(formatUserCode(""), "");
  assert.equal(DEVICE_LOGIN_URL, "https://github.com/login/device");
});

test("device login: waits through pending, honours slow_down and finishes when approved", async () => {
  const { invoke, calls } = fakeInvoke([{ state: "pending" }, { state: "slow_down", interval: 10 }, { state: "pending" }, { state: "done", access: "ok" }]);
  const c = clock();
  const seen = [];
  const r = await runDeviceLogin({ invoke, onUpdate: l => seen.push(l?.phase), ...c });
  assert.deepEqual(r, { ok: true, state: "done" });
  assert.deepEqual(seen, ["waiting", "done"]);
  assert.equal(calls.filter(([, a]) => a.mode === "device_poll").length, 4);
  assert.equal(c.now(), (5 + 1) * 1000 * 2 + (10 + 1) * 1000 * 2, "na slow_down wordt het interval groter (nooit sneller pollen)");
});

test("device login: expired, denied, errors and cancellation end cleanly without storing anything", async () => {
  for (const [state, expected] of [["expired", "verlopen"], ["denied", "geweigerd"]]) {
    const { invoke } = fakeInvoke([{ state }]);
    const r = await runDeviceLogin({ invoke, ...clock() });
    assert.equal(r.ok, false);
    assert.equal(r.state, state);
    assert.match(r.error, new RegExp(expected));
  }
  const failing = fakeInvoke([new Error("Aangemeld, maar de GitHub App 'The Council Workspace' heeft geen toegang tot the-council-data.")]);
  const err = await runDeviceLogin({ invoke: failing.invoke, ...clock() });
  assert.equal(err.state, "error");
  assert.match(err.error, /geen toegang tot the-council-data/);

  let cancelled = false;
  const cancel = fakeInvoke([{ state: "pending" }]);
  const r = await runDeviceLogin({ invoke: cancel.invoke, sleep: async () => { cancelled = true; }, now: () => 0, isCancelled: () => cancelled });
  assert.equal(r.state, "cancelled");
  assert.equal(cancel.calls.filter(([, a]) => a.mode === "device_poll").length, 0);

  const startFail = await runDeviceLogin({ invoke: async () => { throw new Error("Aanmelden met een code staat nog niet aan"); }, ...clock() });
  assert.equal(startFail.state, "error");
  const junk = await runDeviceLogin({ invoke: async () => ({ device_code: "", user_code: "<b>x</b>" }), ...clock() });
  assert.equal(junk.ok, false);
});

test("device login gives up when the code expires", async () => {
  const { invoke } = fakeInvoke(Array(1000).fill({ state: "pending" }), { ...START, expires_in: 60, interval: 5 });
  const r = await runDeviceLogin({ invoke, ...clock() });
  assert.equal(r.state, "expired");
});

test("settings card offers one-click sign-in first and keeps the old key as a fallback", () => {
  const esc = s => String(s).replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
  const data = { preferences: {} };
  const rt = createUpdateRuntime();
  rt.status = { current: "0.2.30", has_token: false, auth_kind: "none" };
  let html = updatesCard(data, rt, esc);
  assert.match(html, /id="upd-login"[^>]*>Aanmelden met GitHub</);
  assert.match(html, /gsm/);
  assert.match(html, /id="upd-token"/, "de oude PAT-methode blijft beschikbaar");
  assert.match(html, /id="sync-now" disabled/);
  rt.login = { phase: "waiting", userCode: "WDJB-MJHT", uri: DEVICE_LOGIN_URL };
  html = updatesCard(data, rt, esc);
  assert.match(html, /WDJB-MJHT/);
  assert.match(html, /id="upd-cancel-login"/);
  rt.login = { phase: "waiting", userCode: "<script>", uri: DEVICE_LOGIN_URL };
  assert.ok(!updatesCard(data, rt, esc).includes("<script>"));
  rt.login = null;
  rt.status = { current: "0.2.30", has_token: true, auth_kind: "app" };
  data.preferences.sync = { enabled: true };
  html = updatesCard(data, rt, esc);
  assert.match(html, /Opnieuw aanmelden met GitHub/);
  assert.match(html, /aangemeld bij GitHub/);
  assert.ok(!/id="sync-now" disabled/.test(html));
  assert.deepEqual(authSummary({ auth_kind: "pat" }), { label: "oude datasleutel bewaard", ok: true });
  assert.deepEqual(authSummary({ auth_kind: "none" }), { label: "nog niet aangemeld", ok: false });
});

test("beschikbare update toont alleen een melding en installeert nooit stil", () => {
  assert.equal(availableUpdateNotice({ available: false, latest: "9.9.9" }), "");
  const notice = availableUpdateNotice({ available: true, latest: "9.9.9" });
  assert.match(notice, /9\.9\.9/);
  assert.match(notice, /Instellingen/);
  assert.doesNotMatch(notice, /wordt geïnstalleerd/);
});

test("installeren en herstarten vraagt eerst bevestiging", async () => {
  const info = { available: true, latest: "9.9.9" };
  assert.equal(await confirmInstall(info, null), false, "zonder bevestiging geen installatie");
  assert.equal(await confirmInstall(info, async () => false), false);
  assert.equal(await confirmInstall(info, async () => { throw new Error("dialoog kapot"); }), false, "een kapotte dialoog installeert niets");
  let asked = "";
  assert.equal(await confirmInstall(info, async m => { asked = m; return true; }), true);
  assert.match(asked, /opnieuw/);
});

import { updateProgressView } from "../src/updates-ui.js";
test("update-voortgangsbalkje verschijnt alleen tijdens controleren of installeren", () => {
  const esc = s => String(s ?? "");
  assert.equal(updateProgressView({ checking: false, installing: false }, esc), "");
  const checking = updateProgressView({ checking: true, installing: false, startedAt: 1000 }, esc);
  assert.match(checking, /id="upd-progress"/);
  assert.match(checking, /Update controleren/);
  assert.match(checking, /data-since="1000"/);
  const installing = updateProgressView({ checking: false, installing: true, startedAt: 2000 }, esc);
  assert.match(installing, /Update installeren/);
});

test("de updatebalk toont het echte downloadpercentage als de updater voortgang meldt", () => {
  const esc = s => String(s ?? "");
  const html = updateProgressView({ checking: false, installing: true, startedAt: 1000, download: { downloaded: 50, total: 100 } }, esc);
  assert.match(html, /Update downloaden… 50%/);
  assert.match(html, /width:50%/);
  assert.match(html, /animation:none/);
  // Zonder totale grootte blijft de balk onbepaald.
  const unknown = updateProgressView({ checking: false, installing: true, download: { downloaded: 50, total: 0 } }, esc);
  assert.match(unknown, /Update installeren/);
  assert.doesNotMatch(unknown, /width:/);
});
