import test from "node:test";
import assert from "node:assert/strict";
import {
  createScreenRuntime,
  hasUsableScreenFrame,
  validateUploadedImage,
  pickFallbackVisionModels,
  clearVolatileFrame,
  screenView,
} from "../src/screen.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("Council Vision mobiele/desktop screenshot-upload: validatie, RAM-clearing en UI-knoppen", () => {
  assert.equal(validateUploadedImage(null).ok, false);
  assert.equal(validateUploadedImage({ type: "application/pdf", size: 1024 }).ok, false);
  assert.equal(validateUploadedImage({ type: "image/png", size: 12 * 1024 * 1024 }).ok, false);
  assert.equal(validateUploadedImage({ type: "image/png", size: 256_000 }).ok, true);
  assert.equal(validateUploadedImage({ type: "image/webp", size: 512_000 }).ok, true);

  const rt = createScreenRuntime();
  assert.equal(hasUsableScreenFrame(rt), false);
  rt.lastFrameDataUrl = "data:image/png;base64,iVBORw0KGgo=";
  rt.uploadedName = "foutmelding-gsm.png";
  rt.lastFrameAt = "12:00:00";
  assert.equal(hasUsableScreenFrame(rt), true, "geüploade screenshot mag ook zonder live getDisplayMedia geanalyseerd worden");

  const connRt = {
    providers: [{ id: "gemini", has_key: true }, { id: "openrouter", has_key: true }],
    models: {
      gemini: ["gemini-2.5-flash"],
      openrouter: ["qwen/qwen2.5-vl-72b:free"],
    },
  };
  const html = screenView({ data: {}, rt, connectionRuntime: connRt, esc });
  assert.match(html, /screen-upload-btn/);
  assert.match(html, /screen-clear-frame/);
  assert.match(html, /foutmelding-gsm\.png/);
  assert.match(html, /alleen tijdelijk in RAM/);

  clearVolatileFrame(rt);
  assert.equal(rt.lastFrameDataUrl, "");
  assert.equal(rt.uploadedName, "");
  assert.equal(hasUsableScreenFrame(rt), false);
});

test("screenView verwijdert een uitgevallen model uit selectedModels zodat het niet meegestuurd wordt", () => {
  const connRt = {
    providers: [{ id: "gemini", has_key: true }, { id: "openrouter", has_key: true }],
    models: { gemini: ["gemini-2.5-flash"], openrouter: ["qwen/qwen2.5-vl-72b:free"] },
  };
  const rt = createScreenRuntime();
  rt.selectedModels = ["gemini|gemini-2.5-flash", "groq|llama-3.2-90b-vision-preview"];
  screenView({ data: {}, rt, connectionRuntime: connRt, esc });
  assert.deepEqual(rt.selectedModels, ["gemini|gemini-2.5-flash"], "uitgevallen model moet uit de selectie verdwijnen");

  rt.selectedModels = ["groq|llama-3.2-90b-vision-preview"];
  const html = screenView({ data: {}, rt, connectionRuntime: connRt, esc });
  assert.ok(!rt.selectedModels.includes("groq|llama-3.2-90b-vision-preview"));
  assert.equal(rt.selectedModels.length, 2, "valt terug op de beschikbare vision-modellen");
  assert.match(html, /data-screen-model="gemini\|gemini-2\.5-flash" checked/);
});

test("pickFallbackVisionModels vervangt uitgevallen specialisten en kiest liefst andere vision-providers", () => {
  const models = [
    { provider: "gemini", model: "gemini-2.5-flash", visionLikely: true },
    { provider: "openrouter", model: "qwen/qwen2.5-vl-72b:free", visionLikely: true },
    { provider: "groq", model: "llama-3.2-90b-vision-preview", visionLikely: true },
    { provider: "mistral", model: "pixtral-12b-2409", visionLikely: true },
    { provider: "openrouter", model: "deepseek/deepseek-r1:free", visionLikely: false },
  ];
  const current = ["gemini|gemini-2.5-flash", "openrouter|qwen/qwen2.5-vl-72b:free", "groq|llama-3.2-90b-vision-preview"];
  const failed = ["openrouter|qwen/qwen2.5-vl-72b:free"];
  const next = pickFallbackVisionModels(models, current, failed, 3);
  assert.equal(next.length, 3);
  assert.ok(!next.includes("openrouter|qwen/qwen2.5-vl-72b:free"));
  assert.ok(next.includes("mistral|pixtral-12b-2409"), "moet vision-model van andere provider als vervanger kiezen");
});
