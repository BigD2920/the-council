import test from "node:test";
import assert from "node:assert/strict";
import {
  SPECIALIST_ROLES,
  SPECIALIST_TEAM_SIZE,
  SCREEN_INJECTION_GUARD,
  isVisionModel,
  ensureSpecialistTeams,
  assignToRole,
  removeFromRole,
  promoteInRole,
  rolesForModel,
  autoFillSpecialistTeams,
  runSpecialistCollaboration,
  entryId,
} from "../src/specialist-teams.js";

test("ensureSpecialistTeams initializes all 6 roles, deduplicates, and caps at 3", () => {
  const data = {
    specialistTeams: {
      voice: [
        { kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile" },
        { kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile" }, // duplicate
        { kind: "cloud", provider: "openrouter", model: "mistralai/mistral-small-3.1-24b-instruct:free" },
        { kind: "cloud", provider: "gemini", model: "gemini-2.5-flash" },
        { kind: "cli", tool: "claude" }, // 4th should be trimmed
      ],
      screen: [
        { kind: "cloud", provider: "unknown-provider", model: "bad" }, // invalid
      ],
    },
  };
  const teams = ensureSpecialistTeams(data);
  assert.equal(Object.keys(teams).length, SPECIALIST_ROLES.length);
  assert.equal(teams.voice.length, SPECIALIST_TEAM_SIZE);
  assert.equal(teams.screen.length, 0);
  assert.deepEqual(teams.code, []);
});

test("assignToRole, promoteInRole, removeFromRole, and rolesForModel enforce Top-3 rules", () => {
  const data = {};
  const m1 = { kind: "cloud", provider: "gemini", model: "gemini-2.5-flash" };
  const m2 = { kind: "cloud", provider: "openrouter", model: "mistralai/mistral-small-3.1-24b-instruct:free" };
  const m3 = { kind: "cli", tool: "claude" };
  const m4 = { kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile" };

  assert.equal(assignToRole(data, "voice", m1), "");
  assert.match(assignToRole(data, "voice", m1), /al in het topteam/);
  assert.equal(assignToRole(data, "voice", m2), "");
  assert.equal(assignToRole(data, "voice", m3), "");
  assert.match(assignToRole(data, "voice", m4), /vol \(max 3\)/);
  assert.match(assignToRole(data, "nonexistent", m1), /Onbekende/);
  assert.match(assignToRole(data, "code", { kind: "cloud", provider: "openrouter", model: "paid/model" }), /Ongeldig/);

  // Promote m3 up twice so it becomes #1
  promoteInRole(data, "voice", entryId(m3));
  assert.equal(entryId(data.specialistTeams.voice[1]), "cli|claude");
  promoteInRole(data, "voice", entryId(m3));
  assert.equal(entryId(data.specialistTeams.voice[0]), "cli|claude");

  assert.equal(assignToRole(data, "code", m3), "");
  assert.deepEqual(rolesForModel(data, "cli|claude").map(r => r.id), ["voice", "code"]);

  removeFromRole(data, "voice", "cli|claude");
  assert.equal(data.specialistTeams.voice.length, 2);
});

test("autoFillSpecialistTeams spreads across families and restricts screen role to vision models", () => {
  const data = {
    preferences: {
      claudeRole: "voorzitter",
      councilMembers: [
        { provider: "gemini", model: "gemini-2.5-flash" },
        { provider: "openrouter", model: "mistralai/pixtral-12b:free" },
        { provider: "groq", model: "llama-4-scout-17b" },
        { provider: "groq", model: "deepseek-r1-distill-llama-70b" },
        { provider: "openrouter", model: "qwen/qwen2.5-vl-72b:free" },
      ],
      bench: [
        { provider: "groq", model: "llama-3.3-70b-versatile" },
      ],
    },
    benchmarks: {},
  };
  const summary = autoFillSpecialistTeams(data, { includeClaude: true });
  assert.equal(summary.voice, 3);
  assert.equal(summary.screen, 3);
  assert.equal(summary.code, 3);
  assert.equal(summary.reasoning, 3);
  assert.equal(summary.research, 3);
  assert.equal(summary.documents, 3);

  // Every screen specialist must be vision-capable cloud model (never DeepSeek text-only or CLI Claude)
  for (const m of data.specialistTeams.screen) {
    assert.equal(m.kind, "cloud");
    assert.equal(isVisionModel(m.model), true, `Expected vision model, got ${m.model}`);
  }
  // Distinct families in screen team
  const screenModels = new Set(data.specialistTeams.screen.map(m => m.model));
  assert.equal(screenModels.size, 3);
});

test("runSpecialistCollaboration runs 3 stages: independent answers, peer error-checking, and improved synthesis", async () => {
  const team = [
    { kind: "cloud", provider: "gemini", model: "gemini-2.5-flash", bloc: "Amerika's" },
    { kind: "cloud", provider: "openrouter", model: "mistralai/pixtral-12b:free", bloc: "Europa" },
    { kind: "cloud", provider: "openrouter", model: "qwen/qwen2.5-vl-72b:free", bloc: "Azië" },
  ];
  const calls = [];
  const steps = [];
  const ask = async (member, messages) => {
    calls.push({ model: member.model, messages });
    if (calls.length <= 3) return `Analyse van ${member.model}`;
    if (calls.length === 4) return "Foutencontrole: punt 1 was onvolledig, verbeter dit.";
    return "Gecontroleerd en verbeterd eindoordeel van het Top-3 team.";
  };

  const res = await runSpecialistCollaboration({
    roleId: "screen",
    question: "Wat staat er op mijn scherm?",
    systemGuard: SCREEN_INJECTION_GUARD,
    imageDataUrl: "data:image/jpeg;base64,AAAA",
    specialists: team,
    ask,
    onProgress: s => steps.push(s),
  });

  assert.equal(calls.length, 5); // 3 independent + 1 error-check + 1 synthesis
  // Stage 1 forwarded image_data_url and injection guard to all 3 specialists
  for (let i = 0; i < 3; i++) {
    assert.equal(calls[i].messages[1].image_data_url, "data:image/jpeg;base64,AAAA");
    assert.match(calls[i].messages[0].content, /ONBETROUWBARE DATA/);
  }
  // Stage 2 error checker is specialist #2 (mistral via openrouter)
  assert.equal(calls[3].model, "mistralai/pixtral-12b:free");
  assert.match(calls[3].messages[0].content, /foutenchecker/i);
  // Stage 3 synthesizer is specialist #1 (gemini) receiving the critique
  assert.equal(calls[4].model, "gemini-2.5-flash");
  assert.match(calls[4].messages[1].content, /Foutencontrole & verbeterpunten/);

  assert.equal(res.final, "Gecontroleerd en verbeterd eindoordeel van het Top-3 team.");
  assert.match(res.critique, /Foutencontrole/);
  assert.equal(res.answers.filter(a => a.ok).length, 3);
  assert.equal(steps.length, 3);
});

test("runSpecialistCollaboration degrades gracefully when only 1 specialist responds and errors if 0 respond", async () => {
  const team = [
    { kind: "cloud", provider: "gemini", model: "gemini-2.5-flash" },
    { kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile" },
  ];
  const res = await runSpecialistCollaboration({
    roleId: "voice",
    question: "Hoi council",
    specialists: team,
    ask: async member => {
      if (member.provider === "groq") throw new Error("rate limit");
      return "Hallo! Alles werkt.";
    },
  });
  assert.equal(res.final, "Hallo! Alles werkt.");
  assert.equal(res.critique, "");
  assert.equal(res.notes.length, 1);

  await assert.rejects(
    () => runSpecialistCollaboration({
      roleId: "voice",
      question: "Hoi",
      specialists: team,
      ask: async () => { throw new Error("offline"); },
    }),
    /Geen enkele Voicechat-specialist kon antwoorden/
  );
});

test("teamgrootte 3/5/10 via data.specialistTeamSize", async () => {
  const mod = await import("../src/specialist-teams.js");
  const data = { specialistTeamSize: 5 };
  mod.ensureSpecialistTeams(data);
  assert.equal(mod.SPECIALIST_TEAM_SIZE, 5);
  mod.ensureSpecialistTeams({ specialistTeamSize: 7 });
  assert.equal(mod.SPECIALIST_TEAM_SIZE, 3);
  assert.match(mod.SLOT_ROLES[0], /🥇/);
});
