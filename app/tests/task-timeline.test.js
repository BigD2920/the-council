import test from "node:test";
import assert from "node:assert/strict";
import { formatTimelineTime, taskArtifacts, taskTimeline, taskTimelineHtml, taskTimelineSteps } from "../src/task-timeline.js";

const esc = s => String(s ?? "").replace(/[&<>\"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

test("een lege of ongeldige taak geeft een lege tijdlijn", () => {
  assert.deepEqual(taskTimelineSteps(null), []);
  assert.deepEqual(taskTimelineSteps(undefined), []);
  assert.deepEqual(taskTimelineSteps("tekst"), []);
  assert.deepEqual(taskTimelineSteps({}), []);
  assert.deepEqual(taskTimelineSteps(42), []);
  assert.deepEqual(taskArtifacts(null), []);
  assert.deepEqual(taskArtifacts({}), []);
  const t = taskTimeline(null);
  assert.deepEqual(t.steps, []);
  assert.deepEqual(t.artifacts, []);
  assert.equal(taskTimelineHtml(null, esc), "");
  assert.equal(taskTimelineHtml({}, esc), "");
});

test("een taak met alleen tekst (nog niet gestart) heeft geen stappen en geen artefacten", () => {
  const task = { id: "t1", text: "Iets doen", state: "nieuw" };
  assert.deepEqual(taskTimelineSteps(task), []);
  assert.deepEqual(taskArtifacts(task), []);
  assert.equal(taskTimelineHtml(task, esc), "");
});

test("een gestart taak krijgt een 'Gestart'-stap met echt tijdstip", () => {
  const task = { id: "t2", text: "Iets doen", state: "nieuw", startedAt: 1000 };
  const steps = taskTimelineSteps(task);
  assert.equal(steps.length, 1);
  assert.equal(steps[0].step, "Gestart");
  assert.equal(steps[0].time, 1000);
  assert.equal(steps[0].who, "The Council");
});

test("een taak met plan krijgt een 'Plan klaar'-stap en een plan-artefact", () => {
  const task = { id: "t3", text: "Iets doen", state: "wacht", startedAt: 1000, waitingSince: 2000, plan: "Dit is het plan" };
  const steps = taskTimelineSteps(task);
  assert.equal(steps.length, 2);
  assert.equal(steps[0].step, "Gestart");
  assert.equal(steps[1].step, "Plan klaar");
  assert.equal(steps[1].time, 2000);
  assert.equal(steps[1].result, "Dit is het plan");
  const arts = taskArtifacts(task);
  assert.ok(arts.some(a => a.kind === "plan" && a.value === "Dit is het plan"));
});

test("een klaar taak krijgt een 'Klaar'-stap en een resultaat-artefact", () => {
  const task = { id: "t4", text: "Iets doen", state: "klaar", startedAt: 1000, finishedAt: 5000, output: "PR gemaakt: https://github.com/x/y/pull/1" };
  const steps = taskTimelineSteps(task);
  assert.ok(steps.some(s => s.step === "Klaar" && s.time === 5000));
  const arts = taskArtifacts(task);
  assert.ok(arts.some(a => a.kind === "result"));
  assert.ok(arts.some(a => a.kind === "pr" && a.url === "https://github.com/x/y/pull/1"));
});

test("een mislukte taak krijgt een 'Mislukt'-stap en een fout-artefact", () => {
  const task = { id: "t5", text: "Iets doen", state: "fout", startedAt: 1000, finishedAt: 5000, error: "429 Too Many Requests" };
  const steps = taskTimelineSteps(task);
  assert.ok(steps.some(s => s.step === "Mislukt" && s.time === 5000 && s.result === "429 Too Many Requests"));
  const arts = taskArtifacts(task);
  assert.ok(arts.some(a => a.kind === "error" && a.value === "429 Too Many Requests"));
});

test("een checkpoint wordt als stap en artefact getoond", () => {
  const task = { id: "t6", text: "Iets doen", state: "overdracht", startedAt: 1000, finishedAt: 5000, checkpointBranch: "ai/buffy/x", checkpointCommit: "abc123", changedFiles: ["a.js", "b.js"], draftPr: "https://github.com/x/y/pull/2" };
  const steps = taskTimelineSteps(task);
  assert.ok(steps.some(s => s.step === "Checkpoint bewaard" && s.result === "ai/buffy/x"));
  assert.ok(steps.some(s => s.step === "Overgedragen"));
  const arts = taskArtifacts(task);
  assert.ok(arts.some(a => a.kind === "files" && a.count === 2));
  assert.ok(arts.some(a => a.kind === "checkpoint" && a.branch === "ai/buffy/x"));
  assert.ok(arts.some(a => a.kind === "pr" && a.url === "https://github.com/x/y/pull/2"));
});

test("geen verzonnen tijden: ontbrekende tijdstempels geven null", () => {
  const task = { id: "t7", text: "Iets doen", state: "fout", error: "boom" };
  const steps = taskTimelineSteps(task);
  assert.equal(steps.filter(s => s.step === "Gestart").length, 0);
  assert.equal(steps.filter(s => s.step === "Mislukt").length, 0);
  assert.equal(steps.filter(s => s.step === "Plan klaar").length, 0);
});

test("gestopte taak krijgt een 'Gestopt'-stap", () => {
  const task = { id: "t8", text: "Iets doen", state: "gestopt", startedAt: 1000, finishedAt: 2000 };
  const steps = taskTimelineSteps(task);
  assert.ok(steps.some(s => s.step === "Gestopt"));
});

test("agent wordt als 'wie' gebruikt als aanwezig", () => {
  const task = { id: "t9", text: "Iets doen", state: "nieuw", startedAt: 1000, agent: "Criticus" };
  const steps = taskTimelineSteps(task);
  assert.equal(steps[0].who, "Criticus");
});

test("formatTimelineTime formateert epoch-ms en tekst", () => {
  const ms = Date.UTC(2026, 11, 20, 14, 30);
  const str = formatTimelineTime(ms);
  assert.ok(str.length > 0, "niet leeg");
  assert.equal(formatTimelineTime(0), "");
  assert.equal(formatTimelineTime(null), "");
  assert.equal(formatTimelineTime("tekst"), "tekst");
  assert.equal(formatTimelineTime(""), "");
});

test("taskTimelineHtml toont stappen en artefacten", () => {
  const task = { id: "t10", text: "Iets doen", state: "klaar", startedAt: 1000, finishedAt: 5000, plan: "Plan A", output: "Klaar", changedFiles: ["x.js"] };
  const html = taskTimelineHtml(task, esc);
  assert.match(html, /Tijdlijn/);
  assert.match(html, /Stukken werk/);
  assert.match(html, /Gestart/);
  assert.match(html, /Plan klaar/);
  assert.match(html, /Klaar/);
  assert.match(html, /Plan A/);
  assert.match(html, /x\.js/);
});

test("taskTimelineHtml is leeg voor een lege taak", () => {
  assert.equal(taskTimelineHtml(null, esc), "");
  assert.equal(taskTimelineHtml({ id: "x" }, esc), "");
});

test("taskTimeline combineert steps en artifacts", () => {
  const task = { id: "t11", text: "Iets", state: "klaar", startedAt: 1, finishedAt: 2, plan: "p", output: "o" };
  const t = taskTimeline(task);
  assert.ok(Array.isArray(t.steps));
  assert.ok(Array.isArray(t.artifacts));
  assert.ok(t.steps.length >= 2);
  assert.ok(t.artifacts.length >= 2);
});
