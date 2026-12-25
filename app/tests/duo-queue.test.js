import test from "node:test";
import assert from "node:assert/strict";
import { createLocalQueue } from "../src/duo-queue.js";
import {
  DUO_STATES,
  addDuo,
  createDuo,
  recoverDuos,
  removeDuo,
  runDuo,
  swapDuoMember,
} from "../src/duo-session.js";
import { duoDetail, duoView } from "../src/pages/duo.js";

const L1 = { kind: "cloud", provider: "ollama", model: "llama3.2:3b", label: "llama3.2:3b (op deze pc)", id: "ollama|llama3.2:3b" };
const L2 = { kind: "cloud", provider: "ollama", model: "qwen3:4b", label: "qwen3:4b (op deze pc)", id: "ollama|qwen3:4b" };
const C1 = { kind: "cloud", provider: "groq", model: "llama-3.3-70b", label: "Groq · llama-3.3-70b", id: "groq|llama-3.3-70b" };
const C2 = { kind: "cloud", provider: "mistral", model: "mistral-small", label: "Mistral · mistral-small", id: "mistral|mistral-small" };

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};

test("nooit meer dan één lokale aanroep tegelijk, terwijl cloud-AI's wel parallel lopen", async () => {
  const queue = createLocalQueue({ maxConcurrent: 1 });
  let activeLocal = 0;
  let peakLocal = 0;
  let activeCloud = 0;
  let peakCloud = 0;
  const localGates = [];
  const cloudGates = [];
  const states2 = [];

  const duoLocal1 = createDuo({ task: "Lokaal 1", worker: L1, reviewer: C1, maxRounds: 1 });
  const duoLocal2 = createDuo({ task: "Lokaal 2", worker: L2, reviewer: C2, maxRounds: 1 });
  const duoCloud1 = createDuo({ task: "Cloud 1", worker: C1, reviewer: C2, maxRounds: 1 });
  const duoCloud2 = createDuo({ task: "Cloud 2", worker: C2, reviewer: C1, maxRounds: 1 });

  const ask = async member => {
    if (member.provider === "ollama") {
      activeLocal++;
      peakLocal = Math.max(peakLocal, activeLocal);
      const gate = deferred();
      localGates.push({ member, gate });
      try {
        await gate.promise;
        return `werk van ${member.model}`;
      } finally {
        activeLocal--;
      }
    }
    activeCloud++;
    peakCloud = Math.max(peakCloud, activeCloud);
    const gate = deferred();
    cloudGates.push({ member, gate });
    try {
      await gate.promise;
      return "OORDEEL: GOED";
    } finally {
      activeCloud--;
    }
  };

  const p1 = runDuo(duoLocal1, { ask, queue });
  const p2 = runDuo(duoLocal2, { ask, queue, onUpdate: d => states2.push(d.state) });
  const p3 = runDuo(duoCloud1, { ask, queue });
  const p4 = runDuo(duoCloud2, { ask, queue });

  await new Promise(r => setTimeout(r, 10));

  assert.equal(activeLocal, 1, "slechts één lokale aanroep mag tegelijk actief zijn");
  assert.equal(duoLocal2.state, "wacht_op_beurt", "tweede lokale sessie wacht op beurt");
  assert.ok(states2.includes("wacht_op_beurt"));
  assert.equal(queue.pendingCount(), 1);
  assert.equal(peakCloud, 2, "cloud-AI's mogen parallel lopen terwijl een lokaal model bezig is");

  // Laat eerste lokale werk + cloud-aanroepen afronden.
  while (localGates.length || cloudGates.length || duoLocal1.state !== "goed" || duoLocal2.state !== "goed" || duoCloud1.state !== "goed" || duoCloud2.state !== "goed") {
    while (localGates.length) localGates.shift().gate.resolve();
    while (cloudGates.length) cloudGates.shift().gate.resolve();
    await new Promise(r => setTimeout(r, 5));
  }
  await Promise.all([p1, p2, p3, p4]);

  assert.equal(peakLocal, 1, "piek van lokale gelijktijdigheid mag nooit boven 1 komen");
  assert.equal(duoLocal1.state, "goed");
  assert.equal(duoLocal2.state, "goed");
  assert.equal(duoCloud1.state, "goed");
  assert.equal(duoCloud2.state, "goed");
  assert.equal(queue.activeCount(), 0);
  assert.equal(queue.pendingCount(), 0);
});

