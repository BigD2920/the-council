import test from "node:test";
import assert from "node:assert/strict";
import { jargonHtml } from "../src/jargon.js";

test("jargonHtml voegt tooltips toe aan bank, rotatie, veto en selfwork", () => {
  const out = jargonHtml("De bank gebruikt rotatie; veto blokkeert en selfwork draait.");
  assert.ok(out.includes('<span class="jargon" data-tip='), out);
  assert.ok(out.includes('>bank</span>'), out);
  assert.ok(out.includes('>rotatie</span>'), out);
  assert.ok(out.includes('>veto</span>'), out);
  assert.ok(out.includes('>selfwork</span>'), out);
  // Elke term krijgt de juiste tip.
  assert.match(out, /data-tip="[^"]*Reservebank[^"]*"/);
  assert.match(out, /data-tip="[^"]*rotatie[^"]*"/i);
  assert.match(out, /data-tip="[^"]*Veto[^"]*"/i);
  assert.match(out, /data-tip="[^"]*Zelfwerk[^"]*"/i);
});

test("jargonHtml laat andere woorden ongewijzigd en is veilig bij lege invoer", () => {
  assert.equal(jargonHtml("geen jargon hier"), "geen jargon hier");
  assert.equal(jargonHtml(""), "");
  assert.equal(jargonHtml(null), null);
  // HTML in de invoer wordt geëscaped, niet geïnjecteerd.
  assert.ok(!jargonHtml("<script>x</script> bank").includes("<script"));
});
