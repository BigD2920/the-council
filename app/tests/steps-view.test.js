import test from "node:test";
import assert from "node:assert/strict";
import { councilDetails } from "../src/council-chat.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const message = { council: { answers: [{ ok: true, label: "Groq · llama", text: "Antwoord" }], chair: "Groq" } };

test("councilDetails klapt standaard dicht", () => {
  const html = councilDetails(message, esc);
  assert.match(html, /^<details class="council-details">/);
});

test("councilDetails staat open als 'Stappen altijd tonen' aan is", () => {
  const html = councilDetails(message, esc, true);
  assert.match(html, /^<details class="council-details" open>/);
});

test("councilDetails toont niets zonder council-gegevens", () => {
  assert.equal(councilDetails({}, esc), "");
  assert.equal(councilDetails({ council: { answers: "x" } }, esc), "");
});
