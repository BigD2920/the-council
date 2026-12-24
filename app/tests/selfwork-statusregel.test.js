import test from "node:test";
import assert from "node:assert/strict";
import { summarizeQueue } from "../src/selfwork-queue-health.js";
import { tasksPanel, ensureTasks } from "../src/selfwork-ui.js";

const T = (id, state, extra = {}) => ({ id, text: "taak " + id, state, track: "", ...extra });
const esc = s => String(s ?? "");

test("leeg: één rustige zin, geen cijfers", () => {
  const s = summarizeQueue([]);
  assert.equal(s.headline, "Nog geen taken.");
  assert.deepEqual(s.parts, []);
});

test("alles in de rij: alleen 'in de rij', geen nullen", () => {
  const s = summarizeQueue([T(1, "nieuw"), T(2, "goedgekeurd"), T(3, "nieuw")]);
  assert.equal(s.headline, "3 in de rij");
  assert.ok(!/\b0\b/.test(s.headline));
});

test("1 bezig met naam, rest in de rij", () => {
  const s = summarizeQueue([T(1, "bezig"), T(2, "nieuw"), T(3, "nieuw")], { busyNames: "Claude" });
  assert.equal(s.headline, "1 bezig (Claude) · 2 in de rij");
  assert.equal(s.tone, "busy");
});

test("vastgelopen wordt genoemd en kleurt de toon", () => {
  const s = summarizeQueue([T(1, "vastgelopen"), T(2, "nieuw")]);
  assert.equal(s.headline, "1 in de rij · 1 vastgelopen");
  assert.equal(s.tone, "stuck");
});

test("wacht op eigenaar: telt en wijst naar de taak", () => {
  const s = summarizeQueue([T(1, "klaar"), T("p", "wacht", { plan: "x" }), T(3, "fout")]);
  assert.equal(s.waiting, 2);
  assert.equal(s.waitingTaskId, "p");
  assert.match(s.headline, /2 wacht op jou/);
});

test("blocker en pauze gaan voor; samengevoegd telt nergens mee", () => {
  const b = summarizeQueue([T(1, "nieuw")], { blocker: { message: "Geen AI met quota." } });
  assert.equal(b.headline, "Niets bezig: Geen AI met quota.");
  const p = summarizeQueue([T(1, "nieuw"), T(2, "samengevoegd")], { paused: true });
  assert.equal(p.headline, "Gepauzeerd · 1 in de rij");
  assert.equal(summarizeQueue([T(1, "samengevoegd")]).headline, "Nog geen taken.");
  assert.equal(summarizeQueue([T(1, "klaar")]).headline, "Niets te doen · 1 klaar");
});

test("paneel toont één statusregel en geen 'Bord:'/'Niemand is nu bezig'-tegenspraak", () => {
  const data = { selfTasks: [T(1, "nieuw"), T(2, "nieuw")] };
  ensureTasks(data);
  const html = tasksPanel(data, { lastStatus: { git: true, claude: true } }, esc);
  assert.equal((html.match(/id="tk-status-line"/g) || []).length, 1);
  assert.ok(!/Bord:/.test(html));
  assert.ok(!/Niemand is nu bezig/.test(html));
  assert.ok(!/Geen enkele taak wacht/.test(html));
  assert.match(html, /2 in de rij/);
});
