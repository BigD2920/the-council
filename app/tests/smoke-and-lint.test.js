import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createMockTauriDispatcher } from "../scripts/smoke-browser.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(HERE, "..");
const ESLINT_BIN = path.join(APP_DIR, "node_modules", "eslint", "bin", "eslint.js");

test("ESLint no-undef weigert code met een verwijderde import", () => {
  const res = spawnSync(
    process.execPath,
    [ESLINT_BIN, "--stdin", "--stdin-filename", "src/test-ontbrekende-import.js"],
    {
      cwd: APP_DIR,
      input: "export function demo() { return verwijderdeImport(); }\n",
      encoding: "utf8",
    },
  );
  assert.notEqual(res.status, 0, "ESLint moet falen bij een ontbrekende import");
  assert.match(`${res.stdout}\n${res.stderr}`, /no-undef/);
  assert.match(`${res.stdout}\n${res.stderr}`, /verwijderdeImport/);
});

test("ESLint no-undef slaagt op alle bestanden in app/src", () => {
  const res = spawnSync(process.execPath, [ESLINT_BIN, "src"], {
    cwd: APP_DIR,
    encoding: "utf8",
  });
  assert.equal(res.status, 0, `ESLint fout op src/:\n${res.stdout}\n${res.stderr}`);
});

test("createMockTauriDispatcher ondersteunt load/save, Ollama en app-versie", async () => {
  const mock = createMockTauriDispatcher();
  assert.equal(await mock.invoke("load_app_state"), null);

  const rev = await mock.invoke("save_app_state", { stateJson: '{"ok":true}' });
  assert.equal(rev, 1);
  assert.deepEqual(await mock.invoke("load_app_state"), { revision: 1, state_json: '{"ok":true}' });

  const models = await mock.invoke("ollama_list_models");
  assert.equal(models[0]?.name, "rooktest-model");
  assert.equal(
    await mock.invoke("ollama_chat", { model: "rooktest-model" }),
    "Rooktest-antwoord van rooktest-model.",
  );
  assert.equal(await mock.invoke("plugin:app|version"), "0.2.140");
  assert.equal(await mock.invoke("onbekend_commando"), null);
});
