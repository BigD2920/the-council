import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isImeComposing, isSubmitEnter, ariaCurrent } from "../src/a11y.js";

const src = name => readFileSync(new URL(`../src/${name}`, import.meta.url), "utf8");
const tel = (tekst, patroon) => (tekst.match(patroon) || []).length;

test("IME-samenstelling wordt herkend via isComposing én via keyCode/which 229", () => {
  assert.equal(isImeComposing(null), false);
  assert.equal(isImeComposing({ key: "Enter" }), false);
  assert.equal(isImeComposing({ key: "Enter", isComposing: true }), true);
  assert.equal(isImeComposing({ key: "a", isComposing: true }), true);
  assert.equal(isImeComposing({ key: "Enter", keyCode: 229 }), true);
  assert.equal(isImeComposing({ key: "Enter", which: 229 }), true, "oudere WebKit meldt which 229");
});

test("Enter verstuurt alleen zonder Shift en nooit tijdens IME-samenstelling", () => {
  assert.equal(isSubmitEnter({ key: "Enter" }), true);
  assert.equal(isSubmitEnter({ key: "a" }), false, "alleen Enter");
  assert.equal(isSubmitEnter(null), false);
  assert.equal(isSubmitEnter({ key: "Enter", shiftKey: true }), false, "Shift+Enter maakt een nieuwe regel");
  assert.equal(isSubmitEnter({ key: "Enter", isComposing: true }), false, "IME-Enter verstuurt niet");
  assert.equal(isSubmitEnter({ key: "Enter", keyCode: 229 }), false, "Safari/oudere IME meldt keyCode 229");
  assert.equal(isSubmitEnter({ key: "Enter", shiftKey: true, isComposing: true }), false);
});

test("eenregelige velden zoals de commandopalet accepteren Shift+Enter wel, IME-Enter nooit", () => {
  assert.equal(isSubmitEnter({ key: "Enter", shiftKey: true }, { allowShift: true }), true);
  assert.equal(isSubmitEnter({ key: "Enter" }, { allowShift: true }), true);
  assert.equal(isSubmitEnter({ key: "Enter", isComposing: true }, { allowShift: true }), false);
  assert.equal(isSubmitEnter({ key: "Enter", keyCode: 229 }, { allowShift: true }), false);
  assert.equal(isSubmitEnter({ key: "Escape" }, { allowShift: true }), false);
});

test("ariaCurrent markeert alleen het actieve navigatie-item", () => {
  assert.equal(ariaCurrent(true), ' aria-current="page"');
  for (const leeg of [false, null, undefined, "", 0]) assert.equal(ariaCurrent(leeg), "");
});

test("de zijbalk markeert het actieve menu-item met aria-current", () => {
  const main = src("main.js");
  assert.ok(tel(main, /ariaCurrent\(/g) >= 5, "werkruimte, Raadsleden, twee subgroepen en Instellingen");
  assert.equal(tel(main, /class="\$\{page===x\?"sel":""\}"\$\{ariaCurrent\(page===x\)\}/g), 3, "werkruimte en beide subgroepknoppen");
  assert.match(main, /data-page="Raadsleden"[^>]*\$\{ariaCurrent\(\[/);
  assert.match(main, /data-page="Instellingen"[^>]*\$\{ariaCurrent\(\[/);
  // Inhoudsknoppen die alleen naar een pagina springen (bijv. "Bekijk leden →") zijn geen menu-items.
  const inhoud = tel(main, /<button data-page=/g) - 5;
  assert.equal(inhoud, 3, "drie inhoudsknoppen houden gewone knoppen zonder aria-current");
});

test("chat- en voortgangsgebieden zijn live regio's voor schermlezers", () => {
  const main = src("main.js");
  assert.match(main, /class="chat-history" id="chat-history" role="log" aria-live="polite" aria-label="Gesprek met The Council"/);
  assert.match(main, /class="pill work-busy" role="status" aria-live="polite"/);
  assert.match(main, /<details class="thinking" open aria-live="polite">/);
  const comp = src("companion.js");
  assert.match(comp, /class="comp-history" id="chat-history" role="log" aria-live="polite" aria-label="Gesprek"/);
});

test("elke Enter-afhandeling gebruikt de IME-veilige helper", () => {
  for (const file of ["main.js", "companion.js", "screen.js", "voice.js", "library.js"]) {
    const tekst = src(file);
    assert.match(tekst, /import \{[^}]*isSubmitEnter[^}]*\} from "\.\/a11y\.js"/, `${file} importeert de helper`);
    assert.match(tekst, /isSubmitEnter\(/, `${file} gebruikt de helper`);
    assert.doesNotMatch(tekst, /\.isComposing/, `${file} heeft geen losse isComposing-check meer`);
    assert.doesNotMatch(tekst, /key\s*===\s*"Enter"/, `${file} heeft geen losse Enter-vergelijking meer`);
  }
  assert.match(src("main.js"), /isSubmitEnter\(event, \{ allowShift: true \}\)/, "commandopalet accepteert Shift+Enter");
  assert.match(src("main.js"), /if\(isSubmitEnter\(e\)\)\{e\.preventDefault\(\);chatForm\?\.requestSubmit\(\);\}/, "chat verstuurt met de helper");
  assert.match(src("library.js"), /isSubmitEnter\(e, \{ allowShift: true \}\)/, "bibliotheekzoekveld accepteert Shift+Enter");
});

test("reduced-motion dekt alle animaties en toetsenbordfocus blijft zichtbaar", () => {
  const css = src("style.css");
  assert.match(css, /\*,?\*::before,\*::after\{animation-duration:\.001ms!important/, "globale reduced-motion-regel");
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{[\s\S]*animation:none!important/);
  const blok = css.slice(css.lastIndexOf("@media (prefers-reduced-motion:reduce){"));
  assert.ok(blok.includes("animation:none!important"), "toegankelijkheidsblok onderaan style.css");
  for (const selectors of [".st-busy .act-dot", ".st-critic .act-dot", ".st-chair .act-dot", ".tk-busy i", ".pet-dot.busy", ".spec-lane.spec-bezig .act-dot", ".upd-progress-bar i"]) {
    assert.ok(blok.includes(selectors), `reduced-motion stopt ${selectors}`);
  }
  assert.match(css, /:where\(button,a,input,textarea,select,summary,\[tabindex\]\):focus-visible\{outline:2px solid var\(--accent\);outline-offset:2px\}/);
  assert.doesNotMatch(css, /\.skin-option:hover,\.skin-option:focus-visible\{[^}]*outline:none\}/, "skin-kiezer verbergt focus niet meer");
  // Elke keyframe-animatie in de stylesheets is door de globale reduced-motion-regel gedekt.
  const animaties = [...css.matchAll(/animation:\s*([\w-]+)/g)].map(m => m[1]).filter(n => n !== "none");
  const keyframes = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]));
  for (const naam of animaties) assert.ok(keyframes.has(naam), `animatie ${naam} heeft een @keyframes`);
});
