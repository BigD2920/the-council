import test from "node:test";
import assert from "node:assert/strict";
import { LOCAL_MODELS, adviseModels, classifyModel, suggestDuo } from "../src/local-advice.js";

const statussen = (pc) => adviseModels(pc).map((model) => model.status);

test("weinig geheugen: niets past", () => {
  assert.deepEqual(statussen({ ramGB: 8, vramGB: 2, freeDiskGB: 100 }), ["past niet", "past niet", "past niet"]);
});

test("gemiddeld geheugen: per model een andere indeling", () => {
  assert.deepEqual(statussen({ ramGB: 12, vramGB: 6, freeDiskGB: 100 }), ["past goed", "kan traag zijn", "past niet"]);
});

test("veel geheugen: alles past goed", () => {
  assert.deepEqual(statussen({ ramGB: 64, vramGB: 24, freeDiskGB: 500 }), ["past goed", "past goed", "past goed"]);
});

test("onbekend geheugen geeft onbekend, geen gok", () => {
  assert.deepEqual(statussen({}), ["onbekend", "onbekend", "onbekend"]);
  for (const waarde of [null, NaN, -1, "16"]) {
    assert.equal(classifyModel(LOCAL_MODELS[0], { ramGB: waarde, vramGB: waarde }), "onbekend");
  }
});

test("onbekend videogeheugen met genoeg werkgeheugen kan traag zijn", () => {
  assert.equal(classifyModel(LOCAL_MODELS[0], { ramGB: 32 }), "kan traag zijn");
  assert.equal(classifyModel(LOCAL_MODELS[0], { ramGB: 6 }), "onbekend");
});

test("te weinig schijfruimte past niet, ook met veel geheugen", () => {
  assert.deepEqual(statussen({ ramGB: 64, vramGB: 24, freeDiskGB: 3 }), ["past niet", "past niet", "past niet"]);
});

test("elk model heeft een bron en een datum van controle", () => {
  assert.ok(Object.isFrozen(LOCAL_MODELS));
  for (const model of LOCAL_MODELS) {
    assert.match(model.bron, /^https:\/\/ollama\.com\/library\//);
    assert.match(model.gecontroleerd, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test("duo komt van verschillende makers, anders null", () => {
  assert.deepEqual(suggestDuo({ ramGB: 32, vramGB: 12, freeDiskGB: 100 }), { werker: "qwen3.5:9b", controleur: "gemma4:12b" });
  assert.equal(suggestDuo({ ramGB: 32, vramGB: 9, freeDiskGB: 100 }), null);
  assert.equal(suggestDuo({}), null);
});
