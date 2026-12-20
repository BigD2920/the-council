import test from "node:test";
import assert from "node:assert/strict";
import {
  BLOCK_TYPES,
  blockProgress,
  blockProgressLabel,
  createBlock,
  createWorkflow,
  templateBlockNames,
  templateSteps,
  templateToWorkflow,
  validateWorkflow,
  workflowProgressSummary,
  workflowToTasks,
  WORKFLOW_TEMPLATES,
} from "../src/workflows.js";

test("er zijn twee sjablonen", () => {
  assert.equal(WORKFLOW_TEMPLATES.length, 2);
  const ids = WORKFLOW_TEMPLATES.map(t => t.id);
  assert.ok(ids.includes("zelfverbetering"));
  assert.ok(ids.includes("idee-uitwerken"));
});

test("sjabloon 'zelfverbetering' geeft de juiste stappen op volgorde", () => {
  const steps = templateSteps("zelfverbetering");
  assert.deepEqual(steps.map(s => s.name), ["Plan", "Bouwen", "Testen", "Criticus", "Pull request"]);
  assert.equal(steps[0].type, BLOCK_TYPES.AI_ROLE);
  assert.equal(steps[2].type, BLOCK_TYPES.CHECK);
  assert.equal(steps[4].type, BLOCK_TYPES.END_PR);
});

test("sjabloon 'idee-uitwerken' geeft de juiste stappen op volgorde", () => {
  const steps = templateSteps("idee-uitwerken");
  assert.deepEqual(steps.map(s => s.name), ["Plan", "Goedkeuring eigenaar", "Bouwen", "Pull request"]);
  assert.ok(steps.some(s => s.type === BLOCK_TYPES.HUMAN_GATE));
});

test("onbekend sjabloon geeft lege lijst", () => {
  assert.deepEqual(templateSteps("onbekend"), []);
  assert.equal(templateToWorkflow("onbekend"), null);
  assert.deepEqual(templateBlockNames("onbekend"), []);
});

test("templateToWorkflow maakt een geldige workflow", () => {
  const w = templateToWorkflow("zelfverbetering");
  assert.ok(w);
  assert.equal(w.blocks.length, 5);
  assert.equal(w.connections.length, 4);
  const v = validateWorkflow(w);
  assert.equal(v.valid, true, JSON.stringify(v.errors));
});

test("een lege workflow is ongeldig", () => {
  const v = validateWorkflow({ blocks: [] });
  assert.equal(v.valid, false);
  assert.ok(v.errors.some(e => /geen stappen/i.test(e)));
});

test("een lege stapnaam is een fout", () => {
  const w = createWorkflow({ blocks: [createBlock({ name: "" }), createBlock({ name: "Einde", type: BLOCK_TYPES.END_PR })] });
  const v = validateWorkflow(w);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some(e => /geen naam/i.test(e)));
});

test("dubbele stapnamen zijn een fout", () => {
  const w = createWorkflow({ blocks: [
    createBlock({ name: "Plan", type: BLOCK_TYPES.AI_ROLE }),
    createBlock({ name: "Plan", type: BLOCK_TYPES.END_PR }),
  ] });
  const v = validateWorkflow(w);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some(e => /Dubbele/i.test(e)));
});

test("geen eindstap (PR) is een fout", () => {
  const w = createWorkflow({ blocks: [
    createBlock({ name: "Plan", type: BLOCK_TYPES.AI_ROLE }),
  ] });
  const v = validateWorkflow(w);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some(e => /eindstap/i.test(e)));
});

test("een kring wordt gedetecteerd", () => {
  const b1 = createBlock({ name: "A", type: BLOCK_TYPES.AI_ROLE });
  const b2 = createBlock({ name: "B", type: BLOCK_TYPES.END_PR });
  const w = createWorkflow({
    blocks: [b1, b2],
    connections: [{ from: b1.id, to: b2.id }, { from: b2.id, to: b1.id }],
  });
  const v = validateWorkflow(w);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some(e => /kring/i.test(e)));
});

test("onbekend bloktype is een fout", () => {
  const b = createBlock({ name: "X", type: "onbekend" });
  // createBlock valt terug op ai-rol, dus type wordt ai-rol. Maak handmatig:
  const w = createWorkflow({ blocks: [{ id: "x1", type: "onbekend", name: "X" }, createBlock({ name: "Einde", type: BLOCK_TYPES.END_PR })] });
  const v = validateWorkflow(w);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some(e => /Onbekend bloktype/i.test(e)));
});

test("verbinding naar onbekende stap is een fout", () => {
  const b = createBlock({ name: "Einde", type: BLOCK_TYPES.END_PR });
  const w = createWorkflow({ blocks: [b], connections: [{ from: b.id, to: "bestaat-niet" }] });
  const v = validateWorkflow(w);
  assert.equal(v.valid, false);
  assert.ok(v.errors.some(e => /onbekende stap/i.test(e)));
});

test("blockProgress klopt met de taakstatus", () => {
  assert.equal(blockProgress("klaar"), "done");
  assert.equal(blockProgress("bezig"), "running");
  assert.equal(blockProgress("plannen"), "running");
  assert.equal(blockProgress("nieuw"), "waiting");
  assert.equal(blockProgress("wacht"), "waiting");
  assert.equal(blockProgress("fout"), "failed");
  assert.equal(blockProgress("gestopt"), "stopped");
});

test("blockProgressLabel geeft leesbare labels", () => {
  assert.equal(blockProgressLabel("done"), "Klaar");
  assert.equal(blockProgressLabel("running"), "Bezig");
  assert.equal(blockProgressLabel("waiting"), "Wacht");
  assert.equal(blockProgressLabel("failed"), "Mislukt");
});

test("workflowToTasks zet een workflow om in taken", () => {
  const w = templateToWorkflow("idee-uitwerken");
  const data = { selfTasks: [] };
  const created = [];
  const addTask = (d, text, opts) => {
    const t = { id: "t" + created.length, text, track: opts.track, state: "nieuw" };
    created.push(t);
    d.selfTasks.push(t);
    return t;
  };
  const result = workflowToTasks(w, data, addTask);
  assert.equal(result.length, 4);
  assert.equal(created.length, 4);
  assert.equal(created[0].text, "Plan (Voorzitter)");
  assert.equal(created[0].track, w.id);
});

test("validateWorkflow met null geeft ongeldig", () => {
  const v = validateWorkflow(null);
  assert.equal(v.valid, false);
});

test("createBlock valt terug op ai-rol bij onbekend type", () => {
  const b = createBlock({ type: "onbekend", name: "X" });
  assert.equal(b.type, BLOCK_TYPES.AI_ROLE);
  assert.equal(b.name, "X");
});

test("workflowProgressSummary telt per status", () => {
  const w = templateToWorkflow("zelfverbetering");
  const s = workflowProgressSummary(w, ["klaar", "bezig", "nieuw", "klaar", "wacht"]);
  assert.equal(s.done, 2);
  assert.equal(s.running, 1);
  assert.equal(s.total, 5);
});
