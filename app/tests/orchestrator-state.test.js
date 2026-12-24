import test from "node:test";
import assert from "node:assert/strict";
import {
  STATES, SIDE_STATES, ALL_STATES, TERMINAL_STATES,
  isTerminal, isSideState, isActiveState, allowedTransitions, canTransition,
  createTask, transition, retry, cancel, fail, block, unblock,
  retryCount, canRetry, idempotencyKey, lastTransition, stateLabel,
  DEFAULT_MAX_RETRIES,
} from "../src/orchestrator-state.js";

test("STATES en SIDE_STATES zijn bevroren en ALL_STATES bevat alles", () => {
  assert.ok(Object.isFrozen(STATES));
  assert.ok(Object.isFrozen(SIDE_STATES));
  assert.equal(ALL_STATES.length, Object.keys(STATES).length + Object.keys(SIDE_STATES).length);
  assert.ok(ALL_STATES.includes(STATES.QUEUED));
  assert.ok(ALL_STATES.includes(SIDE_STATES.FAILED));
});

test("createTask start in queued met standaardwaarden", () => {
  const t = createTask({ id: "t1", goal: "doe iets" });
  assert.equal(t.id, "t1");
  assert.equal(t.state, STATES.QUEUED);
  assert.equal(t.retries, 0);
  assert.equal(t.maxRetries, DEFAULT_MAX_RETRIES);
  assert.deepEqual(t.history, []);
  assert.deepEqual(t.idempotencyKeys, []);
});

test("canTransition staat alleen toegestane overgangen toe", () => {
  assert.equal(canTransition(STATES.QUEUED, STATES.PREFLIGHT), true);
  assert.equal(canTransition(STATES.QUEUED, STATES.COMPLETED), false);
  assert.equal(canTransition(STATES.COMPLETED, STATES.QUEUED), false);
});

test("transition voert een geldige overgang uit en logt", () => {
  const t = createTask({ id: "t1" });
  const r = transition(t, STATES.PREFLIGHT, { reason: "start", by: "agent-a" });
  assert.equal(r.ok, true);
  assert.equal(r.task.state, STATES.PREFLIGHT);
  assert.equal(r.task.previousState, STATES.QUEUED);
  assert.equal(r.task.history.length, 1);
  assert.equal(r.task.history[0].from, STATES.QUEUED);
  assert.equal(r.task.history[0].to, STATES.PREFLIGHT);
  assert.equal(r.task.history[0].reason, "start");
  assert.equal(r.task.history[0].by, "agent-a");
});

test("transition weigert ongeldige overgang", () => {
  const t = createTask({ id: "t1" });
  const r = transition(t, STATES.COMPLETED);
  assert.equal(r.ok, false);
  assert.match(r.error, /niet toegestaan/);
  assert.equal(t.state, STATES.QUEUED);
});

test("transition weigert onbekende status", () => {
  const t = createTask({ id: "t1" });
  const r = transition(t, "bogus");
  assert.equal(r.ok, false);
  assert.match(r.error, /onbekende doelstatus/);
});

test("transition weigert terminale taak", () => {
  let t = createTask({ id: "t1" });
  t = transition(t, STATES.PREFLIGHT).task;
  t = transition(t, STATES.READY).task;
  t = transition(t, STATES.CLAIMED).task;
  t = transition(t, STATES.PLANNING).task;
  t = transition(t, STATES.IMPLEMENTATION).task;
  t = transition(t, STATES.TESTS).task;
  t = transition(t, STATES.INDEPENDENT_REVIEW).task;
  t = transition(t, STATES.OWNER_APPROVAL).task;
  t = transition(t, STATES.MERGED).task;
  t = transition(t, STATES.RELEASE_VERIFICATION).task;
  t = transition(t, STATES.COMPLETED).task;
  assert.equal(isTerminal(t.state), true);
  const r = transition(t, STATES.QUEUED);
  assert.equal(r.ok, false);
  assert.match(r.error, /terminaal/);
});

test("idempotency-key voorkomt dubbele overgang", () => {
  const t = createTask({ id: "t1" });
  const key = idempotencyKey("t1", "queued->preflight", 0);
  const r1 = transition(t, STATES.PREFLIGHT, { key });
  assert.equal(r1.ok, true);
  const r3 = transition(r1.task, STATES.READY, { key });
  assert.equal(r3.ok, false);
  assert.match(r3.error, /dubbele idempotency-key/);
});

test("isTerminal, isSideState, isActiveState", () => {
  assert.equal(isTerminal(STATES.COMPLETED), true);
  assert.equal(isTerminal(SIDE_STATES.CANCELLED), true);
  assert.equal(isTerminal(STATES.QUEUED), false);
  assert.equal(isSideState(SIDE_STATES.RETRY_WAIT), true);
  assert.equal(isSideState(STATES.QUEUED), false);
  assert.equal(isActiveState(STATES.QUEUED), true);
  assert.equal(isActiveState(SIDE_STATES.CANCELLED), false);
});

