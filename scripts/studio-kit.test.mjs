import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const kit = require("../studio-kit/studio-kit.js");

test("versie in code = studio-kit/VERSION", () => {
  assert.equal(kit.version, readFileSync(new URL("../studio-kit/VERSION", import.meta.url), "utf8").trim());
});

test("thema-pakket gelijk aan The Council (app/src/themes.js)", async () => {
  const council = await import("../app/src/themes.js");
  assert.deepEqual(kit.THEMES.map(t => [t.id, t.swatch]), council.THEMES.map(t => [t.id, t.swatch]));
  assert.deepEqual(kit.STYLES.map(t => t.id), council.STYLES.map(t => t.id));
});

test("normalize valt veilig terug", () => {
  assert.deepEqual(kit.normalize({ theme: "bestaat-niet", style: 5, size: 999 }), kit.DEFAULTS);
  assert.equal(kit.normalize({ theme: "nord", size: 120 }).size, 120);
  assert.equal(kit.normalize({ lastDark: "licht" }).lastDark, "orchestrate");
});

test("demo voldoet aan de standaard", { timeout: 60000 }, async (t) => {
  try { require.resolve("playwright"); } catch { t.skip("playwright niet beschikbaar"); return; }
  const { checkPage: check } = await import("./studio-kit-check.mjs");
  const res = await check(new URL("../studio-kit/demo.html", import.meta.url).href);
  assert.deepEqual(res.filter(r => !r.pass), []);
});
