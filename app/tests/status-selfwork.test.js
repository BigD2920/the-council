import test from "node:test";
import assert from "node:assert/strict";
import { memberState, statusPanel } from "../src/status-ui.js";
import { planPrompt, runPrompt, SELF_IMPROVEMENT_TASK, enqueueSelfImprovementProposal, requireOwnerConfirmation } from "../src/selfwork-ui.js";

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

test("zelfverbetering: ontdekking maakt eerst een voorstel in de wachtrij", () => {
  const data = {};
  const proposal = enqueueSelfImprovementProposal(data);
  assert.equal(proposal.state, "nieuw");
  assert.equal(proposal.track, "self-improvement-proposal");
  assert.match(proposal.text, /kritische zelfanalyse/i);
  assert.equal(proposal.plan, "");
  assert.equal(proposal.output, "");
  // A proposal cannot execute until its plan is reviewed and explicitly approved.
  assert.equal(data.selfTasks[0].state, "nieuw");
});

test("zelfverbetering: één klik start een kritische, begrensde zelfanalyse", () => {
  assert.match(SELF_IMPROVEMENT_TASK, /kritische zelfanalyse/i);
  assert.match(SELF_IMPROVEMENT_TASK, /precies één kleine/i);
  assert.match(SELF_IMPROVEMENT_TASK, /Wijzig niets/i);
  assert.match(SELF_IMPROVEMENT_TASK, /eigenaar-goedkeuring/i);
  const queue = tasksPanel({}, {}, s => String(s));
  assert.match(queue, /id="tk-self-improve"/);
  assert.match(queue, /Zoek zelf verbeterkansen/);
});

test("zelfwerk-opdrachten: plan wijzigt niets, uitvoeren merget nooit", () => {
  assert.match(planPrompt("x"), /wijzig niets/);
  assert.match(planPrompt("x"), /backticks/);
  assert.match(runPrompt("x", "p"), /council/);
  assert.match(runPrompt("x", "p"), /Push NOOIT/i);
  assert.match(runPrompt("x", "p"), /merge NOOIT/i);
  assert.doesNotMatch(runPrompt("x", "p"), /gh pr create/i);
});

import { addTask, ensureTasks, processTasks, tasksPanel, approveAllPlannedTasks } from "../src/selfwork-ui.js";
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

import { SELFWORK_TRACKS, enqueueTrack, selfWorkCard } from "../src/selfwork-ui.js";