test("stoppen haalt een wachtende sessie direct uit de rij zonder AI aan te roepen", async () => {
  const queue = createLocalQueue({ maxConcurrent: 1 });
  const firstGate = deferred();
  const askedModels = [];
  const stopped = new Set();

  const duo1 = createDuo({ task: "Eerste", worker: L1, reviewer: C1, maxRounds: 1 });
  const duo2 = createDuo({ task: "Tweede (wordt gestopt)", worker: L2, reviewer: C1, maxRounds: 1 });
  const duo3 = createDuo({ task: "Derde (mag door)", worker: L1, reviewer: C2, maxRounds: 1 });

  const ask = async member => {
    askedModels.push(member.model);
    if (member === L1 && askedModels.length === 1) {
      await firstGate.promise;
    }
    return member.provider === "ollama" ? "werk" : "OORDEEL: GOED";
  };

  const p1 = runDuo(duo1, { ask, queue, shouldStop: () => stopped.has(duo1.id) });
  const p2 = runDuo(duo2, { ask, queue, shouldStop: () => stopped.has(duo2.id) });
  const p3 = runDuo(duo3, { ask, queue, shouldStop: () => stopped.has(duo3.id) });

  await new Promise(r => setTimeout(r, 10));
  assert.equal(duo2.state, "wacht_op_beurt");
  assert.equal(duo3.state, "wacht_op_beurt");
  assert.equal(queue.pendingCount(), 2);

  // Stop duo2 terwijl hij in de rij staat.
  stopped.add(duo2.id);
  const removed = queue.cancel(duo2.id);
  assert.equal(removed, true, "cancel moet true teruggeven voor een wachtende sessie");
  await p2;

  assert.equal(duo2.state, "gestopt");
  assert.equal(duo2.round, 0, "een in de rij gestopte sessie verhoogt het rondenummer niet");
  assert.equal(queue.pendingCount(), 1, "duo2 is uit de wachtrij verwijderd");

  // Rond duo1 af; duo3 krijgt daarna gewoon de beurt.
  firstGate.resolve();
  await Promise.all([p1, p3]);
  assert.equal(duo1.state, "goed");
  assert.equal(duo3.state, "goed");
  assert.ok(!askedModels.includes(L2.model), "de gestopte sessie mag geen lokale aanroep meer starten");
});

test("tijdens pauze wisselen behoudt het gesprek en voorkomt dezelfde AI in beide rollen", () => {
  const duo = createDuo({ task: "Bouw iets", worker: L1, reviewer: C1 });
  duo.round = 1;
  duo.state = "wacht";
  duo.workerLog.push({ who: "werker", round: 1, text: "Eerste versie" });
  duo.reviewerLog.push({ who: "controleur", round: 1, verdict: "aanpassen", text: "Maak het korter" });
  duo.nextPrompt = "Maak het korter";
  duo.steering.push({ text: "Blijf in het Nederlands" });

  // Zelfde AI als controleur wordt geweigerd.
  assert.throws(() => swapDuoMember(duo, "worker", C1), /verschillende/);
  assert.throws(() => swapDuoMember(duo, "reviewer", L1), /verschillende/);

  // Geldige wissel van Werker en Controleur behoudt alle historie.
  assert.equal(swapDuoMember(duo, "worker", L2), true);
  assert.equal(duo.worker.id, L2.id);
  assert.equal(swapDuoMember(duo, "reviewer", C2), true);
  assert.equal(duo.reviewer.id, C2.id);
  assert.equal(duo.workerLog.length, 1);
  assert.equal(duo.reviewerLog.length, 1);
  assert.equal(duo.nextPrompt, "Maak het korter");
  assert.equal(duo.steering.length, 1);

  // Tijdens lopen of wachten op beurt is wisselen niet toegestaan.
  duo.state = "werkt";
  assert.throws(() => swapDuoMember(duo, "worker", L1), /Pauzeer|stop/i);
  duo.state = "wacht_op_beurt";
  assert.throws(() => swapDuoMember(duo, "reviewer", C1), /Pauzeer|stop/i);
});

