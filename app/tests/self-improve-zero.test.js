import test from "node:test";
import assert from "node:assert/strict";
import {
  SELF_IMPROVEMENT_TASK,
  tasksPanel,
  bindTasks,
  resetSelfImprovement,
  startSelfImprovementFromZero,
} from "../src/selfwork-ui.js";
import { isOpenImprovementCycleProposal, resetImprovementCycleProposals } from "../src/improvement.js";

const esc = s => String(s ?? "");

test("vanaf 0: de zelfanalyse-opdracht begint bij nul", () => {
  assert.match(SELF_IMPROVEMENT_TASK, /vanaf nul/i);
  assert.match(SELF_IMPROVEMENT_TASK, /kritische zelfanalyse/i);
  assert.match(SELF_IMPROVEMENT_TASK, /Wijzig niets/i);
});

test("resetSelfImprovement wist oude zelfverbeter-taken en open cyclusvoorstellen", () => {
  const data = {
    selfTasks: [
      { id: "a", text: "zelf", track: "self-improvement-proposal", state: "nieuw" },
      { id: "b", text: "voicechat", track: "voicechat", state: "nieuw" },
    ],
    proposals: [
      { id: "p1", source: "Improvement Cycle · Groq", status: "Nieuw" },
      { id: "p2", source: "Improvement Cycle · Groq", status: "Uitgesteld" },
      { id: "p3", source: "Improvement Cycle · Groq", status: "Goedgekeurd" },
      { id: "p4", source: "Roster Manager", status: "Nieuw" },
    ],
    selfWorkPaused: true,
  };
  const r = resetSelfImprovement(data);
  assert.equal(r.tasks, 1);
  assert.equal(r.proposals, 2);
  assert.deepEqual(data.selfTasks.map(t => t.id), ["b"]);
  assert.deepEqual(data.proposals.map(p => p.id), ["p3", "p4"], "besliste en niet-cyclusvoorstellen blijven staan");
  assert.equal(data.selfWorkPaused, false);
});

test("resetImprovementCycleProposals herkent alleen open cyclusvoorstellen", () => {
  assert.equal(isOpenImprovementCycleProposal({ source: "Improvement Cycle · Groq", status: "Nieuw" }), true);
  assert.equal(isOpenImprovementCycleProposal({ source: "Improvement Cycle · Groq", status: "Afgewezen" }), false);
  assert.equal(isOpenImprovementCycleProposal({ source: "Handmatig", status: "Nieuw" }), false);
  const data = { proposals: [{ source: "Improvement Cycle · X", status: "Nieuw" }] };
  assert.equal(resetImprovementCycleProposals(data), 1);
  assert.deepEqual(data.proposals, []);
});

test("startSelfImprovementFromZero start een verse zoektaak in de wachtrij", () => {
  const data = {
    selfTasks: [{ id: "oud", text: "oud", track: "self-improvement-proposal" }],
    proposals: [{ id: "p1", source: "Improvement Cycle · Groq", status: "Nieuw" }],
  };
  const { reset, task } = startSelfImprovementFromZero(data);
  assert.equal(reset.tasks, 1);
  assert.equal(reset.proposals, 1);
  assert.equal(task.state, "nieuw");
  assert.equal(task.track, "self-improvement-proposal");
  assert.match(task.text, /vanaf nul/i);
  assert.equal(data.selfTasks.length, 1);
  assert.equal(data.selfTasks[0].id, task.id);
});

test("de Zelf verbeteren-tab toont een duidelijke handmatige start vanaf 0", () => {
  const html = tasksPanel({ selfTasks: [], preferences: {} }, {}, esc);
  assert.match(html, /id="tk-self-improve"/);
  assert.match(html, /Zoek zelf verbeterkansen/);
  assert.match(html, /vanaf 0/i);
  assert.match(html, /alleen wanneer jij klikt/i);
});

test("de knop op de tab start handmatig vanaf 0 en wist de oude zoektocht", () => {
  const btn = { onclick: null };
  const prevDoc = globalThis.document;
  globalThis.document = {
    querySelector: sel => (sel === "#tk-self-improve" ? btn : null),
    querySelectorAll: () => [],
  };
  try {
    const data = {
      selfTasks: [{ id: "oud", text: "oud", track: "self-improvement-proposal", state: "klaar" }],
      proposals: [{ id: "p1", source: "Improvement Cycle · Groq", status: "Nieuw" }],
      selfWorkPaused: true,
    };
    const logs = [];
    // invoke() geeft nooit antwoord terug, zodat de achtergrondverwerking stopt
    // en de test het resultaat van de klik synchroon kan controleren.
    bindTasks({
      getData: () => data,
      rt: { watchdogTimer: 1 },
      invoke: () => new Promise(() => {}),
      save() {},
      addLog: t => logs.push(t),
      rerender() {},
    });
    assert.equal(typeof btn.onclick, "function", "de knop is gekoppeld");
    btn.onclick();
    assert.equal(data.selfTasks.length, 1);
    assert.notEqual(data.selfTasks[0].id, "oud", "de oude zelfverbeter-taak is gewist");
    assert.equal(data.selfTasks[0].track, "self-improvement-proposal");
    assert.equal(data.proposals.length, 0, "het oude open cyclusvoorstel is gewist");
    assert.equal(data.selfWorkPaused, false);
    assert.ok(data.selfImproveStartedAt, "de starttijd is bewaard");
    assert.match(logs.join(" "), /vanaf 0 gestart/i);
  } finally {
    globalThis.document = prevDoc;
  }
});
