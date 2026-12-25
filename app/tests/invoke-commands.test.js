// Bewaakt dat elke commandonaam die de frontend met invoke("...") aanroept, ook echt in Rust
// geregistreerd is (issue #366). Een typfout merk je anders pas als de app draait.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, relative } from "node:path";

const APP = fileURLToPath(new URL("..", import.meta.url));

/** Namen uit `tauri::generate_handler![...]`, zonder modulepad en commentaar. */
export function registeredCommands(rust) {
  const block = String(rust).match(/generate_handler!\s*\[([\s\S]*?)\]/);
  if (!block) return new Set();
  const names = block[1].replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "").split(",").map(n => n.trim().split("::").pop()).filter(Boolean);
  return new Set(names);
}

/** Letterlijke namen in `invoke("naam"` en `invoke?.("naam"`, met regelnummer. Pluginnamen (`plugin:...`) horen niet bij onze Rust-lijst. */
export function invokedCommands(source) {
  const found = [];
  const re = /\binvoke\s*(?:\?\.)?\(\s*(["'`])([^"'`$]+)\1/g;
  for (const m of String(source).matchAll(re)) {
    if (m[2].startsWith("plugin:")) continue;
    found.push({ name: m[2], line: source.slice(0, m.index).split("\n").length });
  }
  return found;
}

export function unknownCommands(source, registered) {
  return invokedCommands(source).filter(c => !registered.has(c.name));
}

const jsFiles = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? jsFiles(join(dir, e.name)) : e.name.endsWith(".js") ? [join(dir, e.name)] : []);

const registered = registeredCommands(readFileSync(join(APP, "src-tauri/src/lib.rs"), "utf8"));

test("elke invoke-naam in de frontend bestaat in generate_handler van Rust", () => {
  const calls = [];
  const wrong = [];
  for (const file of jsFiles(join(APP, "src"))) {
    const source = readFileSync(file, "utf8");
    calls.push(...invokedCommands(source));
    for (const c of unknownCommands(source, registered)) wrong.push(`${relative(APP, file)}:${c.line} → "${c.name}"`);
  }
  // Vindt de zoeker niets meer, dan bewaakt deze test niets: ook dat moet rood worden.
  assert.ok(registered.size >= 40, `maar ${registered.size} Rust-commando's gevonden`);
  assert.ok(calls.length >= 40, `maar ${calls.length} invoke-aanroepen gevonden`);
  assert.deepEqual(wrong, [], `Onbekende Rust-commando's:\n${wrong.join("\n")}`);
});

test("een expres fout gespelde commandonaam wordt gevonden", () => {
  const source = `await invoke("load_app_state");\nawait invoke?.("load_app_staat", {});\nawait invoke(\n  "ollama_chat", {});\nawait invoke("plugin:dialog|open");`;
  assert.deepEqual(unknownCommands(source, registered), [{ name: "load_app_staat", line: 2 }]);
});

test("modulepaden en commentaar in generate_handler tellen niet mee als naam", () => {
  const rust = "x.invoke_handler(tauri::generate_handler![een, // drie\n  mod_a::twee, /* vier */])";
  assert.deepEqual([...registeredCommands(rust)], ["een", "twee"]);
});
