import test from "node:test";
import assert from "node:assert/strict";
import { sanitize, buildDiagnostics, formatDiagnostics } from "../src/diagnostics.js";

test("sanitize verbergt sleutels en geheimen", () => {
  const clean = sanitize({ apiKey: "abc", theme: "nord", nested: { token: "x", ok: 1 }, lijst: ["github_pat_12345678901234567890", "gewoon"] });
  assert.equal(clean.apiKey, "[verborgen]");
  assert.equal(clean.theme, "nord");
  assert.equal(clean.nested.token, "[verborgen]");
  assert.equal(clean.nested.ok, 1);
  assert.deepEqual(clean.lijst, ["[verborgen]", "gewoon"]);
});

test("sanitize kort lange teksten in en begrenst de diepte", () => {
  const lang = sanitize("x".repeat(1000));
  assert.equal(lang.length, 401);
  let diep = { a: 1 };
  for (let i = 0; i < 10; i++) diep = { next: diep };
  assert.match(JSON.stringify(sanitize(diep)), /te diep/);
});

test("buildDiagnostics bevat versie, omgeving, laatste fout en max 15 logregels", () => {
  const logs = Array.from({ length: 30 }, (_, i) => ({ at: "t" + i, role: "assistant", text: "regel " + i }));
  const d = buildDiagnostics({ version: "0.2.130", platform: "win32", userAgent: "UA", lastError: "Iets kapot", logs, preferences: { theme: "nord", githubToken: "geheim" }, at: "2026-12-21T12:00:00Z" });
  assert.equal(d.app, "The Council");
  assert.equal(d.versie, "0.2.130");
  assert.equal(d.laatsteFout, "Iets kapot");
  assert.equal(d.logboek.length, 15);
  assert.equal(d.logboek[14].text, "regel 29");
  assert.equal(d.voorkeuren.githubToken, "[verborgen]");
  assert.equal(d.voorkeuren.theme, "nord");
  assert.equal(d.op, "2026-12-21T12:00:00Z");
});

test("formatDiagnostics geeft geldige JSON", () => {
  const json = formatDiagnostics(buildDiagnostics({ version: "1" }));
  const parsed = JSON.parse(json);
  assert.equal(parsed.app, "The Council");
  assert.equal(parsed.laatsteFout, "");
});
