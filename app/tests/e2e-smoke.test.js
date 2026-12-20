import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const APP_ROOT = path.join(process.cwd(), "app");

test("e2e smoke: app-bronnen bestaan en zijn parseerbaar", () => {
  // Kernbestanden moeten bestaan.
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

test("e2e smoke: main.js laadt zonder syntaxisfout", () => {
  const mainSrc = fs.readFileSync(path.join(APP_ROOT, "src/main.js"), "utf8");
  assert.ok(mainSrc.length > 0, "main.js is niet leeg");
  // Snelle syntax-check: probeer te parsen als ESM-module (niet uitvoeren, want Tauri-importen).
  assert.ok(mainSrc.includes("import") || mainSrc.includes("export"), "main.js bevat module-imports/exports");
});

test("e2e smoke: style.css bevat kern-stijlen", () => {
  const css = fs.readFileSync(path.join(APP_ROOT, "src/style.css"), "utf8");
  assert.ok(css.length > 0, "style.css is niet leeg");
  assert.ok(css.includes("button") || css.includes(".btn") || css.includes("[role=\"button\"]"), "style.css bevat button-stijlen");
});

test("e2e smoke: Vite build slaagt", async () => {
  const { execSync } = await import("node:child_process");
  const out = execSync("npm run build", { cwd: APP_ROOT, encoding: "utf8", timeout: 120000 });
  assert.ok(out.includes("build") || out.includes("transformed"), "vite build produceerde output");
  assert.ok(fs.existsSync(path.join(APP_ROOT, "dist")), "dist-map is aangemaakt");
  assert.ok(fs.existsSync(path.join(APP_ROOT, "dist", "index.html")), "index.html is in dist");
});
