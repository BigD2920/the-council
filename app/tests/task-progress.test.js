import test from "node:test";
import assert from "node:assert/strict";
import {
  TASK_MILESTONES,
  TASK_SOUND_EVENTS,
  taskMilestones,
  createTaskProgress,
  advanceTaskPhase,
  setMeasuredProgress,
  formatElapsed,
  shouldPlayTaskSound,
} from "../src/task-progress.js";

test("mijlpalen volgen de vaste volgorde en markeren huidige fase", () => {
  const ms = taskMilestones("implementation");
  assert.equal(ms.length, TASK_MILESTONES.length);
  assert.equal(ms.find(m => m.id === "implementation").active, true);
  assert.equal(ms.find(m => m.id === "planning").done, true);
  assert.equal(ms.find(m => m.id === "review").done, false);
  // Onbekende fase valt veilig terug op de eerste mijlpaal.
  assert.equal(taskMilestones("bestaat-niet")[0].active, true);
});

test("percentage alleen wanneer gemeten, begrensd en nooit teruglopend", () => {
  const task = createTaskProgress({ taskName: "PR fix", assigned: ["Buffy"], currentPhase: "prep", startedAt: 1000 });
  assert.equal(task.percent, null);
  assert.equal(task.measured, false);
  assert.equal(task.milestones.find(m => m.id === "prep").active, true);

  setMeasuredProgress(task, "50");
  assert.equal(task.measured, false, "tekst is geen meting");
  setMeasuredProgress(task, NaN);
  assert.equal(task.percent, null);

  setMeasuredProgress(task, 40);
  assert.equal(task.measured, true);
  assert.equal(task.percent, 40);
  setMeasuredProgress(task, 120);
  assert.equal(task.percent, 100);
  setMeasuredProgress(task, 30);
  assert.equal(task.percent, 100, "voortgang mag niet teruglopen");
  setMeasuredProgress(task, -5);
  assert.equal(task.percent, 100);

  // measuredPercent bij aanmaken wordt nu echt gebruikt.
  const started = createTaskProgress({ measuredPercent: 25 });
  assert.equal(started.measured, true);
  assert.equal(started.percent, 25);
  assert.equal(createTaskProgress({ measuredPercent: "25" }).measured, false);

  // De taakstate is gewone data: serialiseerbaar en zonder methoden.
  assert.equal(typeof task._setMeasured, "undefined");
  const restored = JSON.parse(JSON.stringify(task));
  assert.deepEqual(restored, task);
  setMeasuredProgress(restored, 10);
  assert.equal(restored.percent, 100, "ook na herstel loopt voortgang niet terug");
});

test("advanceTaskPhase werkt alleen bij geldige fasen", () => {
  const task = createTaskProgress({ currentPhase: "queued" });
  advanceTaskPhase(task, "checks");
  assert.equal(task.currentPhase, "checks");
  assert.equal(task.milestones.find(m => m.id === "checks").active, true);
  advanceTaskPhase(task, "onbekend");
  assert.equal(task.currentPhase, "checks");

  // Standaard monotoon: een late of herstart-melding zet de taak niet terug.
  advanceTaskPhase(task, "planning");
  assert.equal(task.currentPhase, "checks");
  assert.equal(task.milestones.find(m => m.id === "checks").active, true);

  // Alleen expliciet toegestaan terugzetten werkt wel.
  advanceTaskPhase(task, "planning", { allowBackward: true });
  assert.equal(task.currentPhase, "planning");
});

test("formatElapsed toont korte, eerlijke tijd", () => {
  assert.equal(formatElapsed(0, 12_400), "12 s");
  assert.equal(formatElapsed(0, 185_000), "3 min 05 s");
  assert.equal(formatElapsed(0, 3_840_000), "1 u 04 min");
  assert.equal(formatElapsed(5000, 1000), "0 s", "negatieve tijd wordt 0");
  assert.equal(formatElapsed("kapot", 0), "0 s");
});

test("geluidsbeleid staat standaard uit en speelt alleen aangevinkte gebeurtenissen", () => {
  assert.equal(shouldPlayTaskSound("completed"), false);
  assert.equal(shouldPlayTaskSound("completed", { enabled: true }), true);
  assert.equal(shouldPlayTaskSound("failed", { enabled: true, events: ["completed"] }), false);
  assert.equal(shouldPlayTaskSound("needs_approval", { enabled: true, events: ["needs_approval"] }), true);
  assert.equal(shouldPlayTaskSound("onbekend", { enabled: true }), false);
  assert.equal(shouldPlayTaskSound("completed", { enabled: "ja" }), false);
  assert.deepEqual([...TASK_SOUND_EVENTS], ["completed", "failed", "needs_approval"]);
});
