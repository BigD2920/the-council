import test from "node:test";
import assert from "node:assert/strict";
import { memberState, statusPanel } from "../src/status-ui.js";
import { planPrompt, runPrompt } from "../src/selfwork-ui.js";

test("memberState: groen, rood, oranje en grijs", () => {
  const m = { provider: "groq", model: "llama-3.3-70b-versatile" };
  const base = { councilPrefs: undefined };
  const data = { ...base, metrics: [{ provider: "groq", model: m.model, ok: true, ms: 1200, at: new Date().toISOString() }] };
  assert.equal(memberState(data, m).state, "ok");
  data.metrics.unshift({ provider: "groq", model: m.model, ok: false, ms: 0, error: "503", at: new Date().toISOString() });
  assert.equal(memberState(data, m).state, "fout");
  assert.equal(memberState({ metrics: [] }, { provider: "groq", model: "x" }).state, "nieuw");
  const esc = s => String(s);
  assert.match(statusPanel({ metrics: [] }, esc), /Status van je raad/);
});

test("zelfwerk-opdrachten: plan wijzigt niets, uitvoeren merget nooit", () => {
  assert.match(planPrompt("x"), /wijzig niets/);
  assert.match(runPrompt("x", "p"), /council/);
  assert.match(runPrompt("x", "p"), /Push NOOIT/i);
  assert.match(runPrompt("x", "p"), /merge NOOIT/i);
  assert.doesNotMatch(runPrompt("x", "p"), /gh pr create/i);
});

import { addTask, ensureTasks, processTasks, tasksPanel } from "../src/selfwork-ui.js";
test("taken: plan, wachten op goedkeuring, uitvoeren met PR-link", async () => {
  const data = {};
  addTask(data, "Toon links een lijst met gesprekken");
  const calls = [];
  const invoke = async (cmd, a) => { calls.push(cmd); if (cmd === "self_status") return { git: true, claude: true }; if (cmd === "self_work") return a.mode === "plan" ? "Plan: x" : "Klaar https://github.com/BigD2920/the-council/pull/99"; return "ok"; };
  const ctx = { getData: () => data, rt: {}, invoke, save() {}, addLog() {}, rerender() {} };
  await processTasks(ctx);
  assert.equal(data.selfTasks[0].state, "wacht");
  data.selfTasks[0].state = "goedgekeurd";
  await processTasks(ctx);
  assert.equal(data.selfTasks[0].state, "klaar");
  assert.match(tasksPanel(data, {}, s => String(s)), /pull\/99/);
  // Herstel gebeurt één keer bij het laden van de workspace.
  const interrupted = { selfTasks: [{ id: "old-plan", state: "plannen" }, { id: "old-run", state: "bezig" }] };
  ensureTasks(interrupted);
  assert.equal(interrupted.selfTasks[0].state, "nieuw");
  assert.equal(interrupted.selfTasks[1].state, "goedgekeurd");

  // Latere renders mogen lopende statussen niet resetten.
  data.selfTasks[0].state = "bezig";
  ensureTasks(data);
  assert.equal(data.selfTasks[0].state, "bezig");
  data.selfTasks[0].state = "plannen";
  ensureTasks(data);
  assert.equal(data.selfTasks[0].state, "plannen");
});

import { SELFWORK_TRACKS, enqueueTrack, approveAllPlannedTasks, selfWorkCard } from "../src/selfwork-ui.js";

