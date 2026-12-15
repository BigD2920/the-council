import test from "node:test";
import assert from "node:assert/strict";
import {
  claimBody,
  claimConflicts,
  claimIssueLinked,
  findClaimConflict,
  isStaleClaim,
  normalizeClaim,
  parseClaimBody,
  prClaimAreas,
} from "../../scripts/coordination-policy.mjs";
import { collaborationView, shouldNotifyInput as shouldPlayInputAlert } from "../src/collaboration.js";

const claim = overrides => normalizeClaim({
  id: "task-123",
  agent: "Copilot",
  task: "Voeg een coördinatiebord toe",
  areas: ["collaboration"],
  files: ["app/src/collaboration.js"],
  owner: "BigD2920",
  issueNumber: 20,
  status: "in_progress",
  phase: "Implementatie",
  heartbeatAt: "2026-12-15T00:00:00.000Z",
  ...overrides,
});

test("claim metadata is validated and round-trips through the private issue body", () => {
  const value = claim();
  const parsed = parseClaimBody(claimBody(value));
  assert.equal(parsed.id, value.id);
  assert.equal(parsed.owner, "BigD2920");
  assert.equal(parsed.issueNumber, 20);
  assert.deepEqual(parsed.areas, ["collaboration"]);
  assert.deepEqual(parsed.files, ["app/src/collaboration.js"]);
  assert.equal(parseClaimBody("untrusted issue body"), null);
});

test("claims conflict on shared areas or exact files, not unrelated files", () => {
  const first = claim();
  assert.equal(claimConflicts(first, claim({ id: "other", areas: ["collaboration"], files: [] })).conflicts, true);
  assert.equal(claimConflicts(first, claim({ id: "other", areas: ["rules"], files: ["app/src/collaboration.js"] })).conflicts, true);
  assert.equal(claimConflicts(first, claim({ id: "other", areas: ["rules"], files: ["app/src/other.js"] })).conflicts, false);
});

test("claim acquisition blocks active issue and pull-request claims", () => {
  const requested = claim({ id: "new-task", areas: ["rules"], files: ["scripts/guard-check.sh"] });
  const issueConflict = findClaimConflict(requested, [{ issue: { number: 31 }, claim: claim({ id: "old-task", areas: ["rules"] }) }], []);
  assert.match(issueConflict, /#31/);
  const prConflict = findClaimConflict(requested, [], [{ number: 32, body: "claim: rules\n" }]);
  assert.match(prConflict, /PR #32/);
  assert.equal(findClaimConflict(requested, [], [{ number: 33, body: "claim: council\n" }]), "");
});

test("claims reject invalid areas, unsafe paths and oversized summaries", () => {
  assert.throws(() => claim({ areas: ["unknown"] }), /werkgebied/);
  assert.throws(() => claim({ files: ["../secret.txt"] }), /relatieve/);
  assert.throws(() => claim({ files: ["/root/private.txt"] }), /relatieve/);
  assert.throws(() => claim({ task: "x".repeat(801) }), /Taakomschrijving/);
  assert.throws(() => claim({ issueNumber: -1 }), /issuennummer/);
});

test("stale claims are flagged without changing their status", () => {
  const value = claim();
  assert.equal(isStaleClaim(value, Date.parse("2026-12-15T05:00:00.000Z")), true);
  assert.equal(isStaleClaim({ ...value, heartbeatAt: "invalid" }), true);
  assert.equal(value.status, "in_progress");
  assert.equal(isStaleClaim({ ...value, status: "done" }, Date.parse("2026-12-15T05:00:00.000Z")), false);
});

test("input alerts sound only on a new awaiting-owner transition when enabled", () => {
  assert.equal(shouldPlayInputAlert("in_progress", "awaiting_owner", true), true);
  assert.equal(shouldPlayInputAlert("awaiting_owner", "awaiting_owner", true), false);
  assert.equal(shouldPlayInputAlert("in_progress", "awaiting_owner", false), false);
  assert.equal(shouldPlayInputAlert(undefined, "awaiting_owner", true, true), false);
});

test("collaboration board escapes claim content and flags stale heartbeats", () => {
  const metadata = Buffer.from(JSON.stringify({
    id: "claim-123",
    agent: "Copilot",
    task: "<script>alert(1)</script>",
    areas: ["collaboration"],
    files: [],
    status: "in_progress",
    phase: "Test",
    heartbeatAt: "invalid",
  })).toString("base64url");
  const html = collaborationView(
    { preferences: {} },
    {
      status: { has_token: true },
      board: { claims: [{ body: `<!-- council-claim-v1:${metadata} -->`, number: 42, html_url: "https://github.com/BigD2920/the-council/issues/42" }], pull_requests: [] },
    },
    value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;"),
  );
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.match(html, /Heartbeat verlopen/);
});

test("PR claim and work-claim parsers match exact metadata lines", () => {
  assert.deepEqual(prClaimAreas("claim: council\nclaim: rules\nClaim: no-such-area"), ["council", "rules"]);
  assert.equal(claimIssueLinked("work-claim: #42\n", 42), true);
  assert.equal(claimIssueLinked("work-claim: #420\n", 42), false);
});
