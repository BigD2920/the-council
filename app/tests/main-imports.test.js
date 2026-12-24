import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// main.js draait alleen in de app zelf, dus een vergeten import valt in geen enkele andere test op.
test("main.js importeert wat het van andere modules gebruikt", () => {
  const source = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  const imported = new Set([...source.matchAll(/^import\s*\{([^}]*)\}/gm)].flatMap(m => m[1].split(",").map(n => n.trim().split(/\s+as\s+/).pop())));
  for (const name of ["councilStatus", "linkProjectToRepo", "unlinkProjectFromRepo"]) {
    assert.ok(source.includes(name) && imported.has(name), `${name} wordt gebruikt maar niet geïmporteerd`);
  }
});
