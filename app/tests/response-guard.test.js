import test from "node:test";
import assert from "node:assert/strict";
import { isIncoherent, sanitizeAndValidateResponse, chairPriority } from "../src/response-guard.js";

test("isIncoherent: leeg antwoord wordt afgewezen", () => {
  const r = isIncoherent("");
  assert.equal(r.ok, false);
  assert.equal(r.code, "empty");

  const r2 = isIncoherent("   ");
  assert.equal(r2.ok, false);
  assert.equal(r2.code, "empty");
});

test("isIncoherent: te kort antwoord bij substantiële vraag wordt afgewezen", () => {
  const r = isIncoherent("ja", "Waarom is de hemel blauw? Leg het uit in detail.");
  assert.equal(r.ok, false);
  assert.equal(r.code, "too_short");
});

test("isIncoherent: herhaald woord (gibberish) wordt afgewezen", () => {
  const r = isIncoherent("ja ja ja ja ja");
  assert.equal(r.ok, false);
  assert.equal(r.code, "repeated_word");

  const r2 = isIncoherent("nee nee nee nee nee nee");
  assert.equal(r2.ok, false);
  assert.equal(r2.code, "repeated_word");
});

test("isIncoherent: herhaald karakter wordt afgewezen", () => {
  const r = isIncoherent("aaaaaaa");
  assert.equal(r.ok, false);
  assert.equal(r.code, "repeated_char");

  const r2 = isIncoherent("???????");
  assert.equal(r2.ok, false);
  assert.equal(r2.code, "repeated_char");
});

test("isIncoherent: te veel niet-tekstuele tekens wordt afgewezen", () => {
  const r = isIncoherent("!!!@@@###$$$%%^&&*");
  assert.equal(r.ok, false);
  assert.equal(r.code, "gibberish");
});

test("isIncoherent: coherent Nederlandse antwoorden worden geaccepteerd", () => {
  const r = isIncoherent("De hemel is blauw omdat zonlicht verstrooit wordt door de atmosfeer.", "Waarom is de hemel blauw?");
  assert.equal(r.ok, true);

  const r2 = isIncoherent("Het antwoord is 42.", "Wat is de antwoord op alles?");
  assert.equal(r2.ok, true);
});

test("isIncoherent: korte antwoorden bij korte vragen worden geaccepteerd", () => {
  const r = isIncoherent("Ja", "Is dit een test?");
  assert.equal(r.ok, true);
});

test("sanitizeAndValidateResponse: ongeldige antwoorden worden afgewezen met code", () => {
  const r = sanitizeAndValidateResponse("ja ja ja ja ja", { question: "Leg iets uit" });
  assert.equal(r.ok, false);
  assert.equal(r.code, "repeated_word");
  assert.ok(r.reason);
  assert.equal(r.text, "");
});

test("sanitizeAndValidateResponse: geldige antwoorden worden gereturned", () => {
  const r = sanitizeAndValidateResponse("  Dit is een goed antwoord.  ", { question: "Testvraag?" });
  assert.equal(r.ok, true);
  assert.equal(r.text, "Dit is een goed antwoord.");
  assert.equal(r.code, null);
  assert.equal(r.reason, null);
});

test("chairPriority: CLI-tools krijgen lagere prioriteit dan gratis top-modellen", () => {
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)" };
  const qwen = { kind: "cloud", provider: "groq", model: "qwen/qwen3-32b" };
  assert.ok(chairPriority(qwen) > chairPriority(claude));
});

test("chairPriority: onbekende member geeft score 0", () => {
  assert.equal(chairPriority(null), 0);
  assert.equal(chairPriority(undefined), 0);
});

test("chairPriority: bekende providers en modellen scoren hoger", () => {
  const groqQwen = { kind: "cloud", provider: "groq", model: "qwen/qwen3-32b" };
  const unknown = { kind: "cloud", provider: "obscure", model: "xyz-123" };
  assert.ok(chairPriority(groqQwen) > chairPriority(unknown));
});
