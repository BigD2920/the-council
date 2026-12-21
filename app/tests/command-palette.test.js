import test from "node:test";
import assert from "node:assert/strict";
import { matchCommands, clampIndex } from "../src/command-palette.js";

const commands = [
  { id: "chat", label: "Chat", group: "Ga naar" },
  { id: "council", label: "Council-leden", group: "Ga naar" },
  { id: "connections", label: "AI-verbindingen", group: "Ga naar" },
  { id: "new-tab", label: "Nieuwe tab", group: "Actie" },
  { id: "pet", label: "Desktop pet aan of uit", group: "Actie" },
];

test("leeg zoeken toont de eerste commando's, begrensd", () => {
  assert.deepEqual(matchCommands(commands, "").map(c => c.id), ["chat", "council", "connections", "new-tab", "pet"]);
  assert.equal(matchCommands(commands, "", 2).length, 2);
});

test("exacte en beginnende namen komen eerst", () => {
  assert.equal(matchCommands(commands, "chat")[0].id, "chat");
  assert.equal(matchCommands(commands, "council")[0].id, "council");
  assert.equal(matchCommands(commands, "nieuw")[0].id, "new-tab");
});

test("gedeeltelijke tekst en meerdere woorden werken", () => {
  assert.deepEqual(matchCommands(commands, "verbind").map(c => c.id), ["connections"]);
  assert.deepEqual(matchCommands(commands, "pet uit").map(c => c.id), ["pet"]);
});

test("initialen matchen ook", () => {
  assert.deepEqual(matchCommands(commands, "cl").map(c => c.id), ["council"]);
});

test("onbekende tekst geeft een lege lijst en ongeldige invoer crasht niet", () => {
  assert.deepEqual(matchCommands(commands, "zzz"), []);
  assert.deepEqual(matchCommands(null, null), []);
  assert.deepEqual(matchCommands([null, {}, { label: "" }], ""), []);
});

test("clampIndex houdt de keuze binnen de lijst", () => {
  assert.equal(clampIndex(-3, 5), 0);
  assert.equal(clampIndex(9, 5), 4);
  assert.equal(clampIndex(2, 5), 2);
  assert.equal(clampIndex(2, 0), 0);
});
