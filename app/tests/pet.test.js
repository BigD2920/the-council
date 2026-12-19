import test from "node:test";
import assert from "node:assert/strict";
import { petState, petView, createPetRuntime } from "../src/pet.js";
import { councilStatus } from "../src/council-chat.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function resetStatus() {
  councilStatus.running = false;
  councilStatus.text = "";
  councilStatus.members = [];
  councilStatus.timeline = [];
}

test("petState toont wachtende voorstellen en kiest de juiste stemming", () => {
  resetStatus();
  const s = petState({ proposals: [{ id: "a", title: "A", status: "Nieuw" }, { id: "b", title: "B", status: "Goedgekeurd" }] });
  assert.equal(s.proposals.length, 1);
  assert.equal(s.mood, "ask");
  assert.match(s.status, /1 voorstel/);
  assert.equal(s.running, false);
});

test("petState toont een lopende Council-ronde", () => {
  resetStatus();
  councilStatus.running = true;
  councilStatus.text = "Ronde 2 bezig";
  const s = petState({ proposals: [] });
  assert.equal(s.mood, "busy");
  assert.equal(s.status, "Ronde 2 bezig");
  resetStatus();
});

test("petState meldt een taak die op goedkeuring wacht", () => {
  resetStatus();
  const s = petState({ proposals: [], jobs: [{ id: "j1", status: "wacht", title: "Taak" }] });
  assert.equal(s.mood, "ask");
  assert.match(s.status, /wacht op jouw goedkeuring/);
});

test("petView escapet voorsteltitels en biedt toestaan/weigeren", () => {
  resetStatus();
  const html = petView({ data: { proposals: [{ id: "x<y", title: "<img src=x onerror=alert(1)>", status: "Nieuw" }] }, rt: createPetRuntime(), esc });
  assert.equal(html.includes("<img src=x"), false);
  assert.ok(html.includes("&lt;img"));
  assert.match(html, /data-pet-approve="x&lt;y"/);
  assert.match(html, /data-pet-reject="x&lt;y"/);
  assert.match(html, /Toestaan/);
  assert.match(html, /Weigeren/);
});

test("petView is rustig zonder wachtend werk", () => {
  resetStatus();
  const html = petView({ data: { proposals: [] }, rt: createPetRuntime(), esc });
  assert.match(html, /Niets wacht op je/);
  assert.match(html, /data-pet-action="dashboard"/);
  assert.match(html, /data-pet-action="hide"/);
});
