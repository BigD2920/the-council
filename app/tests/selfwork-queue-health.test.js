import test from "node:test";
import assert from "node:assert/strict";
import {
  STUCK_AFTER_MS, queueCounts, markStuckTasks, retryStuckTask, queueBlocker, queueStatusLine, isRunningFlagStale, ensureQueuePrefs,
} from "../src/selfwork-queue-health.js";
import { addTask, ensureTasks, processTasks, tasksPanel, startTaskWatchdog, queueTick } from "../src/selfwork-ui.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const okStatus = { git: true, gh: true, gh_authenticated: true, repo_write_access: true, claude: true, gemini: false };
const mkCtx = (data, invoke, rt = {}) => ({ getData: () => data, rt, invoke, save() {}, addLog() {}, rerender() {} });

test("teller: alleen echt lopende taken zijn actief; de rest heet in de rij", () => {
  const tasks = [{ state: "nieuw" }, { state: "nieuw" }, { state: "goedgekeurd" }, { state: "wacht" }, { state: "bezig" }, { state: "klaar" }, { state: "vastgelopen" }];
  assert.deepEqual(queueCounts(tasks), { active: 1, queued: 3, waitingForOwner: 1, stuck: 1, done: 1, total: 7 });
  const data = {};
  ensureTasks(data); // eerst laden: herstel na herstart zet oude 'bezig'-taken terug in de rij
  data.selfTasks.push(...tasks.map((t, i) => ({ id: "t" + i, text: "x" + i, plan: "", output: "", error: "", at: "nu", ...t })));
  const html = tasksPanel(data, {}, esc, { open: true });
  assert.match(html, /1 bezig[^<]* · 3 in de rij/);
  assert.ok(!/37 actief/.test(html));
});

test("na 50 minuten zonder voortgang wordt een lopende taak Vastgelopen, met reden en knoppen", () => {
  const now = 10_000_000;
  const stale = { id: "a", text: "oud", state: "plannen", startedAt: now - STUCK_AFTER_MS - 1000 };
  const fresh = { id: "b", text: "nieuw", state: "bezig", startedAt: now - 5 * 60_000 };
  const progressed = { id: "c", text: "leeft", state: "bezig", startedAt: now - 3 * STUCK_AFTER_MS, progressAt: now - 60_000 };
  const queued = { id: "d", text: "rij", state: "nieuw", startedAt: 0 };
  const changed = markStuckTasks([stale, fresh, progressed, queued], now);
  assert.deepEqual(changed.map(t => t.id), ["a"]);
  assert.equal(stale.state, "vastgelopen");
  assert.match(stale.error, /Geen voortgang gedurende 50 minuten/);
  assert.equal(fresh.state, "bezig");
  assert.equal(progressed.state, "bezig", "een taak die voortgang meldt is niet vastgelopen");
  assert.equal(queued.state, "nieuw");
  const panelData = {}; ensureTasks(panelData);
  panelData.selfTasks.push({ ...stale, plan: "", output: "", at: "nu" });
  const html = tasksPanel(panelData, {}, esc, { open: true });
  assert.match(html, /Vastgelopen/);
  assert.match(html, /data-task-unstick="a"/);
  assert.match(html, /data-task-stop="a"/);
  assert.equal(retryStuckTask(stale), true);
  assert.equal(stale.state, "nieuw");
  assert.equal(stale.error, "");
});

test("de bezig-vlag van een hangend proces houdt de rij niet eeuwig vast", () => {
  const now = 50_000_000;
  assert.equal(isRunningFlagStale({ running: true, runningSince: now - STUCK_AFTER_MS - 1 }, now), true);
  assert.equal(isRunningFlagStale({ running: true, runningSince: now - 60_000 }, now), false);
  assert.equal(isRunningFlagStale({ running: false, runningSince: 1 }, now), false);
  const data = { selfTasks: [{ state: "nieuw" }] };
  const blocker = queueBlocker({ data, rt: { running: true, runningSince: now - STUCK_AFTER_MS - 1 }, now });
  assert.equal(blocker.code, "stale-run");
  assert.equal(blocker.action.id, "reset");
});

test("blokkade krijgt altijd een zichtbare reden en een knop die het oplost", () => {
  const queued = { selfTasks: [{ state: "nieuw" }] };
  assert.equal(queueBlocker({ data: { selfTasks: [{ state: "klaar" }] }, rt: {} }), null, "geen wachtrij = niets te melden");
  assert.equal(queueBlocker({ data: queued, rt: { running: true, runningSince: Date.now() } }), null);
  const paused = queueBlocker({ data: { ...queued, selfWorkPaused: true }, rt: {} });
  assert.equal(paused.code, "paused");
  assert.equal(paused.action.id, "resume");
  assert.equal(queueBlocker({ data: queued, rt: {}, status: { git: false }, hasAgent: true }).code, "no-git");
  const noAgent = queueBlocker({ data: queued, rt: {}, status: okStatusWithoutAgent(), hasAgent: false });
  assert.equal(noAgent.code, "no-agent");
  assert.match(noAgent.message, /Geen raadslid met quota beschikbaar: koppel een AI in AI-verbindingen/);
  assert.equal(queueBlocker({ data: queued, rt: { preferredCloud: "groq|llama" }, status: okStatusWithoutAgent(), hasAgent: false }), null, "een gekozen cloudmodel is genoeg");
  assert.equal(queueStatusLine(noAgent, queueCounts(queued.selfTasks)).startsWith("⚠️"), true);
  assert.match(queueStatusLine(null, { active: 0, queued: 2, stuck: 0 }), /2 in de rij/);
  assert.equal(queueStatusLine(null, { active: 0, queued: 0, stuck: 0 }), "");
  const html = tasksPanel({ selfTasks: [{ id: "p", text: "wacht", state: "nieuw", plan: "", output: "", error: "", at: "nu" }], selfWorkPaused: true }, {}, esc, { open: true });
  assert.match(html, /data-task-fix="resume"/);
  assert.match(html, /gepauzeerd/);
});
function okStatusWithoutAgent() { return { git: true, claude: false, gemini: false }; }

