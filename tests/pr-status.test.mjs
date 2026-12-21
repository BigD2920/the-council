import test from "node:test";
import assert from "node:assert/strict";
import { summarizeChecks, countFormalReviews, buildRow, formatTable, assessPr, claimsOf, overviewBody } from "../scripts/pr-status.mjs";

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

const ok = (name, started_at = "2026-12-21T10:00:00Z") => ({ name, started_at, status: "completed", conclusion: "success" });
const pr = { number: 8, mergeable_state: "clean", head: { sha: "nieuw" }, body: "claim: sync\nClaim: rules\n", title: "x" };
const approved = { state: "APPROVED", commit_id: "nieuw", user: { login: "a" } };

test("assessPr: mergeklaar alleen als alle regels uit AGENTS.md kloppen", () => {
  const app = ["app/src/main.js"];
  assert.equal(assessPr(pr, [ok("guard"), ok("build")], [approved], app), "mergeklaar");
  assert.equal(assessPr({ ...pr, draft: true }, [ok("guard")], [approved], []), "draft");
  assert.equal(assessPr({ ...pr, mergeable_state: "dirty" }, [ok("guard")], [approved], []), "conflict met main");
  assert.equal(assessPr(pr, [], [approved], []), "bewaker ontbreekt");
  assert.equal(assessPr(pr, [ok("guard")], [approved], app), "Windows-build ontbreekt");
  assert.equal(assessPr(pr, [ok("guard")], [{ ...approved, commit_id: "oud" }], []), "checks groen, review ontbreekt");
  assert.equal(assessPr(pr, [ok("guard")], [approved, { state: "CHANGES_REQUESTED", user: { login: "b" } }], []), "wijzigingen gevraagd");
});

test("een oude rode bewaker telt niet meer na een nieuwe groene run", () => {
  const oud = { name: "guard", started_at: "2026-12-21T09:00:00Z", status: "completed", conclusion: "failure" };
  assert.equal(summarizeChecks([ok("guard"), oud]).green, true);
  assert.equal(assessPr(pr, [ok("guard"), oud], [approved], []), "mergeklaar");
});

test("overzicht: claims, actieregel en veilige titels", () => {
  assert.deepEqual(claimsOf(pr.body), ["rules", "sync"]);
  const row = buildRow({ ...pr, title: "a | b <img> @iemand" }, [ok("guard")], [approved]);
  const body = overviewBody([row]);
  assert.match(body, /ACTIE VOOR JOU:\*\* merge #8/);
  assert.match(body, /\| rules, sync \| mergeklaar \|/);
  assert.doesNotMatch(body, /<img>|@iemand/);
  const zonderReview = overviewBody([buildRow(pr, [ok("guard")], [])]);
  assert.match(zonderReview, /JOU:\*\* niets/);
  assert.match(zonderReview, /nog geen goedkeuring op de laatste versie: #8\./);
  assert.match(overviewBody([]), /geen open PR's/);
});
