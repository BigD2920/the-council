import test from "node:test";
import assert from "node:assert/strict";
import { runDeviceLogin, formatUserCode, authSummary, updatesCard, createUpdateRuntime, DEVICE_LOGIN_URL, autoUpdateOnce, autoUpdateAllowed, startupUpdatesAndSync, UPDATE_START_DELAY_MS, UPDATE_CHECK_INTERVAL_MS, UPDATE_RETRY_DELAY_MS, confirmInstall, getUpdateChannel } from "../src/updates-ui.js";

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

test("automatische update detecteert een nieuwe versie en wacht op bevestiging", async () => {
  const calls = [];
  const invoke = async (cmd) => {
    calls.push(cmd);
    if (cmd === "update_check") return { current: "0.2.1", latest: "0.2.99", available: true, notes: "" };
    throw new Error("onverwacht commando: " + cmd);
  };
  const rt = createUpdateRuntime();
  const logs = [];
  let changes = 0;
  const r = await autoUpdateOnce({ invoke, rt, addLog: m => logs.push(m), onChange: () => { changes++; } });
  assert.equal(r.state, "available");
  assert.equal(r.latest, "0.2.99");
  assert.deepEqual(calls, ["update_check"], "er wordt niets geïnstalleerd zonder bevestiging");
  assert.equal(rt.pendingUpdate.latest, "0.2.99");
  assert.equal(rt.installing, false);
  assert.ok(changes >= 2);
  assert.match(logs.join("\n"), /0\.2\.99/);
});

test("updatekanaal wordt doorgegeven aan update_check en update_install", async () => {
  const calls = [];
  const invoke = async (cmd, args) => {
    calls.push([cmd, args]);
    if (cmd === "update_check") return { current: "0.2.1", latest: "0.2.99-test", available: true, notes: "" };
    if (cmd === "update_install") return "ok";
    throw new Error("onverwacht commando: " + cmd);
  };
  const rt = createUpdateRuntime();
  const r = await autoUpdateOnce({ invoke, rt, addLog: () => {}, channel: "test" });
  assert.equal(r.state, "available");
  assert.deepEqual(calls[0], ["update_check", { channel: "test" }]);
  const rt2 = createUpdateRuntime();
  rt2.pendingUpdate = { latest: "0.2.99-test" };
  await installPendingUpdate({ rt: rt2, invoke: async (cmd, args) => { calls.push([cmd, args]); return "ok"; }, rerender: () => {}, channel: "test" });
  assert.deepEqual(calls[1], ["update_install", { channel: "test" }]);
});

test("standaardkanaal is stabiel", () => {
  assert.equal(getUpdateChannel(), "stable");
});

test("automatische update doet niets als de app al de nieuwste versie heeft", async () => {
  const calls = [];
  const invoke = async (cmd) => {
    calls.push(cmd);
    if (cmd === "update_check") return { current: "0.2.99", latest: "0.2.99", available: false };
    throw new Error("onverwacht commando: " + cmd);
  };
  const rt = createUpdateRuntime();
  const r = await autoUpdateOnce({ invoke, rt, addLog: () => {} });
  assert.deepEqual(r, { state: "current", current: "0.2.99" });
  assert.equal(rt.latestChecked, "0.2.99");
  assert.deepEqual(calls, ["update_check"]);
  assert.equal(rt.checking, false);
  assert.equal(rt.installing, false);
});

test("automatische update logt een fout en laat de app gewoon open", async () => {
  const invoke = async () => {
    throw new Error("Controlegetal klopt niet; het bestand is niet geïnstalleerd.");
  };
  const rt = createUpdateRuntime();
  const logs = [];
  const r = await autoUpdateOnce({ invoke, rt, addLog: m => logs.push(m) });
  assert.equal(r.state, "error");
  assert.match(r.error, /Controlegetal/);
  assert.equal(rt.installing, false);
  assert.match(logs.join("\n"), /Automatische update mislukt/);
  // Terwijl een update loopt start een tweede ronde niet opnieuw.
  const busy = createUpdateRuntime(); busy.installing = true;
  const calls = [];
  assert.deepEqual(await autoUpdateOnce({ invoke: async (cmd) => { calls.push(cmd); }, rt: busy, addLog: () => {} }), { state: "busy" });
  assert.deepEqual(calls, []);
});

