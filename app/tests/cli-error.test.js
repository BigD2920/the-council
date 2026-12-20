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

test("overgebleven ANSI-resten zoals [31m en [0m verdwijnen uit oude opgeslagen fouten", () => {
  const out = cleanCliError("Gemini CLI stopt met fout: iets ging mis[31m[0m");
  assert.equal(out.includes("[31m"), false);
  assert.equal(out.includes("[0m"), false);
  assert.match(out, /iets ging mis/);
});

test("de oude Gemini-trustfout wordt in gewone taal uitgelegd", () => {
  const raw = "Gemini CLI stopt met fout: Approval mode overridden to \"default\" because the current folder is not trusted. Gemini CLI is not running in a trusted directory. To proceed, either use --skip-trust, set the 'GEMINI_CLI_TRUST_WORKSPACE=true' environment variable.";
  const out = cleanCliError(raw);
  assert.match(out, /vertrouwde de werkmap niet/);
  assert.match(out, /Werk The Council bij en klik op Opnieuw/);
  assert.doesNotMatch(out, /Approval mode|trusted directory|GEMINI_CLI_TRUST_WORKSPACE/);
});
