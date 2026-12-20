import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { THEMES, DEFAULT_THEME, normalizeTheme, applyTheme, readStoredTheme } from "../src/themes.js";

test("thema-ids zijn uniek en het standaardthema bestaat", () => {
  const ids = THEMES.map(t => t.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes(DEFAULT_THEME));
  assert.equal(THEMES[0].id, DEFAULT_THEME, "de standaard staat eerst in de kiezer");
});

test("elke theme heeft een label en vijf geldige swatch-kleuren", () => {
  for (const t of THEMES) {
    assert.ok(t.label, t.id);
    assert.equal(t.swatch.length, 5, t.id);
    for (const c of t.swatch) assert.match(c, /^#[0-9a-f]{6}$/i, `${t.id}: ${c}`);
  }
});

test("onbekende of ontbrekende thema's vallen terug op de standaard", () => {
  for (const bad of [undefined, null, "", "bestaat-niet", 5, {}]) assert.equal(normalizeTheme(bad), DEFAULT_THEME);
  assert.equal(normalizeTheme("  dracula  "), "dracula");
});

test("applyTheme zet data-theme op het root-element", () => {
  const root = { dataset: {} };
  assert.equal(applyTheme("tokyo-night", root), "tokyo-night");
  assert.equal(root.dataset.theme, "tokyo-night");
  const bad = { dataset: { theme: "dracula" } };
  assert.equal(applyTheme("onzin", bad), DEFAULT_THEME);
  assert.equal(bad.dataset.theme, DEFAULT_THEME);
  assert.equal(applyTheme("nord", null), "nord", "zonder DOM wordt alleen de id teruggegeven");
});

test("readStoredTheme leest het opgeslagen thema uit council-v1", () => {
  const store = (obj) => ({ getItem: (k) => (k === "council-v1" ? (obj ? JSON.stringify(obj) : null) : null) });
  assert.equal(readStoredTheme(store(null)), DEFAULT_THEME, "niets opgeslagen -> standaard");
  assert.equal(readStoredTheme(store({ preferences: { theme: "dracula" } })), "dracula");
  assert.equal(readStoredTheme(store({ preferences: { theme: "bestaat-niet" } })), DEFAULT_THEME, "onbekend -> standaard");
  assert.equal(readStoredTheme(store({ preferences: {} })), DEFAULT_THEME, "geen thema -> standaard");
  assert.equal(readStoredTheme({ getItem: () => "{ kapot json" }), DEFAULT_THEME, "gedebyte json -> standaard");
  assert.equal(readStoredTheme(null), DEFAULT_THEME, "zonder storage -> standaard");
});

test("elk thema in de lijst heeft een kleurenblok in style.css", () => {
  const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
  for (const t of THEMES.filter(t => t.id !== DEFAULT_THEME)) {
    assert.ok(css.includes(`:root[data-theme="${t.id}"]{`), `style.css mist het thema ${t.id}`);
  }
});
