import test from "node:test";
import assert from "node:assert/strict";
import {
  BOARD_COLUMNS, boardColumn, boardCounts, groupByColumn, columnLabel,
} from "../src/task-board.js";

test("boardColumn done", () => {
  assert.equal(boardColumn({ status: "done" }), BOARD_COLUMNS.DONE);
  assert.equal(boardColumn({ status: "completed" }), BOARD_COLUMNS.DONE);
});

test("boardColumn doing", () => {
  assert.equal(boardColumn({ status: "in_progress" }), BOARD_COLUMNS.DOING);
});

test("boardColumn waiting", () => {
  assert.equal(boardColumn({ status: "awaiting_owner" }), BOARD_COLUMNS.WAITING);
});

test("boardColumn review", () => {
  assert.equal(boardColumn({ status: "review" }), BOARD_COLUMNS.REVIEW);
});

test("boardColumn queue default", () => {
  assert.equal(boardColumn({}), BOARD_COLUMNS.QUEUE);
});

test("boardCounts", () => {
  const tasks = [{ status: "done" }, { status: "in_progress" }, { status: "done" }];
  const c = boardCounts(tasks);
  assert.equal(c.done, 2);
  assert.equal(c.doing, 1);
});

test("groupByColumn", () => {
  const tasks = [{ status: "done" }, { status: "in_progress" }];
  const g = groupByColumn(tasks);
  assert.equal(g.done.length, 1);
  assert.equal(g.doing.length, 1);
});

test("columnLabel", () => {
  assert.equal(columnLabel(BOARD_COLUMNS.WAITING), "Wacht op jou");
});