test("removeDuo verwijdert een sessie en kiest netjes een nieuwe actieve sessie; recoverDuos herstelt wacht_op_beurt", () => {
  const data = {};
  const d1 = addDuo(data, createDuo({ task: "Taak 1", worker: L1, reviewer: C1 }));
  const d2 = addDuo(data, createDuo({ task: "Taak 2", worker: L2, reviewer: C2 }));
  d1.state = "wacht_op_beurt";
  recoverDuos(data);
  assert.equal(d1.state, "gestopt");

  assert.equal(data.activeDuoId, d2.id);
  const removed = removeDuo(data, d2.id);
  assert.equal(removed?.id, d2.id);
  assert.equal(data.duos.length, 1);
  assert.equal(data.activeDuoId, d1.id);

  removeDuo(data, d1.id);
  assert.equal(data.duos.length, 0);
  assert.equal(data.activeDuoId, null);
});

test("duoDetail en duoView tonen Wacht op beurt, wisselkeuze tijdens pauze en verwijderknop", () => {
  assert.equal(DUO_STATES.wacht_op_beurt, "Wacht op beurt");

  const paused = createDuo({ task: "Gepauzeerd", worker: L1, reviewer: C1 });
  paused.state = "wacht";
  const htmlPaused = duoDetail(paused, { task: "", worker: "", reviewer: "", steer: "", error: "", auto: true, open: false }, [L1, L2, C1, C2]);
  assert.match(htmlPaused, /id="duo-swap-worker"/);
  assert.match(htmlPaused, /id="duo-swap-reviewer"/);
  assert.match(htmlPaused, /id="duo-delete"/);
  // De AI van de andere rol is uitgeschakeld in de wissel-dropdown.
  assert.match(htmlPaused, new RegExp(`value="${C1.id.replace("|", "\\|")}"[^>]*disabled`));

  const queued = createDuo({ task: "In de rij", worker: L2, reviewer: C2 });
  queued.state = "wacht_op_beurt";
  const data = { preferences: { councilMembers: [] } };
  addDuo(data, queued);
  const htmlQueued = duoView(data, { loaded: true, providers: [{ id: "mistral", has_key: true }], models: { ollama: [L2.model] }, cli: [] });
  assert.match(htmlQueued, /Wacht op beurt/);
  assert.match(htmlQueued, /id="duo-stop"/);
  assert.doesNotMatch(htmlQueued, /id="duo-swap-worker"/);
});

test("een fout tijdens een lokale aanroep geeft het slot direct vrij voor de volgende sessie", async () => {
  const queue = createLocalQueue({ maxConcurrent: 1 });
  const d1 = createDuo({ task: "Faalt", worker: L1, reviewer: C1, maxRounds: 1 });
  const d2 = createDuo({ task: "Volgende slaagt", worker: L2, reviewer: C2, maxRounds: 1 });

  const ask = async member => {
    if (member === L1) throw new Error("Ollama tijdelijk stuk");
    return member === L2 ? "werk" : "OORDEEL: GOED";
  };

  await Promise.all([runDuo(d1, { ask, queue }), runDuo(d2, { ask, queue })]);
  assert.equal(d1.state, "fout");
  assert.equal(d2.state, "goed");
  assert.equal(queue.activeCount(), 0);
  assert.equal(queue.pendingCount(), 0);
});
