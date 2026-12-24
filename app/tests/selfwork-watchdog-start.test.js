import test from "node:test";
import assert from "node:assert/strict";
import { startTaskWatchdog } from "../src/selfwork-ui.js";

// main.js roept startTaskWatchdog aan zonder `run`. De standaardwaarde moet dan bestaan:
// zonder import van processTasks gooide dit "processTasks is not defined" en stopte het opstarten.
test("de watchdog start met de standaard takenrij, zoals main.js hem aanroept", () => {
  const rt = {};
  const started = startTaskWatchdog({ getData: () => ({ selfTasks: [] }), rt, save() {}, addLog() {}, rerender() {} }, { setTimer: () => 7 });
  assert.equal(started, true);
  assert.equal(rt.watchdogTimer, 7);
});
