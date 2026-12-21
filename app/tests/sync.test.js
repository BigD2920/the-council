import test from "node:test";
import assert from "node:assert/strict";
import { mergeSnapshots, buildSnapshot, parseNlDate, deviceId, SYNC_FORMAT, ensureSyncPrefs, stampIds, mergeTombstones, syncStatus, detectConflicts } from "../src/sync.js";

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
  assert.equal(ensureSyncPrefs({}).enabled, true, "synchronisatie staat altijd aan");
  assert.equal(buildSnapshot(d, id).format, SYNC_FORMAT);
});

test("drie apparaten (pc, laptop, gsm): mob-id, berichten en zelfwerk-taken netjes samengevoegd", () => {
  const mobStore = new Map();
  const mobStorage = { getItem: k => mobStore.get(k), setItem: (k, v) => mobStore.set(k, v) };
  const mobId = deviceId(mobStorage, { userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9)" });
  assert.match(mobId, /^mob-[a-z0-9]{8,}$/);

  const phone = {
    chat: [msg("user", "bericht vanaf gsm", "15/12/2026, 08:15:00")],
    memory: [{ text: "onderweg op gsm" }],
    projects: [{ id: "p1", name: "Council" }],
    selfTasks: [{ id: "t-voice-1", text: "Voicechat ruisfilter", state: "nieuw", plan: "", output: "" }],
    syncSavedAt: "2026-12-15T08:15:05Z",
  };
  const laptop = {
    chat: [msg("user", "bericht vanaf laptop", "15/12/2026, 08:10:00")],
    memory: [{ text: "laptop-notitie" }],
    projects: [{ id: "p1", name: "Council" }, { id: "p3", name: "Studie" }],
    selfTasks: [{ id: "t-voice-1", text: "Voicechat ruisfilter", state: "wacht", plan: "Plan: filter", output: "" }],
    syncSavedAt: "2026-12-15T08:20:00Z",
  };
  const pc = {
    chat: [msg("user", "bericht vanaf pc", "15/12/2026, 08:25:00")],
    memory: [{ text: "pc-notitie" }],
    projects: [{ id: "p1", name: "Council" }],
    selfTasks: [{ id: "t-voice-1", text: "Voicechat ruisfilter", state: "klaar", plan: "Plan: filter", output: "PR https://github.com/BigD2920/the-council/pull/88" }],
    syncSavedAt: "2026-12-15T08:30:00Z",
  };

  // GSM haalt laptop + pc op: ziet alle 3 berichten in tijdsvolgorde én de voltooide PR-status van de pc!
  const res = mergeSnapshots(phone, [buildSnapshot(laptop, "pc-laptop001"), buildSnapshot(pc, "pc-desktop01")], mobId);
  assert.equal(res.devices, 2);
  assert.ok(res.changed);
  assert.deepEqual(phone.chat.map(m => m.text), ["bericht vanaf laptop", "bericht vanaf gsm", "bericht vanaf pc"]);
  assert.equal(phone.memory.length, 3);
  assert.equal(phone.selfTasks.length, 1);
  assert.equal(phone.selfTasks[0].state, "klaar");
  assert.match(phone.selfTasks[0].output, /pull\/88/);

  // Ook een overdracht-checkpoint (wanneer een AI uitvalt door usage-limiet op pc) synct naar laptop & gsm.
  const laptopFresh = { selfTasks: [{ id: "t-wip", text: "Audio VAD", state: "goedgekeurd", plan: "Plan VAD" }], syncSavedAt: "2026-12-15T09:00:00Z" };
  const pcPaused = { selfTasks: [{ id: "t-wip", text: "Audio VAD", state: "overdracht", checkpointBranch: "council/audio-vad-1", checkpointCommit: "beef123", draftPr: "https://github.com/BigD2920/the-council/pull/91", changedFiles: ["app/src/voice.js"] }], syncSavedAt: "2026-12-15T09:05:00Z" };
  mergeSnapshots(laptopFresh, [buildSnapshot(pcPaused, "pc-desktop01")], "pc-laptop001");
  assert.equal(laptopFresh.selfTasks[0].state, "overdracht");
  assert.equal(laptopFresh.selfTasks[0].checkpointBranch, "council/audio-vad-1");
  assert.equal(laptopFresh.selfTasks[0].draftPr, "https://github.com/BigD2920/the-council/pull/91");
  assert.equal(laptopFresh.selfTasks[0].plan, "Plan VAD");
});

import { ensureSharedModelProfile, missingPreferredModelsOnDevice, syncNow } from "../src/sync.js";

test("Issue #33 + App Studio + AI Radar sync: gescheiden apparaat-inventarissen, apps/builds merge en offline herstel", async () => {
  const desktop = {
    apps: [{ id: "focus", name: "FocusTimer", status: "Ontwikkeling", builds: [{ version: 2, at: "15/12/2026, 10:00", html: "<html>v2</html>" }] }],
    learningRadar: { bookmarks: ["whisper-ai"], readIds: ["whisper-ai"], briefings: [{ id: "b1", title: "Whisper" }] },
    sharedModelProfile: { preferredFamily: "mistral", byTask: { chat: "mistral:7b", code: "qwen3:8b", vision: "", voice: "" }, fallbackOrder: ["apertus:8b"], updatedAt: "2026-12-15T10:00:00Z" },
    availableModels: [{ name: "mistral:7b" }, { name: "qwen3:8b" }],
    syncSavedAt: "2026-12-15T10:00:00Z",
  };
  const phone = {
    apps: [
      { id: "focus", name: "FocusTimer", status: "Idee", builds: [{ version: 1, at: "15/12/2026, 09:00", html: "<html>v1</html>" }] },
      { id: "gsm-idee", name: "GSM Notities", status: "Idee", builds: [] },
    ],
    learningRadar: { bookmarks: ["mcp-protocol"], readIds: [], briefings: [{ id: "b2", title: "MCP" }] },
    availableModels: [],
    syncSavedAt: "2026-12-15T09:50:00Z",
  };

  const res = mergeSnapshots(phone, [buildSnapshot(desktop, "pc-desktop01")], "mob-phone001");
  assert.equal(res.devices, 1);
  // Apps + builds van beide apparaten bewaard (geen overschrijving!).
  assert.deepEqual(phone.apps.map(a => a.id).sort(), ["focus", "gsm-idee"]);
  assert.deepEqual(phone.apps.find(a => a.id === "focus").builds.map(b => b.version), [2, 1]);
  // AI Radar bladwijzers en briefings samengevoegd.
  assert.deepEqual(phone.learningRadar.bookmarks.sort(), ["mcp-protocol", "whisper-ai"]);
  assert.equal(phone.learningRadar.briefings.length, 2);
  // Issue #33: gedeeld modelprofiel synct, maar inventarissen blijven gescheiden per apparaat!
  assert.equal(ensureSharedModelProfile(phone).byTask.code, "qwen3:8b");
  assert.deepEqual(phone.deviceInventories["pc-desktop01"].installedModels, ["mistral:7b", "qwen3:8b"]);
  assert.deepEqual(phone.deviceInventories["mob-phone001"].installedModels, []);
  const missingOnPhone = missingPreferredModelsOnDevice(phone, []);
  assert.equal(missingOnPhone.length, 3, "gsm moet eerlijk melden dat desktop-modellen lokaal ontbreken");
  const missingOnDesktop = missingPreferredModelsOnDevice(desktop, desktop.availableModels);
  assert.deepEqual(missingOnDesktop.map(m => m.model), ["apertus:8b"]);

  // Offline sync zet pendingPush=true en herstelt naar false bij volgende succesvolle sync.
  let online = false;
  const storage = { getItem: () => "mob-phone001", setItem() {} };
  const invoke = async cmd => {
    if (!online) throw new Error("Geen internetverbinding");
    if (cmd === "sync_pull") return [];
    return "ok";
  };
  const failRes = await syncNow({ data: phone, invoke, save() {}, addLog() {}, storage });
  assert.equal(failRes.ok, false);
  assert.equal(phone.preferences.sync.pendingPush, true);
  online = true;
  const okRes = await syncNow({ data: phone, invoke, save() {}, addLog() {}, storage });
  assert.equal(okRes.ok, true);
  assert.equal(phone.preferences.sync.pendingPush, false);
});

test("huis-pc naar laptop en gsm: toegevoegde Council-modellen, teams en zetels worden nooit gewist door een lege/nieuwere laptop of gsm", () => {
  const homePc = {
    preferences: {
      councilMembers: [
        { provider: "groq", model: "llama-3.3-70b-versatile" },
        { provider: "mistral", model: "mistral-small-latest" },
      ],
      bench: [
        { provider: "gemini", model: "gemini-2.5-flash" },
      ],
      connections: {
        groq: { model: "llama-3.3-70b-versatile" },
        mistral: { model: "mistral-small-latest" },
      },
    },
    specialistTeams: {
      voice: [{ kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile", bloc: "Amerika's" }],
      screen: [{ kind: "cloud", provider: "gemini", model: "gemini-2.5-flash", bloc: "Amerika's" }],
    },
    candidates: [
      { id: "c-eu-1", name: "Mistral Small", provider: "Mistral", origin: "Frankrijk", bloc: "Europa" },
    ],
    seats: [
      { id: "eu-1", label: "Europa · 01", bloc: "Europa", candidateId: "c-eu-1", pinned: true },
      { id: "as-1", label: "Azië · 01", bloc: "Azië", candidateId: "", pinned: false },
    ],
    syncSavedAt: "2026-12-14T22:00:00Z",
  };

  // Laptop is vandaag nieuwer geopend met een lege Council (0 modellen, lege teams, lege zetels)
  const laptop = {
    preferences: {
      councilMembers: [],
      bench: [],
      connections: { groq: { model: "" }, mistral: { model: "" } },
    },
    specialistTeams: { voice: [], screen: [] },
    candidates: [],
    seats: [
      { id: "eu-1", label: "Europa · 01", bloc: "Europa", candidateId: "", pinned: false },
      { id: "as-1", label: "Azië · 01", bloc: "Azië", candidateId: "", pinned: false },
    ],
    syncSavedAt: "2026-12-15T12:48:00Z",
  };

  const res = mergeSnapshots(laptop, [buildSnapshot(homePc, "pc-huis0001")], "pc-laptop01");
  assert.ok(res.changed);
  assert.deepEqual(
    laptop.preferences.councilMembers.map(m => `${m.provider}|${m.model}`),
    ["groq|llama-3.3-70b-versatile", "mistral|mistral-small-latest"],
    "laptop moet exact de op de huis-pc toegevoegde Council-modellen krijgen"
  );
  assert.deepEqual(laptop.preferences.bench, [{ provider: "gemini", model: "gemini-2.5-flash" }]);
  assert.equal(laptop.preferences.connections.mistral.model, "mistral-small-latest");
  assert.equal(laptop.specialistTeams.voice.length, 1);
  assert.equal(laptop.specialistTeams.screen.length, 1);
  assert.equal(laptop.seats[0].candidateId, "c-eu-1");
  assert.equal(laptop.seats[0].pinned, true);
  assert.equal(laptop.candidates.length, 1);
});

import { SYNC_INTERVAL_MS, recordDeletion, bindSyncAutoTriggers, summarizeSyncDevices } from "../src/sync.js";

test("snelle sync-interval (60s) + verwijder-tombstones (Issue #71): verwijderde apps, projecten en herinneringen keren niet terug op pc/laptop/gsm", () => {
  assert.equal(SYNC_INTERVAL_MS, 60_000);

  const pc = {
    projects: [
      { id: "p-keep", name: "Blijft", at: "2026-12-15T09:00:00Z" },
      { id: "p-del", name: "Oud project", at: "2026-12-15T09:00:00Z" },
    ],
    apps: [{ id: "app-del", name: "Tijdelijke app", at: "2026-12-15T09:00:00Z", builds: [] }],
    memory: [
      { id: "mem-keep", text: "Behouden notitie", at: "2026-12-15T09:00:00Z" },
      { id: "mem-del", text: "Verwijderde notitie", at: "2026-12-15T09:00:00Z" },
    ],
    activeProjectId: "p-del",
    syncSavedAt: "2026-12-15T10:10:00Z", // PC sloeg later een los chatbericht op, maar de oude items zelf zijn van 09:00
  };

  const phone = structuredClone(pc);
  phone.syncSavedAt = "2026-12-15T09:30:00Z";
  assert.equal(recordDeletion(phone, "projects", "p-del", "2026-12-15T10:00:00Z"), true);
  assert.equal(recordDeletion(phone, "apps", "app-del", "2026-12-15T10:00:00Z"), true);
  assert.equal(recordDeletion(phone, "memory", "mem-del", "2026-12-15T10:00:00Z"), true);
  assert.equal(phone.activeProjectId, "p-keep");

  // PC haalt GSM-snapshot op: verwijderingen van 10:00 winnen van oude items van 09:00, ook al sloeg PC om 10:10 iets anders op!
  mergeSnapshots(pc, [buildSnapshot(phone, "mob-gsm00001")], "pc-huis0001");
  assert.deepEqual(pc.projects.map(p => p.id), ["p-keep"]);
  assert.deepEqual(pc.apps, [], "laatste verwijderde app mag niet terugkeren");
  assert.deepEqual(pc.memory.map(m => m.id), ["mem-keep"]);
  assert.equal(pc.activeProjectId, "p-keep");

  // Een oprecht nieuwere bewerking (10:30 > 10:00) wint netjes van de oudere tombstone.
  const laptop = {
    apps: [{ id: "app-del", name: "Herstelde app", updatedAt: "2026-12-15T10:30:00Z", builds: [] }],
    syncSavedAt: "2026-12-15T10:30:00Z",
  };
  mergeSnapshots(pc, [buildSnapshot(laptop, "pc-laptop01")], "pc-huis0001");
  assert.deepEqual(pc.apps.map(a => a.name), ["Herstelde app"]);
});

test("stampIds kent ids toe aan items er zonder en is idempotent", () => {
  const d = {
    chat: [{ role: "user", text: "hallo" }, { role: "assistant", text: "hi", id: "bestaand-id" }],
    memory: [{ text: "geen id" }],
  };
  stampIds(d);
  assert.ok(d.chat[0].id && d.chat[0].id.length >= 8);
  assert.equal(d.chat[1].id, "bestaand-id");
  assert.ok(d.memory[0].id && d.memory[0].id.length >= 8);
  const idA = d.chat[0].id;
  const idM = d.memory[0].id;
  stampIds(d);
  assert.equal(d.chat[0].id, idA);
  assert.equal(d.memory[0].id, idM);
});

test("mergeTombstones alleen geldige tijdstempels en newest-wins", () => {
  const merged = mergeTombstones([
    { d: { syncTombstones: { projects: { "p-1": "2026-12-15T09:00:00Z" }, memory: { "m-1": "ongeldig" } } } },
    { d: { syncTombstones: { projects: { "p-1": "2026-12-15T10:00:00Z", "p-2": "2026-12-15T08:00:00Z" } } } },
  ]);
  assert.deepEqual(merged.projects, { "p-1": "2026-12-15T10:00:00Z", "p-2": "2026-12-15T08:00:00Z" });
  assert.equal(Object.keys(merged.memory).length, 0, "ongeldige tijdstempel wordt genegeerd");
});

test("syncNow geslaagde ronde: pull levert bestanden, merge slaagt, push slaagt, pendingPush=false", async () => {
  const phone = {
    chat: [],
    memory: [],
    preferences: { sync: { enabled: true, pendingPush: false, lastError: "" } },
    syncSavedAt: "2026-12-15T08:00:00Z",
  };
  let pushed = null;
  let pulled = 0;
  const invoke = async (cmd, opts) => {
    if (cmd === "sync_pull") {
      pulled++;
      return [{ name: "pc-1.json", content: JSON.stringify({ format: SYNC_FORMAT, device: "pc-1", savedAt: "2026-12-15T08:05:00Z", data: { chat: [{ role: "user", text: "van pc", at: "2026-12-15T08:06:00Z", id: "m-pc-1" }] } }) }];
    }
    if (cmd === "sync_push") { pushed = opts && opts.content ? JSON.parse(opts.content) : null; return "ok"; }
    throw new Error("onbekend commando: " + cmd);
  };
  let logged = "";
  const res = await syncNow({ data: phone, invoke, save() {}, addLog: m => { logged = m; }, storage: { getItem: () => "mob-x", setItem() {} } });
  assert.equal(res.ok, true);
  assert.equal(pulled, 1);
  assert.ok(pushed, "push aangeroep met snapshot");
  assert.equal(phone.preferences.sync.pendingPush, false);
  assert.equal(phone.preferences.sync.lastError, "");
  assert.deepEqual(phone.chat.map(m => m.text), ["van pc"]);
  assert.match(logged, /samengevoegd/);
});

test("syncNow push-mislukking zet pendingPush=true en bewaart fout", async () => {
  const phone = {
    chat: [],
    memory: [],
    preferences: { sync: { enabled: true, pendingPush: false, lastError: "" } },
    syncSavedAt: "2026-12-15T08:00:00Z",
  };
  const invoke = async (cmd, opts) => {
    if (cmd === "sync_pull") return [];
    if (cmd === "sync_push") throw new Error("GitHub rate-limited");
    throw new Error("onbekend: " + cmd);
  };
  const res = await syncNow({ data: phone, invoke, save() {}, addLog() {}, storage: { getItem: () => "mob-x", setItem() {} } });
  assert.equal(res.ok, false);
  assert.equal(phone.preferences.sync.pendingPush, true);
  assert.match(phone.preferences.sync.lastError, /rate-limited/);
});

test("bindSyncAutoTriggers (online/visibilitychange) en summarizeSyncDevices voor 3 apparaten", async () => {
  const winListeners = new Map();
  const docListeners = new Map();
  const fakeWin = {
    addEventListener: (e, fn) => winListeners.set(e, fn),
    removeEventListener: (e) => winListeners.delete(e),
  };
  const fakeDoc = {
    visibilityState: "hidden",
    addEventListener: (e, fn) => docListeners.set(e, fn),
    removeEventListener: (e) => docListeners.delete(e),
  };
  let now = 100_000;
  const reasons = [];
  const cleanup = bindSyncAutoTriggers(async r => { reasons.push(r); }, { minGapMs: 15_000, win: fakeWin, doc: fakeDoc, nowFn: () => now });

  // Hidden visibilitychange mag niets triggeren.
  docListeners.get("visibilitychange")();
  assert.deepEqual(reasons, []);

  // Online event triggert direct.
  winListeners.get("online")();
  await Promise.resolve();
  assert.deepEqual(reasons, ["online"]);

  // Binnen minGapMs (15s) wordt een tweede trigger gedebounced.
  now += 5_000;
  fakeDoc.visibilityState = "visible";
  docListeners.get("visibilitychange")();
  await Promise.resolve();
  assert.deepEqual(reasons, ["online"]);

  // Na minGapMs triggert terugkeer op voorgrond weer netjes.
  now += 20_000;
  docListeners.get("visibilitychange")();
  await Promise.resolve();
  assert.deepEqual(reasons, ["online", "visible"]);

  cleanup();
  assert.equal(winListeners.size, 0);
  assert.equal(docListeners.size, 0);

  // Samenvatting voor 3 apparaten (huis-pc, laptop, gsm).
  const info = summarizeSyncDevices({
    preferences: {
      sync: {
        enabled: true,
        pendingPush: false,
        lastSync: "2026-12-15T12:00:00Z",
        knownDevices: [
          { device: "pc-laptop01", platform: "pc/laptop", savedAt: "2026-12-15T11:55:00Z" },
          { device: "mob-gsm00001", platform: "gsm", savedAt: "2026-12-15T11:58:00Z" },
        ],
      },
    },
  }, "pc-huis0001");
  assert.equal(info.totalDevices, 3);
  assert.equal(info.desktopCount, 2);
  assert.equal(info.mobileCount, 1);
  assert.match(info.summary, /3 apparaten gesynchroniseerd/);
});

test("syncStatus geeft duidelijke Nederlandse status: altijd aan, offline, pending push, gesynchroniseerd", () => {
  // Synchronisatie kan niet meer uitgeschakeld worden (eigenaar 2026-12-19).
  const off = syncStatus({ preferences: { sync: { enabled: false } } });
  assert.equal(off.enabled, true);
  assert.doesNotMatch(off.summary, /uitgeschakeld/);

  // Pending push.
  const pending = syncStatus({ preferences: { sync: { enabled: true, pendingPush: true, lastSync: "2026-12-15T12:00:00Z" } } });
  assert.equal(pending.enabled, true);
  assert.equal(pending.pendingPush, true);
  assert.match(pending.summary, /wijzigingen klaar om te uploaden/);

  // Offline.
  const offline = syncStatus({ preferences: { sync: { enabled: true, pendingPush: false, lastSync: "2026-12-15T12:00:00Z" } } });
  // navigator.onLine in test-omgeving is true; we test alleen dat online-veld bestaat.
  assert.equal(typeof offline.online, "boolean");

  // Gesynchroniseerd met 2 apparaten.
  const synced = syncStatus({
    preferences: {
      sync: { enabled: true, pendingPush: false, lastSync: new Date().toISOString(), knownDevices: [{ device: "a" }, { device: "b" }] },
    },
  });
  assert.equal(synced.enabled, true);
  assert.equal(synced.pendingPush, false);
  assert.equal(synced.deviceCount, 2);
  assert.match(synced.summary, /2 apparaten gesynchroniseerd/);
});

test("detectConflicts vindt overlappende wijzigingen van twee apparaten aan hetzelfde item", () => {
  const now = Date.now();
  const snapA = {
    device: "pc-aaa",
    savedAt: new Date(now - 1000).toISOString(),
    data: {
      projects: [{ id: "p-1", name: "Project A", at: new Date(now).toISOString() }],
      memory: [{ id: "m-1", text: "van pc-a", at: new Date(now).toISOString() }],
    },
  };
  const snapB = {
    device: "pc-bbb",
    savedAt: new Date(now - 1000).toISOString(),
    data: {
      projects: [{ id: "p-1", name: "Project B", at: new Date(now + 1000).toISOString() }],
      apps: [{ id: "app-1", name: "App X", at: new Date(now).toISOString() }],
    },
  };
  // Geen conflict voor app-1 (alleen in snapB).
  const res = detectConflicts([snapA, snapB]);
  assert.equal(res.length, 1, "alleen project p-1 is een conflict");
  assert.equal(res[0].kind, "projects");
  assert.equal(res[0].id, "p-1");
  assert.deepEqual(res[0].devices.sort(), ["pc-aaa", "pc-bbb"]);
});

test("detectConflicts meldt geen conflict bij hetzelfde apparaat of ruime tijdsafstand", () => {
  const now = Date.now();
  const snapA = {
    device: "pc-aaa",
    savedAt: new Date(now).toISOString(),
    data: { projects: [{ id: "p-1", name: "Project A", at: new Date(now).toISOString() }] },
  };
  // Zelfde apparaat, andere tijd → geen conflict.
  const snapB = {
    device: "pc-aaa",
    savedAt: new Date(now + 2_000).toISOString(),
    data: { projects: [{ id: "p-1", name: "Project B", at: new Date(now + 2_000).toISOString() }] },
  };
  assert.deepEqual(detectConflicts([snapA, snapB]), []);

  // Twee apparaten maar 1 uur uit elkaar → geen conflict (boven de 15 min drempel).
  const snapC = {
    device: "pc-bbb",
    savedAt: new Date(now + 60 * 60_000).toISOString(),
    data: { projects: [{ id: "p-1", name: "Project C", at: new Date(now + 60 * 60_000).toISOString() }] },
  };
  assert.deepEqual(detectConflicts([snapA, snapC]), []);
});

test("detectConflicts negeert ongeldige of lege snapshots", () => {
  assert.deepEqual(detectConflicts([null, { format: "ander" }, { device: "x", data: {} }]), []);
  assert.deepEqual(detectConflicts([]), []);
});




test("detectConflicts: geen conflict na normale sync met identiek item op twee apparaten", () => {
  const at = "2026-12-18T10:00:00.000Z";
  const snapA = { device: "pc-a", savedAt: at, data: { projects: [{ id: "p-1", name: "Project A", at }] } };
  const snapB = { device: "laptop-b", savedAt: at, data: { projects: [{ id: "p-1", name: "Project A", at }] } };
  assert.deepEqual(detectConflicts([snapA, snapB]), []);
});

test("detectConflicts: apparaat met twee wijzigingen verbergt conflict met ander apparaat niet", () => {
  const base = Date.parse("2026-12-18T10:00:00.000Z");
  const snapA1 = { device: "pc-a", savedAt: new Date(base).toISOString(), data: { projects: [{ id: "p-1", name: "Oud", at: new Date(base - 60_000).toISOString() }] } };
  const snapA2 = { device: "pc-a", savedAt: new Date(base).toISOString(), data: { projects: [{ id: "p-1", name: "Nieuw A", at: new Date(base).toISOString() }] } };
  const snapB = { device: "laptop-b", savedAt: new Date(base).toISOString(), data: { projects: [{ id: "p-1", name: "Nieuw B", at: new Date(base + 5_000).toISOString() }] } };
  const res = detectConflicts([snapA1, snapA2, snapB]);
  assert.equal(res.length, 1);
  assert.deepEqual(res[0].devices.sort(), ["laptop-b", "pc-a"]);
});

test("syncStatus: lege lastSync is niet 'duizenden minuten geleden'", () => {
  const st = syncStatus({ preferences: { sync: { enabled: true, pendingPush: false, lastSync: "", knownDevices: [] } } });
  assert.equal(st.staleMinutes, null);
  assert.doesNotMatch(st.summary, /minuten geleden/);
});
