import test from "node:test";
import assert from "node:assert/strict";
import { cleanCliError } from "../src/selfwork-ui.js";

test("CLI-foutruis wordt weggefilterd en de echte fout blijft zichtbaar", () => {
  const raw = [
    "Gemini CLI stopte met fout: Warning: Basic terminal detected (TERM=dumb).",
    "Warning: 256-color support not detected.",
    "Ripgrep is not available. Falling back to GrepTool.",
    "(node:5796) [DEP0190] DeprecationWarning: Passing args to a child process with shell option true",
    "(Use `node --trace-deprecation ...` to show where the warning was created)",
    "\u001b[31mAPI Error: 400 model gemini-3-flash-preview is not available for this key\u001b[0m",
  ].join("\n");
  const out = cleanCliError(raw);
  assert.match(out, /API Error: 400/);
  assert.doesNotMatch(out, /Warning/);
  assert.doesNotMatch(out, /Ripgrep/);
  assert.doesNotMatch(out, /DEP0190/);
  assert.equal(out.includes("\u001b"), false, "geen ANSI-codes meer");
});

test("een lange fout bewaart het einde, waar de oorzaak staat", () => {
  const out = cleanCliError("x".repeat(900) + "\nECHTE OORZAAK: quota bereikt", 100);
  assert.equal(out.length, 100);
  assert.match(out, /ECHTE OORZAAK/);
  assert.equal(out.startsWith("…"), true);
});

test("alleen ruis valt terug op de ruwe tekst in plaats van een lege melding", () => {
  const out = cleanCliError("Warning: iets\n(node:1) DeprecationWarning: x");
  assert.match(out, /Warning: iets/);
});

test("lege of ontbrekende fouten geven een lege string", () => {
  assert.equal(cleanCliError(""), "");
  assert.equal(cleanCliError(undefined), "");
});
