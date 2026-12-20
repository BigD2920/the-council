import test from "node:test";
import assert from "node:assert/strict";
import { userError, userErrorWithLabel } from "../src/error-utils.js";

test("userError: verbindingsprobleem", () => {
  assert.match(userError("{} is niet bereikbaar. Controleer je internetverbinding."), /niet bereikbaar/);
  assert.match(userError("connection refused"), /niet bereikbaar/);
});

test("userError: ongeldige sleutel", () => {
  assert.match(userError("{} weigert de sleutel."), /API-sleutel/);
  assert.match(userError("401 Unauthorized"), /API-sleutel/);
  assert.match(userError("verlopen sleutel"), /API-sleutel/);
});

test("userError: model niet beschikbaar", () => {
  assert.match(userError("{} biedt dit model niet aan."), /ander model/);
  assert.match(userError("404"), /ander model/);
});

test("userError: gratis limiet bereikt", () => {
  assert.match(userError("De gratis limiet van {} is bereikt."), /limiet/);
  assert.match(userError("429 Too Many Requests"), /limiet/);
});

test("userError: storing bij aanbieder", () => {
  assert.match(userError("{} heeft een storing (HTTP 502)."), /storing/);
  assert.match(userError("internal server error"), /storing/);
});

test("userError: lokaal programma niet bereikbaar", () => {
  assert.match(userError("claude is niet geïnstalleerd"), /lokaal programma/);
  assert.match(userError("ollama connection failed"), /lokaal programma/);
});

test("userError: onbekende fout valt terug op algemene melding", () => {
  assert.match(userError("iets raars"), /fout opgetreden/);
  assert.match(userError(""), /fout opgetreden/);
});

test("userErrorWithLabel voegt label toe", () => {
  assert.match(userErrorWithLabel("Groq", "401"), /Groq:/);
  assert.match(userErrorWithLabel("Groq", "401"), /API-sleutel/);
});
