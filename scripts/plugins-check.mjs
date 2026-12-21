// Controleert alle plugins in plugins/<id>/plugin.json met dezelfde pure validator als de app.
// Gebruik: node scripts/plugins-check.mjs (vanuit de repo-root). Exit 1 bij een ongeldige plugin.
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parsePluginManifest } from "../app/src/plugin-registry.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pluginsDir = path.join(root, "plugins");

if (!existsSync(pluginsDir)) {
  console.log("Geen plugins-map; niets te controleren.");
  process.exit(0);
}

const errors = [];
const ids = new Map();
let count = 0;

for (const entry of readdirSync(pluginsDir).sort()) {
  const dir = path.join(pluginsDir, entry);
  if (!statSync(dir).isDirectory()) continue;
  const file = path.join(dir, "plugin.json");
  if (!existsSync(file)) {
    errors.push(`${entry}: plugin.json ontbreekt.`);
    continue;
  }
  count++;
  const result = parsePluginManifest(readFileSync(file, "utf8"));
  if (!result.ok) {
    for (const error of result.errors) errors.push(`${entry}: ${error}`);
    continue;
  }
  const { plugin } = result;
  if (plugin.id !== entry) {
    errors.push(`${entry}: mapnaam moet gelijk zijn aan plugin-id '${plugin.id}'.`);
  }
  if (ids.has(plugin.id)) {
    errors.push(`${entry}: dubbel plugin-id '${plugin.id}' (ook in ${ids.get(plugin.id)}).`);
  } else {
    ids.set(plugin.id, entry);
  }
  for (const warning of result.warnings) console.log(`Let op (${entry}): ${warning}`);
}

if (errors.length) {
  for (const error of errors) console.error(`FOUT: ${error}`);
  console.error(`${errors.length} fout(en) in ${count} plugin(s).`);
  process.exit(1);
}
console.log(`${count} plugin(s) geldig.`);