test("doorlopende ontwikkelsporen: Voicechat-track laden, duplicaten voorkomen, groepsgoedkeuring en pauzeren", async () => {
  const data = {};
  assert.ok(SELFWORK_TRACKS.some(t => t.id === "voicechat" && t.steps.length === 5));
  assert.deepEqual(SELFWORK_TRACKS.slice(0, 4).map(t => t.id), ["mobile-sync", "agent-recruitment", "voicechat", "screen-sharing"]);
  assert.equal(SELFWORK_TRACKS.find(t => t.id === "agent-recruitment").steps.length, 4);
  assert.match(SELFWORK_TRACKS.find(t => t.id === "agent-recruitment").steps[0], /bron-URL/i);
  assert.match(SELFWORK_TRACKS.find(t => t.id === "agent-recruitment").steps[1], /synthetische testdata/i);
  assert.equal(SELFWORK_TRACKS.find(t => t.id === "screen-sharing").steps.length, 5);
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

import {
  TASK_MILESTONES,
  taskProgress,
  formatElapsed,
  ensureSoundPrefs,
  notifyTaskTransition,
  hasAnyAgent,
  extractAgentLabel,
} from "../src/selfwork-ui.js";

test("voortgangsbalk (Issue #19): eerlijke 7 mijlpalen, verstreken tijd en toegankelijke progressbar", () => {
  assert.equal(TASK_MILESTONES.length, 7);
  assert.equal(taskProgress({ state: "nieuw" }).step, 1);
  assert.equal(taskProgress({ state: "plannen" }).indeterminate, true);
  assert.equal(taskProgress({ state: "wacht" }).step, 4);
  assert.equal(taskProgress({ state: "wacht" }).indeterminate, false);
  assert.equal(taskProgress({ state: "bezig" }).step, 5);
  assert.equal(taskProgress({ state: "bezig" }).indeterminate, true);
  assert.equal(taskProgress({ state: "overdracht" }).step, 5);
  assert.equal(taskProgress({ state: "klaar" }).step, 7);
  assert.equal(taskProgress({ state: "fout", plan: "x" }).step, 5);
  assert.equal(taskProgress({ state: "fout", plan: "" }).step, 3);
  assert.equal(taskProgress({ state: "gestopt", plan: "" }).step, 1);

  assert.equal(formatElapsed(0), "");
  assert.equal(formatElapsed(1000, 13000), "12s");
  assert.equal(formatElapsed(0, 0), "");
  assert.equal(formatElapsed(1000, 195000), "3m 14s");
  assert.equal(formatElapsed(1000, 3901000), "1u 05m");

  const data = {};
  const t = addTask(data, "Voicechat microfoonmeter");
  t.state = "bezig";
  t.agent = "Claude Code → Gemini CLI (automatische overdracht)";
  t.startedAt = Date.now() - 45000;
  const html = tasksPanel(data, {}, s => String(s));
  assert.match(html, /role="progressbar"/);
  assert.match(html, /aria-valuemax="7"/);
  assert.match(html, /Stap 5\/7/);
  assert.match(html, /Claude Code → Gemini CLI/);
});

test("geluidssignalen (Issue #19): standaard uit/gedempt, per event instelbaar, nooit dubbele melding", () => {
  const data = {};
  const prefs = ensureSoundPrefs(data);
  assert.equal(prefs.enabled, false, "geluid moet standaard gedempt (opt-in) zijn");

  const played = [];
  const spy = (evt, vol) => played.push({ evt, vol });
  const task = { id: "t-sound-1", transitionSeq: 1 };

  // Gedempt: speelt niets af.
  assert.equal(notifyTaskTransition(data, task, "wacht", spy), null);
  assert.equal(played.length, 0);

  // Ingeschakeld: speelt precies één keer per overgang (geen duplicaten bij rerender).
  prefs.enabled = true;
  prefs.volume = 0.5;
  assert.equal(notifyTaskTransition(data, task, "wacht", spy), "approval");
  assert.equal(notifyTaskTransition(data, task, "wacht", spy), null, "mag niet dubbel afspelen op zelfde overgang");
  assert.equal(played.length, 1);
  assert.deepEqual(played[0], { evt: "approval", vol: 0.5 });

  // Nieuwe statusovergang met verhoogde transitionSeq speelt weer één keer af.
  task.transitionSeq = 2;
  prefs.onDone = false;
  assert.equal(notifyTaskTransition(data, task, "klaar", spy), null, "per-event toggle uit moet gerespecteerd worden");
  prefs.onDone = true;
  assert.equal(notifyTaskTransition(data, task, "klaar", spy), "done");
  assert.equal(played.length, 2);

  // Overdracht en fout events.
  task.transitionSeq = 3;
  assert.equal(notifyTaskTransition(data, task, "overdracht", spy), "handoff");
  task.transitionSeq = 4;
  assert.equal(notifyTaskTransition(data, task, "fout", spy), "failed");
  assert.equal(played.length, 4);
});

test("multi-AI zelfwerk (Issue #28): werkt ook met alleen Gemini CLI, stuurt voorkeur mee en leest overdracht-agent uit", async () => {
  assert.equal(hasAnyAgent({ claude: false, gemini: true }), true);
  assert.equal(hasAnyAgent({ claude: false, gemini: false }), false);
  assert.equal(
    extractAgentLabel("Klaar!\n\nUitgevoerd door: Claude Code → Gemini CLI (automatische overdracht)\nPull request: https://github.com/BigD2920/the-council/pull/120"),
    "Claude Code → Gemini CLI (automatische overdracht)"
  );

  const data = { selfWorkAgent: "gemini-first", selfWorkSounds: { enabled: true, volume: 0.4, onApproval: true, onDone: true, onHandoff: true, onFailed: true } };
  const t = addTask(data, "Bouw voice microfoonmeter");
  const seen = [];
  const sounds = [];
  const invoke = async (cmd, payload) => {
    if (cmd === "self_status") return { git: true, gh: true, gh_authenticated: true, repo_write_access: true, claude: false, gemini: true, available_agents: ["gemini"] };
    if (cmd === "self_prepare") return "ok";
    if (cmd === "self_work") {
      seen.push(payload);
      if (payload.mode === "plan") return "Plan: voeg meter toe\n\nGepland door: Gemini CLI";
      return "Code bijgewerkt\n\nUitgevoerd door: Claude Code → Gemini CLI (automatische overdracht)\nPull request: https://github.com/BigD2920/the-council/pull/120";
    }
    return "ok";
  };
  const ctx = { getData: () => data, rt: {}, invoke, save() {}, addLog() {}, rerender() {}, playSound: evt => sounds.push(evt) };
  await processTasks(ctx);
  assert.equal(t.state, "wacht");
  assert.equal(t.agent, "Gemini CLI");
  assert.equal(seen[0].preferredAgent, "gemini-first");
  assert.deepEqual(sounds, ["approval"]);

  t.state = "goedgekeurd";
  await processTasks(ctx);
  assert.equal(t.state, "klaar");
  assert.equal(t.agent, "Claude Code → Gemini CLI (automatische overdracht)");
  assert.equal(seen[1].preferredAgent, "gemini-first");
  assert.deepEqual(sounds, ["approval", "done"]);
  assert.ok(t.startedAt > 0 && t.finishedAt >= t.startedAt);

  // selfWorkCard toont Gemini CLI en de agent-selector.
  const card = selfWorkCard({ status: { git: true, gh: true, gh_authenticated: true, repo_write_access: true, claude: false, gemini: true, cloned: true }, preferredAgent: "gemini-first" }, s => String(s));
  assert.match(card, /Gemini CLI/);
  assert.match(card, /id="sw-agent"/);
  assert.match(card, /klaar voor zelfwerk/);
});

import { ensureAutoResumePrefs, pickDueAutoResumeTask, formatCooldownRemaining } from "../src/selfwork-ui.js";

test("auto-resume watchdog (Issues #27 & #37): hervat checkpoint na afkoelperiode met retry-limiet + App Studio spoor", () => {
  assert.ok(SELFWORK_TRACKS.some(t => t.id === "app-studio" && t.steps.length === 4));
  const data = {};
  const ar = ensureAutoResumePrefs(data);
  assert.equal(ar.enabled, false, "auto-resume is standaard opt-in uit");

  const t = addTask(data, "Voicechat spraakpauze");
  t.plan = "Plan: voeg drempel toe";
  t.state = "overdracht";
  t.checkpointBranch = "council/voice-123";
  t.retryAfter = 10_000;
  data.selfWorkPaused = true;

  // Uitgeschakeld -> hervat niets.
  assert.equal(pickDueAutoResumeTask(data, 20_000), null);

  // Ingeschakeld maar afkoelperiode nog niet voorbij -> wacht netjes en toont aftelling.
  ar.enabled = true;
  assert.equal(pickDueAutoResumeTask(data, 5_000), null);
  assert.match(formatCooldownRemaining(10_000 + 120_000, 10_000), /~2 min/);

  // Afkoelperiode voorbij -> hervat direct vanaf checkpoint!
  const resumed = pickDueAutoResumeTask(data, 10_000);
  assert.equal(resumed.id, t.id);
  assert.equal(t.state, "goedgekeurd");
  assert.equal(t.checkpointBranch, "council/voice-123");
  assert.equal(t.autoRetryCount, 1);
  assert.equal(data.selfWorkPaused, false);

  // Respecteert maxRetries zodat kapotte credentials nooit oneindig herhalen.
  t.state = "overdracht";
  t.retryAfter = 10_000;
  t.autoRetryCount = ar.maxRetries;
  assert.equal(pickDueAutoResumeTask(data, 20_000), null);
});

test("zelfverbeteringsvoorstel: bulkgoedkeuring slaat voorstellen over", () => {
  const data = {};
  const proposal = enqueueSelfImprovementProposal(data);
  proposal.state = "wacht";
  proposal.plan = "Plan dat eerst afzonderlijk moet worden nagekeken";
  const ordinary = addTask(data, "Gewone onderhoudstaak");
  ordinary.state = "wacht";
  ordinary.plan = "Klein onderhoudsplan";
  assert.equal(approveAllPlannedTasks(data), 1);
  assert.equal(ordinary.state, "goedgekeurd");
  assert.equal(proposal.state, "wacht");
});

test("zelfverbeteringsvoorstel: cloudmodel plant eerst en voert pas na goedkeuring uit", async () => {
  const data = {};
  const task = enqueueSelfImprovementProposal(data);
  const seen = [];
  const invoke = async (cmd, payload) => {
    if (cmd === "self_status") return { git: true, gh: true, gh_authenticated: true, repo_write_access: true, claude: false, gemini: false };
    if (cmd === "self_prepare") return "ok";
    if (cmd === "self_work") {
      seen.push(payload);
      return payload.mode === "plan"
        ? "Plan: pas `app/src/example.js` aan en voeg een regressietest toe."
        : "Uitgevoerd door: Ollama / qwen2.5-coder\nPull request: https://github.com/BigD2920/the-council/pull/130";
    }
    return "ok";
  };
  const ctx = { getData: () => data, rt: { preferredCloud: "ollama|qwen2.5-coder" }, invoke, save() {}, addLog() {}, rerender() {} };
  await processTasks(ctx);
  assert.equal(task.state, "wacht");
  assert.equal(task.cloudProvider, "ollama");
  assert.equal(task.cloudModel, "qwen2.5-coder");
  assert.equal(seen[0].cloudProvider, "ollama");
  assert.equal(seen[0].mode, "plan");

  task.state = "goedgekeurd";
  await processTasks(ctx);
  assert.equal(task.state, "klaar");
  assert.equal(seen[1].cloudProvider, "ollama");
  assert.equal(seen[1].cloudModel, "qwen2.5-coder");
  assert.equal(seen[1].mode, "uitvoeren");
});

test("zelfwerk: cloudmodel wordt geblokkeerd als expliciete bevestiging ontbreekt", async () => {
  const data = {};
  const task = enqueueSelfImprovementProposal(data);
  const oldConfirm = globalThis.confirm;
  try {
    globalThis.confirm = undefined;
    const invoke = async cmd => {
      if (cmd === "self_status") return { git: true, gh: true, gh_authenticated: true, repo_write_access: true, claude: false, gemini: false };
      if (cmd === "self_prepare") return "ok";
      throw new Error("Cloud call should not happen without consent");
    };
    await processTasks({
      getData: () => data,
      rt: { preferredCloud: "groq|llama-3.3-70b-versatile" },
      invoke, save() {}, addLog() {}, rerender() {},
    });
    assert.equal(task.state, "fout");
    assert.match(task.error, /expliciete bevestiging/i);
  } finally {
    if (oldConfirm === undefined) delete globalThis.confirm;
    else globalThis.confirm = oldConfirm;
  }
});

test("zelfwerk: gratis Ollama-model kan werken zonder Claude/Gemini CLI", () => {
  const card = selfWorkCard({
    status: {
      git: true,
      gh: true,
      gh_authenticated: true,
      repo_write_access: true,
      cloned: true,
      claude: false,
      gemini: false,
      blockers: ["Geen lokale AI-CLI gevonden → installeer Claude Code of Gemini CLI"],
    },
    cloudOptions: [{ value: "ollama|qwen2.5-coder:7b", label: "Ollama lokaal · qwen2.5-coder:7b" }],
    preferredCloud: "ollama|qwen2.5-coder:7b",
    plan: "Plan: verbeter de repo",
  }, s => String(s));
  assert.match(card, /id="sw-cloud-model"/);
  assert.match(card, /Ollama lokaal/);
  assert.match(card, /klaar voor gratis zelfwerk/);
  assert.doesNotMatch(card, /Geen lokale AI-CLI gevonden/);
  assert.match(card, /id="sw-run"[^>]*>2\. Goedkeuren/s);
});


test("zelfwerk: eigenaarstoestemming faalt gesloten als native dialoog ontbreekt", async () => {
  await assert.rejects(
    () => requireOwnerConfirmation("cloud delen?", null),
    /Veiligheidsbevestiging is niet beschikbaar/
  );
});

test("zelfwerk: native dialoog weigeren en goedkeuren wordt correct verwerkt", async () => {
  const calls = [];
  const deny = await requireOwnerConfirmation("cloud delen?", async (message, options) => {
    calls.push({ message, options });
    return false;
  });
  const approve = await requireOwnerConfirmation("cloud delen?", async () => true);
  assert.equal(deny, false);
  assert.equal(approve, true);
  assert.equal(calls[0].message, "cloud delen?");
  assert.deepEqual(calls[0].options, { title: "The Council", kind: "warning" });
});

test("zelfwerk: dialoogfout blokkeert verzending en uitvoering", async () => {
  await assert.rejects(
    () => requireOwnerConfirmation("cloud delen?", async () => { throw new Error("plugin unavailable"); }),
    /Het bevestigingsvenster kon niet worden getoond/
  );
});

import { ensureContinuousSelfWork, pickNextBackgroundWork } from "../src/selfwork-ui.js";

test("nonstop achtergrond-zelfbouw: opt-in, plant veilig zonder auto-goedkeuring, respecteert interval en maxPendingPlans", () => {
  const data = {};
  const cfg = ensureContinuousSelfWork(data);
  assert.equal(cfg.enabled, false, "nonstop zelfbouw is standaard opt-in uit");
  assert.equal(pickNextBackgroundWork(data, 100_000), null, "uitgeschakeld plant niets");

  // Aanzetten voor specifiek spoor (app-studio heeft 4 stappen).
  cfg.enabled = true;
  cfg.trackId = "app-studio";
  cfg.intervalMin = 15;
  cfg.maxPendingPlans = 2;

  // Gepauzeerde takenrij mag niets inplannen.
  data.selfWorkPaused = true;
  assert.equal(pickNextBackgroundWork(data, 100_000), null);
  data.selfWorkPaused = false;

  // Eerste achtergrondstap wordt als read-only plan ('nieuw') toegevoegd — nooit automatisch goedgekeurd!
  const first = pickNextBackgroundWork(data, 100_000);
  assert.ok(first);
  assert.equal(first.source, "app-studio");
  assert.equal(first.task.state, "nieuw");
  assert.match(first.task.text, /App Studio stap 1\/4/);

  // Zolang een taak actief ('nieuw'/'plannen'/'bezig') is, wordt er geen tweede bijgezet.
  assert.equal(pickNextBackgroundWork(data, 2_000_000), null);

  // Stap 1 wacht op goedkeuring, maar binnen interval (15 min) nog niet opnieuw plannen.
  first.task.state = "wacht";
  first.task.plan = "Plan voor stap 1";
  assert.equal(pickNextBackgroundWork(data, 100_000 + 5 * 60_000), null);

  // Na interval wordt stap 2 ingepland.
  const second = pickNextBackgroundWork(data, 100_000 + 16 * 60_000);
  assert.ok(second);
  assert.match(second.task.text, /App Studio stap 2\/4/);
  assert.equal(second.task.state, "nieuw");

  // Met 2 plannen op 'wacht' is maxPendingPlans=2 bereikt -> wacht eerst op eigenaar.
  second.task.state = "wacht";
  second.task.plan = "Plan voor stap 2";
  assert.equal(pickNextBackgroundWork(data, 100_000 + 40 * 60_000), null);

  // Zodra alle 4 spoorstappen klaar zijn, valt nonstop veilig terug op één zelfverbeteringsvoorstel.
  first.task.state = "klaar";
  second.task.state = "klaar";
  const track = SELFWORK_TRACKS.find(t => t.id === "app-studio");
  addTask(data, track.steps[2], { track: "app-studio" }).state = "klaar";
  addTask(data, track.steps[3], { track: "app-studio" }).state = "klaar";
  const proposalPick = pickNextBackgroundWork(data, 100_000 + 60 * 60_000);
  assert.ok(proposalPick);
  assert.equal(proposalPick.source, "self-improvement-proposal");
  assert.equal(proposalPick.task.state, "nieuw");

  // UI toont 1-klik knop en nonstop-badge.
  const html = tasksPanel(data, {}, s => String(s));
  assert.match(html, /id="tk-continuous-toggle"/);
  assert.match(html, /id="tk-continuous-track"/);
  assert.match(html, /id="tk-continuous-idle"/);
  assert.match(html, /id="tk-continuous-min"/);
  assert.match(html, /🔁 nonstop/);
});

import {
  markChatActivity,
  isChatIdle,
  parsePeerReviewVerdict,
  evaluatePeerReviewGate,
  runCouncilPeerReview,
} from "../src/selfwork-ui.js";

test("Chat-voorrang (idle-detectie) en strenge peer-review poort ('iedereen controleert iedereen')", async () => {
  const data = {};
  const cfg = ensureContinuousSelfWork(data);
  cfg.enabled = true;
  cfg.idleAfterMin = 2;

  // Actieve chat of recente chat binnen 2 min -> Chat krijgt 100% voorrang, geen nieuwe achtergrondtaak.
  markChatActivity(data, 1_000_000);
  assert.equal(isChatIdle(data, { chatBusy: true, now: 1_500_000 }), false);
  assert.equal(isChatIdle(data, { chatBusy: false, now: 1_060_000 }), false);
  assert.equal(pickNextBackgroundWork(data, 1_060_000, { chatBusy: false }), null);

  // Zodra Chat >= 2 min stil is, start de Council direct zelfverbetering.
  assert.equal(isChatIdle(data, { chatBusy: false, now: 1_120_000 }), true);
  const picked = pickNextBackgroundWork(data, 1_120_000, { chatBusy: false });
  assert.ok(picked);
  assert.equal(picked.task.state, "nieuw");

  // Fail-closed verdict parser: onduidelijke tekst -> AANPASSEN (nooit stilzwijgend goedgekeurd).
  assert.equal(parsePeerReviewVerdict("Ziet er prima uit denk ik").verdict, "AANPASSEN");
  const secFail = parsePeerReviewVerdict("VERDICT: AANPASSEN\nDit raakt updater.rs en persoonlijke gegevens!");
  assert.equal(secFail.blockingSecurity, true);

  // A positive verdict must not hide a security warning in the review body.
  for (const warning of [
    "updater.rs",
    "secret_store.rs",
    "persoonlijke gegevens",
    "prompt injection",
    "security concern: credentials could leak",
    "personal data exposure",
    "authentication bypass",
    "remote code execution",
    "vulnerability in token handling",
  ]) {
    const parsed = parsePeerReviewVerdict(`VERDICT: GOEDGEKEURD\nThis plan contains a risk: ${warning}.`);
    assert.equal(parsed.verdict, "GOEDGEKEURD");
    assert.equal(parsed.blockingSecurity, true, `security warning must block even with GOEDGEKEURD: ${warning}`);
  }
  const unsafeApprovalGate = evaluatePeerReviewGate([
    { reviewerId: "reviewer-a", verdict: "GOEDGEKEURD", blockingSecurity: true, notes: "updater.rs" },
    { reviewerId: "reviewer-b", verdict: "GOEDGEKEURD", blockingSecurity: false, notes: "ok" },
  ]);
  assert.equal(unsafeApprovalGate.passed, false);
  assert.equal(unsafeApprovalGate.status, "rejected");


  // 1 reviewer die 2 keer stemt haalt de 2-reviewer poort niet.
  const dupGate = evaluatePeerReviewGate([
    { reviewerId: "groq|a", verdict: "GOEDGEKEURD", notes: "ok" },
    { reviewerId: "groq|a", verdict: "GOEDGEKEURD", notes: "ok" },
  ], { minReviewers: 2, minApprovals: 2 });
  assert.equal(dupGate.passed, false);
  assert.equal(dupGate.status, "pending");

  // A duplicate identity cannot erase its own earlier rejection with a later approval.
  const conflictingDuplicateGate = evaluatePeerReviewGate([
    { reviewerId: "groq|same-reviewer", verdict: "AFGEWEZEN", blockingSecurity: false, notes: "eerste oordeel: risico" },
    { reviewerId: "groq|same-reviewer", verdict: "GOEDGEKEURD", blockingSecurity: false, notes: "tweede oordeel: toch akkoord" },
    { reviewerId: "mistral|independent", verdict: "GOEDGEKEURD", blockingSecurity: false, notes: "onafhankelijk akkoord" },
  ]);
  assert.equal(conflictingDuplicateGate.passed, false);
  assert.equal(conflictingDuplicateGate.status, "rejected");
  assert.equal(conflictingDuplicateGate.rejections, 1);

  // A blocker from any duplicate submission must remain attached to that reviewer.
  const duplicateBlockerGate = evaluatePeerReviewGate([
    { reviewerId: "groq|same-reviewer", verdict: "GOEDGEKEURD", blockingSecurity: true, notes: "prompt injection" },
    { reviewerId: "groq|same-reviewer", verdict: "GOEDGEKEURD", blockingSecurity: false, notes: "later clean vote" },
    { reviewerId: "mistral|independent", verdict: "GOEDGEKEURD", blockingSecurity: false, notes: "ok" },
  ]);
  assert.equal(duplicateBlockerGate.passed, false);
  assert.equal(duplicateBlockerGate.status, "rejected");
  assert.equal(duplicateBlockerGate.blockingIssues.length, 1);

  // Volledige sequentiële kruiscontrole: reviewer 2 ziet en controleert ook reviewer 1!
  const task = picked.task;
  task.plan = "Plan: verbeter `app/src/voice.js` met unit tests in `app/tests/screen-voice.test.js`.";
  task.state = "wacht";
  const seenPrompts = [];
  const res = await runCouncilPeerReview({
    task,
    reviewers: [
      { id: "mistral|mistral-small", label: "Mistral Small", bloc: "Europa" },
      { id: "groq|qwen3-32b", label: "Qwen3 32B", bloc: "Azië" },
      { id: "gemini|gemini-2.5-flash", label: "Gemini Flash", bloc: "Amerika's" },
    ],
    ask: async (rev, prompt) => {
      seenPrompts.push({ id: rev.id, prompt });
      return `VERDICT: GOEDGEKEURD\n- Bestanden en tests kloppen (${rev.label}).`;
    },
    minReviewers: 2,
    minApprovals: 2,
  });
  assert.equal(res.gate.passed, true);
  assert.equal(res.gate.approvals, 3);
  assert.match(seenPrompts[1].prompt, /Mistral Small/, "tweede reviewer controleert ook eerste reviewer");
  assert.match(seenPrompts[2].prompt, /Qwen3 32B/, "derde reviewer controleert ook eerdere reviewers");

  // UI toont peer-review badge en reviewer-details.
  const html = tasksPanel(data, {}, s => String(s));
  assert.match(html, /Strenge peer-review geslaagd/);
  assert.match(html, /Mistral Small/);

  // Bij afwijzing door zelfs 1 reviewer blokkeert de controlepoort én slaat bulkgoedkeuring de taak over!
  const riskyTask = addTask(data, "Risicovolle wijziging");
  riskyTask.plan = "Plan: pas `app/src-tauri/src/updater.rs` aan.";
  riskyTask.state = "wacht";
  await runCouncilPeerReview({
    task: riskyTask,
    reviewers: [
      { id: "mistral|a", label: "Mistral", bloc: "Europa" },
      { id: "groq|b", label: "Qwen", bloc: "Azië" },
    ],
    ask: async (rev) => rev.id === "mistral|a"
      ? "VERDICT: GOEDGEKEURD\n- Lijkt goed."
      : "VERDICT: AFGEWEZEN\n- Verboden pad updater.rs mag nooit door zelfwerk worden aangepast!",
  });
  assert.equal(riskyTask.peerReviewGate.passed, false);
  assert.equal(riskyTask.peerReviewGate.status, "rejected");

  const approvedCount = approveAllPlannedTasks(data);
  assert.equal(approvedCount, 1, "alleen de peer-review-geslaagde taak mag mee met bulkgoedkeuring");
  assert.equal(task.state, "goedgekeurd");
  assert.equal(riskyTask.state, "wacht", "afgewezen taak blijft geblokkeerd");
});

import { resolveSelfWorkModel, clearFailedTasks, retryFailedTasks } from "../src/selfwork-ui.js";

test("selfwork 0s-crash fix: auto-selectie uit Council, standalone GSM-planning zonder Git/PC, pauze bij setup-fout en wis/herprobeer mislukte taken", async () => {
  // 1) Auto-selectie kiest automatisch Ollama of eerstvolgend Council-lid wanneer rt.preferredCloud leeg is.
  assert.equal(
    resolveSelfWorkModel({ preferences: { councilMembers: [{ provider: "groq", model: "llama-3.3-70b-versatile" }] } }, {}).choice,
    "groq|llama-3.3-70b-versatile"
  );
  assert.equal(
    resolveSelfWorkModel({ preferences: { localModel: "qwen3:8b", councilMembers: [{ provider: "groq", model: "llama-3.3-70b-versatile" }] } }, {}).choice,
    "ollama|qwen3:8b"
  );

  // 2) Standalone GSM/laptop zonder lokale Git (en zonder draaiende huis-pc): plant via cloud_chat na bevestiging!
  const gsmData = {
    preferences: { councilMembers: [{ provider: "groq", model: "llama-3.3-70b-versatile" }] },
  };
  const gsmTask = addTask(gsmData, "Voicechat stiltedetectie verbeteren");
  const called = [];
  await processTasks({
    getData: () => gsmData,
    rt: {},
    confirmFn: async () => true,
    invoke: async (cmd, payload) => {
      called.push(cmd);
      if (cmd === "self_status") return { git: false, gh: false, claude: false, gemini: false };
      if (cmd === "cloud_chat") return `Plan via ${payload.provider}/${payload.model}: voeg drempel toe in \`app/src/voice.js\`.`;
      throw new Error("Onverwachte aanroep: " + cmd);
    },
    save() {}, addLog() {}, rerender() {},
  });
  assert.equal(gsmTask.state, "wacht");
  assert.match(gsmTask.plan, /standalone zonder lokale Git/);
  assert.deepEqual(called, ["self_status", "cloud_chat"]);

  // 3) Zonder enig model of CLI: taak 1 faalt met heldere uitleg EN pauzeert de rij direct (voorkomt 30 rode mislukkingen in 0s!).
  const emptyData = {};
  const t1 = addTask(emptyData, "Eerste taak");
  const t2 = addTask(emptyData, "Tweede taak");
  await processTasks({
    getData: () => emptyData,
    rt: {},
    invoke: async () => ({ git: false, gh: false, claude: false, gemini: false }),
    save() {}, addLog() {}, rerender() {},
  });
  assert.equal(t1.state, "fout");
  assert.match(t1.error, /Geen AI-model gevonden/);
  assert.equal(t2.state, "nieuw", "tweede taak mag niet ook direct falen bij setup-blokkade");
  assert.equal(emptyData.selfWorkPaused, true);

  // 4) UI toont Wis/Herprobeer knoppen en helpers werken schoon.
  const panelHtml = tasksPanel(emptyData, {}, s => String(s));
  assert.match(panelHtml, /id="tk-retry-failed"/);
  assert.match(panelHtml, /id="tk-clear-failed"/);
  assert.equal(retryFailedTasks(emptyData), 1);
  assert.equal(t1.state, "nieuw");
  assert.equal(emptyData.selfWorkPaused, false);
  t1.state = "fout";
  assert.equal(clearFailedTasks(emptyData), 1);
  assert.equal(emptyData.selfTasks.length, 1);
});