test("max gelijktijdige taken: standaard 1, begrensd tussen 1 en 5", () => {
  const d = {};
  assert.deepEqual(ensureQueuePrefs(d), { maxActive: 1 });
  d.selfWorkMaxActive = 99; assert.equal(ensureQueuePrefs(d).maxActive, 5);
  d.selfWorkMaxActive = -3; assert.equal(ensureQueuePrefs(d).maxActive, 1);
  d.selfWorkMaxActive = "abc"; assert.equal(ensureQueuePrefs(d).maxActive, 1);
});

test("wachtrij → gestart → klaar (plan, goedkeuring, uitvoering)", async () => {
  const data = {};
  const task = addTask(data, "Verbeter een tekstfout");
  const calls = [];
  const invoke = async (cmd, args) => {
    calls.push(cmd);
    if (cmd === "self_status") return okStatus;
    if (cmd === "self_prepare") return "ok";
    if (cmd === "self_work") return args.mode === "plan" ? "Plan: pas tekst aan" : "Klaar: https://github.com/BigD2920/the-council/pull/999";
    throw new Error("onverwacht " + cmd);
  };
  const rt = {};
  await processTasks(mkCtx(data, invoke, rt));
  assert.equal(task.state, "wacht", "plan klaar, wacht op de eigenaar");
  assert.ok(task.progressAt > 0, "voortgang wordt bijgehouden");
  assert.equal(rt.running, false);
  assert.equal(rt.runningSince, 0);
  task.state = "goedgekeurd";
  await processTasks(mkCtx(data, invoke, rt));
  assert.equal(task.state, "klaar");
  assert.equal(queueCounts(data.selfTasks).done, 1);
  assert.ok(calls.includes("self_work"));
});

test("wachtrij → geblokkeerd met reden: pauze door geweigerde bevestiging blijft zichtbaar en oplosbaar", async () => {
  const data = {};
  const task = addTask(data, "Cloud-taak");
  const invoke = async cmd => { if (cmd === "self_status") return okStatus; if (cmd === "self_prepare") return "ok"; throw new Error("geen cloudaanroep zonder toestemming"); };
  const rt = { preferredCloud: "groq|llama-3.3-70b-versatile" };
  await processTasks({ ...mkCtx(data, invoke, rt), confirmFn: async () => false });
  assert.equal(task.state, "nieuw");
  assert.equal(data.selfWorkPaused, true);
  const blocker = queueBlocker({ data, rt, status: okStatus, hasAgent: true });
  assert.equal(blocker.code, "paused", "de reden is zichtbaar in plaats van stil 60 uur wachten");
  // met toestemming (en dus na 'Takenrij hervatten') start dezelfde taak wel
  data.selfWorkPaused = false;
  const invoke2 = async (cmd, args) => { if (cmd === "self_status") return okStatus; if (cmd === "self_prepare") return "ok"; if (cmd === "self_work") return "Plan"; throw new Error(cmd); };
  await processTasks({ ...mkCtx(data, invoke2, rt), confirmFn: async () => true });
  assert.equal(task.state, "wacht");
});

test("queueTick: start wachtende taken zelf, of meldt waarom niet", async () => {
  const data = {};
  addTask(data, "Taak in de rij");
  const runs = [];
  const rt = {};
  const ctx = mkCtx(data, async cmd => { if (cmd === "self_status") return { git: true, claude: false, gemini: false }; throw new Error(cmd); }, rt);
  assert.equal(await queueTick(ctx, { run: c => runs.push(c) }), "no-agent");
  assert.equal(runs.length, 0);
  assert.equal(rt.blocker.code, "no-agent");
  rt.preferredCloud = "groq|x";
  assert.equal(await queueTick(ctx, { run: c => runs.push(c) }), "gestart");
  assert.equal(runs.length, 1);
  assert.equal(rt.blocker, null);
  const empty = mkCtx({ selfTasks: [] }, async () => ({}), {});
  assert.equal(await queueTick(empty, { run: () => assert.fail("niets te starten") }), "leeg");
});

test("watchdog: zet hangende taken op vastgelopen en maakt een vergrendelde rij vrij", () => {
  const data = {};
  const t = addTask(data, "Hangt");
  ensureTasks(data);
  t.state = "bezig"; t.startedAt = Date.now() - STUCK_AFTER_MS - 5000;
  const rt = { running: true, runningSince: Date.now() - STUCK_AFTER_MS - 5000 };
  const timers = [];
  const logs = [];
  const ctx = { ...mkCtx(data, null, rt), addLog: m => logs.push(m) };
  delete ctx.invoke;
  startTaskWatchdog(ctx, { setTimer: fn => { timers.push(fn); return 1; }, run: () => {} });
  timers[0]();
  assert.equal(t.state, "vastgelopen");
  assert.equal(rt.running, false);
  assert.ok(logs.some(l => /vrijgemaakt/.test(l)));
});