test("doorlopende ontwikkelsporen: Voicechat-track laden, duplicaten voorkomen, groepsgoedkeuring en pauzeren", async () => {
  const data = {};
  assert.ok(SELFWORK_TRACKS.some(t => t.id === "voicechat" && t.steps.length === 5));
  const first = enqueueTrack(data, "voicechat");
  assert.equal(first.added, 5);
  const dup = enqueueTrack(data, "voicechat");
  assert.equal(dup.added, 0, "geen dubbele stappen toevoegen");

  // Gepauzeerd: processTasks mag niets starten.
  data.selfWorkPaused = true;
  const ran = [];
  const invoke = async (cmd, a) => {
    ran.push([cmd, a?.mode, a?.taskTitle]);
    if (cmd === "self_status") return { git: true, gh: true, gh_authenticated: true, repo_write_access: true, claude: true };
    if (cmd === "self_work") return a.mode === "plan" ? `Plan voor ${a.taskTitle}` : `Uitgevoerd https://github.com/BigD2920/the-council/pull/${ran.length}`;
    return "ok";
  };
  const ctx = { getData: () => data, rt: {}, invoke, save() {}, addLog() {}, rerender() {} };
  await processTasks(ctx);
  assert.equal(ran.length, 0);

  // Hervatten: plant alle 5 stappen netjes in volgorde (stap 1 eerst) en wacht op goedkeuring.
  data.selfWorkPaused = false;
  await processTasks(ctx);
  const planTitles = ran.filter(x => x[0] === "self_work" && x[1] === "plan").map(x => x[2]);
  assert.equal(planTitles.length, 5);
  assert.match(planTitles[0], /stap 1\/5/i);
  assert.match(planTitles[4], /stap 5\/5/i);
  assert.ok(data.selfTasks.every(t => t.state === "wacht"));

  // Groepsgoedkeuring na nalezen plannen: werkt alle 5 stappen doorlopend één voor één af.
  const approved = approveAllPlannedTasks(data);
  assert.equal(approved, 5);
  await processTasks(ctx);
  const execTitles = ran.filter(x => x[0] === "self_work" && x[1] === "uitvoeren").map(x => x[2]);
  assert.equal(execTitles.length, 5);
  assert.match(execTitles[0], /stap 1\/5/i);
  assert.ok(data.selfTasks.every(t => t.state === "klaar"));

  // Diagnostiek-kaart toont blockers en open claims.
  const card = selfWorkCard({ status: { git: true, gh: true, gh_authenticated: false, repo_write_access: false, claude: true, cloned: false, blockers: ["gh auth login"], open_claims: ["council (PR #32)"] } }, s => String(s));
  assert.match(card, /gh auth login/);
  assert.match(card, /council \(PR #32\)/);
});

import { parseCheckpointError, buildHandoffPrompt } from "../src/selfwork-ui.js";

test("usage-limiet uitval: checkpoint & Draft PR worden bewaard, rij pauzeert en hervatten gebruikt resumeBranch", async () => {
  const data = {};
  const task = addTask(data, "Voicechat ruisfilter verbeteren");
  task.plan = "Plan: voeg ruisfilter toe in app/src/voice.js";
  task.state = "goedgekeurd";
  addTask(data, "Tweede taak die niet onnodig mag falen");

  let calls = 0;
  const seenPayloads = [];
  const invoke = async (cmd, payload) => {
    if (cmd === "self_status") return { git: true, gh: true, gh_authenticated: true, repo_write_access: true, claude: true };
    if (cmd === "self_prepare") return "ok";
    if (cmd === "self_work") {
      seenPayloads.push(payload);
      calls++;
      if (calls === 1) {
        throw new Error(
          "Claude Code stopte met fout: Claude usage limit reached (429)\n\n" +
          "[COUNCIL_CHECKPOINT]\n" +
          "BRANCH=council/voicechat-ruisfilter-123\n" +
          "COMMIT=deadbee\n" +
          "DRAFT_PR=https://github.com/BigD2920/the-council/pull/101\n" +
          "FILES=app/src/voice.js,app/tests/screen-voice.test.js\n" +
          "REASON=Claude usage limit reached (429)\n" +
          "[/COUNCIL_CHECKPOINT]"
        );
      }
      return "Afgewerkt vanaf checkpoint\n\nPull request: https://github.com/BigD2920/the-council/pull/101";
    }
    return "ok";
  };

  const ctx = { getData: () => data, rt: {}, invoke, save() {}, addLog() {}, rerender() {} };
  await processTasks(ctx);

  // Werk is NIET verloren: opgeslagen als overdracht, rij automatisch gepauzeerd, tweede taak bleef veilig op nieuw.
  assert.equal(task.state, "overdracht");
  assert.equal(task.checkpointBranch, "council/voicechat-ruisfilter-123");
  assert.equal(task.checkpointCommit, "deadbee");
  assert.equal(task.draftPr, "https://github.com/BigD2920/the-council/pull/101");
  assert.deepEqual(task.changedFiles, ["app/src/voice.js", "app/tests/screen-voice.test.js"]);
  assert.equal(data.selfWorkPaused, true);
  assert.equal(calls, 1, "tweede taak mag niet onnodig starten na usage-limiet");

  // UI toont hervat-knop, Draft PR en volledige overdrachtsprompt voor een andere AI.
  const panel = tasksPanel(data, {}, s => String(s));
  assert.match(panel, /data-task-resume/);
  assert.match(panel, /data-task-copy-handoff/);
  assert.match(panel, /council\/voicechat-ruisfilter-123/);
  const handoff = buildHandoffPrompt(task);
  assert.match(handoff, /git fetch origin council\/voicechat-ruisfilter-123 && git checkout council\/voicechat-ruisfilter-123/);
  assert.match(handoff, /pull\/101/);
  assert.match(handoff, /Plan: voeg ruisfilter toe/);

  // Hervatten geeft resumeBranch mee aan self_work en rondt netjes af.
  task.state = "goedgekeurd";
  data.selfWorkPaused = false;
  // Stop de tweede taak even zodat we alleen hervatting van task testen.
  data.selfTasks[0].state = "gestopt";
  await processTasks(ctx);
  assert.equal(task.state, "klaar");
  assert.equal(seenPayloads[1].resumeBranch, "council/voicechat-ruisfilter-123");

  // parseCheckpointError zonder blok geeft netjes hasCheckpoint=false.
  assert.equal(parseCheckpointError("gewone fout").hasCheckpoint, false);
});