test("bij het starten staat de automatische update gepland, zonder melding of knop", async () => {
  const timeouts = [], intervals = [];
  const timers = { setTimeout: (fn, ms) => timeouts.push([fn, ms]), setInterval: (fn, ms) => intervals.push([fn, ms]) };
  const calls = [];
  const invoke = async (cmd) => {
    calls.push(cmd);
    if (cmd === "update_status") return { current: "0.2.1", has_token: false, auth_kind: "none" };
    if (cmd === "update_check") return { current: "0.2.1", latest: "0.2.99", available: true };
    if (cmd === "update_install") return "ok";
    throw new Error("onverwacht commando: " + cmd);
  };
  const rt = createUpdateRuntime();
  const logs = [];
  await startupUpdatesAndSync({ getData: () => ({ preferences: {} }), rt, invoke, save: () => {}, addLog: m => logs.push(m), rerender: () => {}, timers });
  assert.deepEqual(calls, ["update_status"], "er wordt niets gevraagd aan de gebruiker; de update volgt kort daarna");
  assert.equal(timeouts.length, 1);
  assert.equal(timeouts[0][1], UPDATE_START_DELAY_MS);
  assert.ok(intervals.some(([, ms]) => ms === UPDATE_CHECK_INTERVAL_MS), "blijft ook tijdens een lang openstaande app controleren");
  timeouts[0][0]();
  for (let i = 0; i < 10 && !rt.pendingUpdate; i++) await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(calls, ["update_status", "update_check"], "de app installeert nooit zonder bevestiging");
  assert.equal(rt.pendingUpdate?.latest, "0.2.99");
  assert.match(logs.join("\n"), /0\.2\.99/);
});

test("een ontwikkelbuild installeert nooit automatisch; de echte app wel", async () => {
  assert.equal(autoUpdateAllowed({ DEV: true, PROD: false }), false);
  assert.equal(autoUpdateAllowed({ DEV: false, PROD: true }), true);
  assert.equal(autoUpdateAllowed(undefined), true);
  const calls = [];
  const rt = createUpdateRuntime();
  const r = await autoUpdateOnce({ invoke: async (cmd) => { calls.push(cmd); }, rt, addLog: () => {}, allowed: false });
  assert.deepEqual(r, { state: "disabled" });
  assert.deepEqual(calls, []);
  assert.equal(rt.checking, false);
});

