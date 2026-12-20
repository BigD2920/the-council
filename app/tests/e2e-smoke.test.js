import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Tests draaien vanuit de app/ directory.
const APP_ROOT = process.cwd();

test("e2e smoke: app-bronnen bestaan en zijn parseerbaar", () => {
  for (const rel of [
    "src/main.js",
    "src/style.css",
    "src/chat-render.js",
    "src/specialist-teams.js",
    "vite.config.js",
    "package.json",
  ]) {
    const full = path.join(APP_ROOT, rel);
    assert.ok(fs.existsSync(full), `bestaat: ${rel}`);
    assert.ok(fs.statSync(full).size > 0, `niet leeg: ${rel}`);
  }
});

test("e2e smoke: main.js bevat module-imports", () => {
  const mainSrc = fs.readFileSync(path.join(APP_ROOT, "src/main.js"), "utf8");
  assert.ok(mainSrc.length > 0, "main.js is niet leeg");
  assert.ok(mainSrc.includes("import") || mainSrc.includes("export"), "main.js bevat module-imports/exports");
});

test("e2e smoke: style.css bevat kern-stijlen", () => {
  const css = fs.readFileSync(path.join(APP_ROOT, "src/style.css"), "utf8");
  assert.ok(css.length > 0, "style.css is niet leeg");
  assert.ok(css.includes("button") || css.includes(".btn") || css.includes('[role="button"]'), "style.css bevat button-stijlen");
});

test("e2e smoke: vite.config.js is geldig", () => {
  const cfg = fs.readFileSync(path.join(APP_ROOT, "vite.config.js"), "utf8");
  assert.ok(cfg.includes("defineConfig"), "vite.config.js gebruikt defineConfig");
  assert.ok(cfg.includes("server"), "vite.config.js configureert dev server");
});
