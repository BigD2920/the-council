import test from "node:test";
import assert from "node:assert/strict";
import { boardSummary, countByState, totalTasks } from "../src/task-board.js";

test("boardSummary groepeert taken per status in de vaste kolomorde", () => {
  const summary = boardSummary([{ state: "klaar" }, { state: "nieuw" }, { state: "klaar" }, { status: "bezig" }]);
  assert.equal(summary.columns.length, 9, "alle bekende kolommen staan er, ook lege");
  assert.deepEqual(summary.columns.filter(c => c.count > 0).map(c => c.key), ["nieuw", "bezig", "klaar"]);
  assert.equal(summary.columns.find(c => c.key === "klaar").count, 2);
  assert.equal(summary.columns.find(c => c.key === "klaar").tasks.length, 2);
  assert.equal(summary.columns.find(c => c.key === "fout").count, 0);
});

test("boardSummary toont een onbekende status als eigen kolom in plaats van te verbergen", () => {
  const summary = boardSummary([{ state: "mysterie" }, { state: "nieuw" }]);
  const column = summary.columns.find(c => c.key === "mysterie");
  assert.ok(column, "onbekende status moet zichtbaar blijven");
  assert.equal(column.count, 1);
});

test("boardSummary werkt met lege of ongeldige invoer", () => {
  assert.equal(boardSummary(null).columns.length, 9);
  assert.equal(boardSummary([null, {}, { state: "" }]).columns.find(c => c.key === "nieuw").count, 3, "lege status telt als nieuw");
});

test("countByState en totalTasks tellen correct", () => {
  const tasks = [{ state: "klaar" }, { state: "klaar" }, { state: "fout" }];
  assert.equal(countByState(tasks, "klaar"), 2);
  assert.equal(countByState(tasks, "fout"), 1);
  assert.equal(countByState(tasks, "nieuw"), 0);
  assert.equal(countByState(null, "klaar"), 0);
  assert.equal(totalTasks(tasks), 3);
  assert.equal(totalTasks(undefined), 0);
});
