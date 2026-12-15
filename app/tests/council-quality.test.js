import test from "node:test";
import assert from "node:assert/strict";
import { runCouncilRound, modelSizeB, isWeakModel, baseModel } from "../src/council-round.js";

const cloud = (provider, model) => ({ kind: "cloud", provider, model });

test("modelgrootte en zwakke modellen worden herkend", () => {
  assert.equal(modelSizeB("allam-2-7b"), 7);
  assert.equal(modelSizeB("liquid/lfm-3-1.7b:free"), 1.7);
  assert.equal(modelSizeB("qwen/qwen3.8-27b"), 27);
  assert.equal(modelSizeB("gemini-flash-latest"), null);
  assert.ok(isWeakModel(cloud("groq", "allam-2-7b")));
  assert.ok(!isWeakModel(cloud("gemini", "gemini-flash-latest")));
  assert.equal(baseModel("meta-llama/llama-3.3-70b-instruct:free"), baseModel("llama-3.3-70b-versatile"));
});

test("een klein model schrijft nooit het eindantwoord; er komt het sterkste antwoord", async () => {
  const small = cloud("groq", "allam-2-7b"), tiny = cloud("openrouter", "liquid/lfm-3-1.7b:free"), big = cloud("groq", "qwen/qwen3.8-27b");
  const chairs = [];
  const ask = async (m, msgs) => {
    if (/Je bent de voorzitter/.test(msgs[0].content)) { chairs.push(m.model); if (m === big) throw new Error("HTTP 503 storing"); }
    return "antwoord van " + m.model;
  };
  const res = await runCouncilRound({ question: "Waarom?", members: [small, tiny, big], ask });
  assert.ok(!chairs.includes(small.model) && !chairs.includes(tiny.model));
  assert.equal(res.chair, big);
});

test("bij een limiet valt hetzelfde model bij een andere aanbieder in", async () => {
  const a = cloud("openrouter", "meta-llama/llama-3.3-70b-instruct:free"), b = cloud("gemini", "gemini-flash-latest");
  const alt = cloud("groq", "llama-3.3-70b-versatile"), other = cloud("github", "gpt-4o");
  const ask = async m => { if (m === a) throw new Error("De gratis limiet van OpenRouter is bereikt (429)"); return "ok " + m.model; };
  const res = await runCouncilRound({ question: "Vraag", members: [a, b], alternates: [other, alt], ask });
  const okModels = res.answers.filter(x => x.ok).map(x => x.member.model);
  assert.ok(okModels.includes(alt.model));
  assert.ok(res.notes.some(n => /viel in voor/.test(n)));
});

test("een onsamenhangend eindantwoord wordt afgekeurd en door de volgende voorzitter herschreven", async () => {
  const a = cloud("gemini", "gemini-flash-latest"), b = cloud("groq", "qwen/qwen3.8-27b");
  let synth = 0;
  const ask = async (m, msgs) => {
    if (/JA of NEE/.test(msgs[0].content)) return /wartaal-xyz/.test(msgs[1].content) ? "NEE" : "JA";
    if (/Je bent de voorzitter/.test(msgs[0].content)) { synth++; return synth === 1 ? "wartaal-xyz blunthe doh volbelen" : "Een helder antwoord."; }
    return "lid " + m.model;
  };
  const res = await runCouncilRound({ question: "Vraag", members: [a, b], ask });
  assert.equal(res.final, "Een helder antwoord.");
  assert.ok(res.notes.some(n => /afgekeurd/.test(n)));
});