test("de instellingenkaart detecteert vanzelf maar installeert alleen na bevestiging", () => {
  const esc = s => String(s).replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
  const rt = createUpdateRuntime();
  rt.status = { current: "0.2.30", has_token: false, auth_kind: "none" };
  const html = updatesCard({ preferences: {} }, rt, esc);
  assert.doesNotMatch(html, /id="upd-check"/);
  assert.doesNotMatch(html, /Nu op updates controleren/);
  assert.match(html, /vanzelf gedetecteerd/);
  assert.doesNotMatch(html, /id="upd-install-pending"/, "geen installatieknop zonder gedetecteerde update");
  rt.pendingUpdate = { latest: "0.2.99", current: "0.2.30", notes: "" };
  const withPending = updatesCard({ preferences: {} }, rt, esc);
  assert.match(withPending, /Nieuwe versie 0\.2\.99/);
  assert.match(withPending, /id="upd-install-pending"/);
  assert.match(withPending, /id="upd-dismiss-pending"/);
  assert.match(withPending, /nieuwste beschikbaar: v0\.2\.99/);
  // Na een controle zonder nieuwe versie: duidelijk dat je de nieuwste hebt.
  rt.pendingUpdate = null; rt.latestChecked = "0.2.30";
  const current = updatesCard({ preferences: {} }, rt, esc);
  assert.match(current, /Geïnstalleerd: v0\.2\.30/);
  assert.match(current, /je hebt de nieuwste versie/);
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

test("op een platform zonder eigen installatie (Android) plant de app geen automatische update", async () => {
  const timeouts = [], intervals = [];
  const timers = { setTimeout: (fn, ms) => timeouts.push([fn, ms]), setInterval: (fn, ms) => intervals.push([fn, ms]) };
  const calls = [];
  const invoke = async (cmd) => {
    calls.push(cmd);
    if (cmd === "update_status") return { current: "0.2.1", has_token: false, auth_kind: "none", can_self_update: false };
    throw new Error("onverwacht commando: " + cmd);
  };
  const rt = createUpdateRuntime();
  await startupUpdatesAndSync({ getData: () => ({ preferences: {} }), rt, invoke, save: () => {}, addLog: () => {}, rerender: () => {}, timers });
  assert.deepEqual(calls, ["update_status"]);
  assert.equal(timeouts.length, 0);
  assert.ok(!intervals.some(([, ms]) => ms === UPDATE_CHECK_INTERVAL_MS), "geen updatecontrole op dit platform");
});

test("een mislukte automatische update probeert het na 15 minuten opnieuw", async () => {
  const timeouts = [];
  const timers = { setTimeout: (fn, ms) => { timeouts.push([fn, ms]); return timeouts.length; }, setInterval: () => 0, clearTimeout: () => {} };
  let checks = 0;
  const invoke = async (cmd) => {
    if (cmd === "update_status") return { current: "0.2.1", has_token: false, auth_kind: "none", can_self_update: true };
    if (cmd === "update_check") { checks++; throw new Error("Geen verbinding met GitHub"); }
    throw new Error("onverwacht commando: " + cmd);
  };
  const rt = createUpdateRuntime();
  const logs = [];
  await startupUpdatesAndSync({ getData: () => ({ preferences: {} }), rt, invoke, save: () => {}, addLog: m => logs.push(m), rerender: () => {}, timers });
  assert.equal(timeouts.length, 1);
  await timeouts[0][0]();
  assert.equal(checks, 1);
  assert.equal(timeouts.length, 2);
  assert.equal(timeouts[1][1], UPDATE_RETRY_DELAY_MS);
  assert.match(logs.join("\n"), /Automatische update mislukt/);
});

test("de updatebalk toont het echte downloadpercentage als de updater voortgang meldt", () => {
  const esc = s => String(s ?? "");
  const html = updateProgressView({ checking: false, installing: true, startedAt: 1000, download: { downloaded: 50, total: 100 } }, esc);
  assert.match(html, /Update downloaden… 50%/);
  assert.match(html, /width:50%/);
  assert.match(html, /animation:none/);
  // Zonder totale grootte blijft de balk onbepaald.
  const unknown = updateProgressView({ checking: false, installing: true, startedAt: 1000, download: { downloaded: 50, total: 0 } }, esc);
  assert.match(unknown, /Update installeren/);
  assert.doesNotMatch(unknown, /width:/);
});

import { installPendingUpdate, confirmRollback, rollbackUpdate } from "../src/updates-ui.js";
test("updatesCard toont de terugrolknop met uitleg, behalve waar de app niet zelf installeert", () => {
  const esc = s => String(s).replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
  const rt = createUpdateRuntime();
  rt.status = { current: "0.2.30", has_token: false, auth_kind: "none" };
  const html = updatesCard({ preferences: {} }, rt, esc);
  assert.match(html, /id="upd-rollback"/);
  assert.match(html, /Terugrollen naar vorige versie/);
  assert.match(html, /bevestiging/);
  rt.status = { current: "0.2.30", has_token: false, auth_kind: "none", can_self_update: false };
  assert.doesNotMatch(updatesCard({ preferences: {} }, rt, esc), /id="upd-rollback"/);
  rt.status = { current: "0.2.30", has_token: false, auth_kind: "none" };
  rt.message = "Terugrollen naar versie 0.2.29 wordt geïnstalleerd.";
  assert.match(updatesCard({ preferences: {} }, rt, esc), /Terugrollen naar versie 0\.2\.29/);
});

test("confirmRollback rolt alleen terug na een expliciet ja", async () => {
  assert.equal(await confirmRollback(async () => true), true);
  assert.equal(await confirmRollback(async () => false), false);
  assert.equal(await confirmRollback(async () => "ja"), false, "alleen echte bevestiging telt");
  assert.equal(await confirmRollback(async () => { throw new Error("geen dialoog"); }), false);
  assert.equal(await confirmRollback(null), false, "zonder dialoog geen terugrol");
});

test("rollbackUpdate vraagt bevestiging, roept update_rollback aan en vangt fouten op", async () => {
  let gevraagd = 0;
  const rt = createUpdateRuntime();
  rt.pendingUpdate = { latest: "0.2.99" };
  const calls = [];
  const invoke = async cmd => { calls.push(cmd); return "Terugrollen naar versie 0.2.98 wordt geïnstalleerd."; };
  const geannuleerd = await rollbackUpdate({ rt, invoke, confirmFn: async () => { gevraagd++; return false; }, rerender: () => {} });
  assert.equal(geannuleerd.state, "cancelled");
  assert.deepEqual(calls, [], "na annuleren wordt niets aangeroepen");
  assert.equal(rt.installing, false);
  assert.equal(rt.pendingUpdate.latest, "0.2.99");

  let rerenders = 0;
  const gestart = await rollbackUpdate({ rt, invoke, confirmFn: async () => { gevraagd++; return true; }, rerender: () => { rerenders++; } });
  assert.equal(gevraagd, 2);
  assert.deepEqual(calls, ["update_rollback"]);
  assert.equal(gestart.state, "started");
  assert.match(rt.message, /0\.2\.98/);
  assert.equal(rt.pendingUpdate, null);
  assert.equal(rt.installing, false);
  assert.ok(rerenders >= 2);

  const rt2 = createUpdateRuntime();
  const fout = await rollbackUpdate({ rt: rt2, invoke: async () => { throw new Error("Geen eerdere versie gevonden"); }, confirmFn: async () => true, rerender: () => {} });
  assert.equal(fout.state, "error");
  assert.match(rt2.error, /Geen eerdere versie gevonden/);
  assert.equal(rt2.installing, false);
});

test("installPendingUpdate installeert na bevestiging en vangt fouten op", async () => {
  const calls = [];
  const rt = createUpdateRuntime();
  rt.pendingUpdate = { latest: "0.2.99" };
  await installPendingUpdate({ rt, invoke: async cmd => { calls.push(cmd); return "geinstalleerd"; }, rerender: () => {} });
  assert.deepEqual(calls, ["update_install"]);
  assert.equal(rt.pendingUpdate, null);
  assert.equal(rt.installing, false);
  const rt2 = createUpdateRuntime();
  await installPendingUpdate({ rt: rt2, invoke: async () => { throw new Error("mislukt"); }, rerender: () => {} });
  assert.match(rt2.error, /mislukt/);
  assert.equal(rt2.installing, false);
});
