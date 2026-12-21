import test from "node:test";
import assert from "node:assert/strict";
import {
  SPECIALIST_STEPS,
  createSpecialistRun,
  applySpecialistLive,
  specialistRunView,
  runSpecialistCollaboration,
  entryLabel,
} from "../src/specialist-teams.js";
import { activityPanel, councilStatus } from "../src/council-chat.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const role = { id: "voice", label: "Voicechat", icon: "🎙️" };
const team = [
  { kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile", bloc: "Amerika's" },
  { kind: "cloud", provider: "mistral", model: "mistral-small-latest", bloc: "Europa" },
];
const flush = () => new Promise(r => setImmediate(r));

test("createSpecialistRun maakt één lane per specialist, plus een voorzitterslane indien nodig", () => {
  const run = createSpecialistRun(role, team);
  assert.equal(run.running, true);
  assert.equal(run.phase, 1);
  assert.equal(run.roleLabel, "Voicechat");
  assert.deepEqual(run.members.map(m => [m.label, m.state, m.step]), [
    [entryLabel(team[0]), "wacht", 1],
    [entryLabel(team[1]), "wacht", 1],
  ]);

  const withLeader = createSpecialistRun(role, team, { kind: "cli", tool: "claude", label: "Claude (premium)" });
  assert.equal(withLeader.members.length, 3, "voorzitter krijgt een eigen lane");
  assert.equal(withLeader.members[2].isLeader, true);
  assert.equal(withLeader.members[2].label, "Claude (premium)");
  assert.equal(withLeader.members[2].step, 3);
  assert.equal(withLeader.members[2].state, "wacht");

  const noDouble = createSpecialistRun(role, team, team[0]);
  assert.equal(noDouble.members.length, 2, "voorzitter die al in het team zit krijgt geen dubbele lane");
  assert.deepEqual(SPECIALIST_STEPS.map(s => s.id), [1, 2, 3]);
});

test("applySpecialistLive houdt de status bij zonder de invoer te muteren", () => {
  let r = createSpecialistRun(role, team);
  const original = r;
  r = applySpecialistLive(r, { type: "start" }, 1000);
  assert.equal(r.startedAt, 1000);
  r = applySpecialistLive(r, { type: "phase", phase: 1, status: "Stap 1/3" }, 1001);
  assert.equal(r.status, "Stap 1/3");
  r = applySpecialistLive(r, { type: "member-start", idx: 0, step: 1 }, 1002);
  r = applySpecialistLive(r, { type: "member-start", idx: 1, step: 1 }, 1003);
  assert.deepEqual(r.members.map(m => m.state), ["bezig", "bezig"], "beide specialisten tegelijk bezig");
  r = applySpecialistLive(r, { type: "member-done", idx: 0, step: 1, ms: 1200, text: "Kort antwoord" }, 2200);
  r = applySpecialistLive(r, { type: "member-fail", idx: 1, step: 1, ms: 900, error: "limiet" }, 1900);
  assert.equal(r.members[0].state, "klaar");
  assert.equal(r.members[0].ms, 1200);
  assert.equal(r.members[0].text, "Kort antwoord");
  assert.equal(r.members[1].state, "fout");
  assert.equal(r.members[1].error, "limiet");
  r = applySpecialistLive(r, { type: "phase", phase: 2, status: "Controleren" }, 2500);
  r = applySpecialistLive(r, { type: "done" }, 3000);
  assert.equal(r.running, false);
  assert.equal(r.finishedAt, 3000);
  assert.equal(original.members[0].state, "wacht", "oorspronkelijke status is niet gemuteerd");
  assert.equal(original.running, true);
  assert.equal(applySpecialistLive(null, { type: "done" }), null);
  assert.equal(applySpecialistLive(r, null), r);
});

test("specialistRunView toont de parallelle lanes, stappen, tijden en escapet de inhoud", () => {
  let r = createSpecialistRun({ id: "code", label: "Programmeren<script>", icon: "💻" }, [{ kind: "cloud", provider: "groq", model: "x<y", bloc: "VS" }]);
  r = applySpecialistLive(r, { type: "start" });
  r = applySpecialistLive(r, { type: "phase", phase: 2, status: "controleren" });
  r = applySpecialistLive(r, { type: "member-start", idx: 0, step: 2 });
  const html = specialistRunView(r, esc);
  assert.match(html, /role="group"/);
  assert.match(html, /aria-label="Voortgang specialistenteam Programmeren&lt;script&gt;"/);
  assert.match(html, /parallel per specialist/);
  assert.match(html, /class="spec-step done" data-spec-step="1" data-active="0"/);
  assert.match(html, /class="spec-step active" data-spec-step="2" data-active="1"/);
  assert.match(html, /class="spec-lane spec-bezig" data-spec-member="0" data-state="bezig" data-step="2"/);
  assert.match(html, /Stap 2\/3 · bezig…/);
  assert.doesNotMatch(html, /<script>/);

  const done = applySpecialistLive(applySpecialistLive(r, { type: "member-done", idx: 0, step: 3, ms: 1500, text: "Mooi <b>antwoord</b>" }), { type: "done" });
  const finished = specialistRunView(done, esc);
  assert.match(finished, /class="spec-step done" data-spec-step="1" data-active="0"/);
  assert.match(finished, /data-state="klaar" data-step="3"/);
  assert.match(finished, /Stap 3\/3 · klaar \(1\.5 s\)/);
  assert.match(finished, /Mooi &lt;b&gt;antwoord&lt;\/b&gt;/);
  assert.match(finished, /Afgerond/);
  assert.equal(specialistRunView(null, esc), "");
  assert.equal(specialistRunView({ members: [] }, esc), "");
});

test("runSpecialistCollaboration meldt elke specialist live, inclusief gelijktijdig bezig en fouten", async () => {
  const resolvers = [];
  const ask = (member, messages) => new Promise(resolve => resolvers.push({ member, messages, resolve }));
  const snaps = [];
  const promise = runSpecialistCollaboration({
    roleId: "voice",
    question: "Wat is 2 + 2?",
    specialists: team,
    ask,
    onLive: run => snaps.push(run),
  });
  await flush();
  assert.equal(resolvers.length, 2, "beide specialisten starten tegelijk");
  const busy = snaps.at(-1);
  assert.equal(busy.running, true);
  assert.equal(busy.phase, 1);
  assert.deepEqual(busy.members.map(m => m.state), ["bezig", "bezig"], "parallel: allebei tegelijk bezig");

  resolvers[0].resolve("Analyse van specialist een: het antwoord is vier.");
  await flush();
  const oneDone = snaps.at(-1);
  assert.equal(oneDone.members[0].state, "klaar");
  assert.equal(oneDone.members[1].state, "bezig", "de tweede loopt nog door");

  resolvers[1].resolve("Analyse van specialist twee: het antwoord is vier.");
  await flush();
  assert.equal(resolvers.length, 3, "stap 2 vraagt de foutenchecker");
  const checking = snaps.at(-1);
  assert.equal(checking.phase, 2);
  assert.equal(checking.members[1].state, "bezig");
  assert.equal(checking.members[1].step, 2);

  resolvers[2].resolve("Foutencontrole: beide antwoorden kloppen en geven vier.");
  await flush();
  assert.equal(resolvers.length, 4, "stap 3 vraagt de synthesizer");
  const synthesizing = snaps.at(-1);
  assert.equal(synthesizing.phase, 3);
  assert.equal(synthesizing.members[0].state, "bezig");
  assert.equal(synthesizing.members[0].step, 3);

  resolvers[3].resolve("Het gecontroleerde eindoordeel is vier.");
  const res = await promise;
  assert.equal(res.final, "Het gecontroleerde eindoordeel is vier.");
  const last = snaps.at(-1);
  assert.equal(last.running, false);
  assert.ok(last.finishedAt > 0);
  assert.equal(last.members[0].state, "klaar");
  assert.equal(last.members[0].step, 3);
  assert.equal(last.members[1].state, "klaar");
  assert.equal(last.members[1].step, 2);
});

test("bij totale uitval eindigt de live-status eerlijk op fout", async () => {
  const snaps = [];
  await assert.rejects(
    () => runSpecialistCollaboration({
      roleId: "voice",
      question: "Hoi",
      specialists: team,
      ask: async () => { throw new Error("offline"); },
      onLive: run => snaps.push(run),
    }),
    /Geen enkele Voicechat-specialist kon antwoorden/
  );
  const last = snaps.at(-1);
  assert.equal(last.running, false);
  assert.deepEqual(last.members.map(m => m.state), ["fout", "fout"]);
  assert.equal(last.members[0].error, "offline");
});

test("activityPanel toont de specialistvisualisatie in de chat en ruimt die bij een nieuwe ronde op", () => {
  councilStatus.specialistRun = null;
  councilStatus.running = false;
  councilStatus.text = "";
  councilStatus.members = [];
  councilStatus.timeline = [];
  let run = createSpecialistRun({ id: "code", label: "Programmeren", icon: "💻" }, team);
  run = applySpecialistLive(run, { type: "phase", phase: 1, status: "Stap 1/3" });
  run = applySpecialistLive(run, { type: "member-start", idx: 0, step: 1 });
  councilStatus.specialistRun = run;
  councilStatus.running = true;
  councilStatus.text = "Stap 1/3";
  const panel = activityPanel(esc);
  assert.match(panel, /spec-live running/);
  assert.match(panel, /parallel per specialist/);
  assert.match(panel, /data-spec-member="0" data-state="bezig" data-step="1"/);
  assert.match(panel, /data-spec-member="1" data-state="wacht" data-step="1"/);
  councilStatus.specialistRun = null;
  councilStatus.running = false;
  assert.doesNotMatch(activityPanel(esc), /spec-live/);
});
