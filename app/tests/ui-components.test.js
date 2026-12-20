import test from "node:test";
import assert from "node:assert/strict";
import { button, card, pill, field, emptyState, section, esc } from "../src/ui/components.js";

test("button kent de varianten en escapet het label", () => {
  assert.equal(button({ label: "Bewaren", variant: "primary", attrs: 'id="x"' }), '<button type="button" class="btn primary" id="x">Bewaren</button>');
  assert.match(button({ label: "Weg", variant: "reject" }), /class="btn reject"/);
  assert.match(button({ label: "Onbekend", variant: "bestaat-niet" }), /class="btn"/, "onbekende variant valt terug");
  assert.match(button({ label: "<b>X</b>", icon: "＋" }), /&lt;b&gt;X&lt;\/b&gt;/);
  assert.doesNotMatch(button({ label: "<b>X</b>" }), /<b>X<\/b>/);
});

test("pill accepteert alleen bekende tones", () => {
  assert.equal(pill("klaar", "ok"), '<span class="pill ok">klaar</span>');
  assert.equal(pill("raar", "paars"), '<span class="pill ">raar</span>');
  assert.equal(pill("<x>"), '<span class="pill ">&lt;x&gt;</span>');
});

test("field escapet label, waarde en placeholder", () => {
  const html = field({ label: "Naam", id: "n", value: '"<x>"', placeholder: "typ <iets>" });
  assert.match(html, /<label for="n">Naam<\/label>/);
  assert.match(html, /value="&quot;&lt;x&gt;&quot;"/);
  assert.match(html, /placeholder="typ &lt;iets&gt;"/);
  const area = field({ label: "Tekst", id: "t", type: "textarea", value: "<b>" });
  assert.match(area, /<textarea id="t"[^>]*>&lt;b&gt;<\/textarea>/);
});

test("card toont titel, tekst, body en acties; de body-slots blijven HTML", () => {
  const html = card({ title: "Titel", text: "<geen html>", body: "<b>body</b>", actions: button({ label: "Ga" }) });
  assert.match(html, /<h3>Titel<\/h3>/);
  assert.match(html, /&lt;geen html&gt;/, "tekst wordt geescapet");
  assert.match(html, /<b>body<\/b>/, "body is een veilige HTML-slot");
  assert.match(html, /class="row"/);
});

test("emptyState en section zijn compact en veilig", () => {
  assert.match(emptyState({ title: "Niets", text: "Nog geen items" }), /<b>Niets<\/b>/);
  assert.match(emptyState({ title: "Niets", action: '<button id="a">A</button>' }), /id="a"/);
  assert.match(section("Voorstellen", 3), /Voorstellen \(3\)/);
  assert.match(section("Zonder"), /Zonder/);
  assert.equal(esc("a&b<c>"), "a&amp;b&lt;c&gt;");
});
