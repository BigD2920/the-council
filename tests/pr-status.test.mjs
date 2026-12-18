import test from "node:test";
import assert from "node:assert/strict";
import { summarizeChecks, countFormalReviews, buildRow, formatTable } from "../scripts/pr-status.mjs";

test("summarizeChecks: groen alleen als alle checks klaar zijn en niemand faalde", () => {
  assert.equal(summarizeChecks([]).green, false);
  assert.equal(summarizeChecks([{ name: "guard", status: "completed", conclusion: "success" }]).green, true);
  assert.deepEqual(summarizeChecks([{ name: "build", status: "completed", conclusion: "failure" }, { name: "guard", status: "completed", conclusion: "success" }]).failed, ["build"]);
  assert.deepEqual(summarizeChecks([{ name: "build-android", status: "in_progress", conclusion: null }]).pending, ["build-android"]);
});

test("countFormalReviews telt alleen echte reviewstatussen", () => {
  assert.equal(countFormalReviews([{ state: "COMMENTED" }, { state: "APPROVED" }, { state: "CHANGES_REQUESTED" }]), 2);
  assert.equal(countFormalReviews(undefined), 0);
});

test("buildRow en formatTable tonen PR, CI, reviews en Android-rood", () => {
  const row = buildRow(
    { number: 7, draft: false, mergeable_state: "clean", title: "fix(test): voorbeeld" },
    [{ name: "guard", status: "completed", conclusion: "success" }, { name: "build-android", status: "completed", conclusion: "failure" }],
    [{ state: "COMMENTED" }],
  );
  assert.equal(row.ciGreen, false);
  assert.equal(row.androidRed, true);
  assert.equal(row.reviews, 0);
  const table = formatTable([row]);
  assert.match(table, /\| #7 \| nee \| rood: build-android \| 0 \| clean \|/);
});