test("allowedTransitions geeft kopie", () => {
  const a = allowedTransitions(STATES.QUEUED);
  assert.ok(Array.isArray(a));
  a.push("bogus");
  assert.ok(!allowedTransitions(STATES.QUEUED).includes("bogus"));
});

test("retry verhoogt teller en gaat naar retry_wait", () => {
  let t = createTask({ id: "t1", maxRetries: 2 });
  t = transition(t, STATES.PREFLIGHT).task;
  t = transition(t, STATES.READY).task;
  t = transition(t, STATES.CLAIMED).task;
  t = transition(t, STATES.PLANNING).task;
  t = transition(t, STATES.IMPLEMENTATION).task;
  const r = retry(t, { reason: "tests faalden" });
  assert.equal(r.ok, true);
  assert.equal(r.task.state, SIDE_STATES.RETRY_WAIT);
  assert.equal(r.task.retries, 1);
  assert.equal(retryCount(r.task), 1);
  assert.equal(canRetry(r.task), true);
});

test("retry stopt na maxRetries", () => {
  let t = createTask({ id: "t1", maxRetries: 1 });
  t = transition(t, STATES.PREFLIGHT).task;
  t = transition(t, STATES.READY).task;
  t = transition(t, STATES.CLAIMED).task;
  t = transition(t, STATES.PLANNING).task;
  t = transition(t, STATES.IMPLEMENTATION).task;
  t = retry(t).task;
  t = transition(t, STATES.IMPLEMENTATION).task;
  const r = retry(t);
  assert.equal(r.ok, false);
  assert.match(r.error, /maximaal aantal herkansingen/);
});

test("retry vanuit ongeldige status faalt", () => {
  const t = createTask({ id: "t1" });
  const r = retry(t);
  assert.equal(r.ok, false);
  assert.match(r.error, /herkansing niet mogelijk/);
});

test("cancel annuleert en is terminaal", () => {
  const t = createTask({ id: "t1" });
  const r = cancel(t, { reason: "user", by: "owner" });
  assert.equal(r.ok, true);
  assert.equal(r.task.state, SIDE_STATES.CANCELLED);
  assert.equal(r.task.cancelReason, "user");
  assert.equal(isTerminal(r.task.state), true);
});

test("cancel van terminale taak faalt", () => {
  let t = createTask({ id: "t1" });
  t = cancel(t).task;
  const r = cancel(t);
  assert.equal(r.ok, false);
});

test("fail markeert als mislukt", () => {
  let t = createTask({ id: "t1" });
  t = transition(t, STATES.PREFLIGHT).task;
  const r = fail(t, { reason: "boom", by: "agent" });
  assert.equal(r.ok, true);
  assert.equal(r.task.state, SIDE_STATES.FAILED);
  assert.equal(r.task.failReason, "boom");
});

test("block en unblock werken", () => {
  let t = createTask({ id: "t1" });
  t = transition(t, STATES.PREFLIGHT).task;
  const b = block(t, { reason: "wacht op dep", kind: "dependency" });
  assert.equal(b.ok, true);
  assert.equal(b.task.state, SIDE_STATES.BLOCKED_DEPENDENCY);
  assert.equal(b.task.blockedReason, "wacht op dep");
  const u = unblock(b.task, { reason: "dep klaar" });
  assert.equal(u.ok, true);
  assert.equal(u.task.state, STATES.PREFLIGHT);
});

test("block vanuit terminale taak faalt", () => {
  let t = createTask({ id: "t1" });
  t = cancel(t).task;
  const r = block(t, { reason: "x" });
  assert.equal(r.ok, false);
});

test("unblock van niet-geblokkeerde taak faalt", () => {
  const t = createTask({ id: "t1" });
  const r = unblock(t);
  assert.equal(r.ok, false);
});

test("lastTransition en stateLabel", () => {
  const t = createTask({ id: "t1" });
  assert.equal(lastTransition(t), null);
  const r = transition(t, STATES.PREFLIGHT);
  assert.equal(lastTransition(r.task).to, STATES.PREFLIGHT);
  assert.equal(stateLabel(STATES.QUEUED), "In wachtrij");
  assert.equal(stateLabel(SIDE_STATES.FAILED), "Mislukt");
});

test("volledig pad queued -> completed werkt", () => {
  let t = createTask({ id: "t1" });
  const path = [
    STATES.PREFLIGHT, STATES.READY, STATES.CLAIMED, STATES.PLANNING,
    STATES.IMPLEMENTATION, STATES.TESTS, STATES.INDEPENDENT_REVIEW,
    STATES.OWNER_APPROVAL, STATES.MERGED, STATES.RELEASE_VERIFICATION,
    STATES.COMPLETED,
  ];
  for (const s of path) {
    const r = transition(t, s);
    assert.equal(r.ok, true, `overgang naar ${s} faalde: ${r.error}`);
    t = r.task;
  }
  assert.equal(t.state, STATES.COMPLETED);
  assert.equal(t.history.length, path.length);
});