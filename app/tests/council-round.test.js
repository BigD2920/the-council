import test from "node:test";
import assert from "node:assert/strict";
import { ensureCouncilPrefs, addMember, removeMember, roundMembers, runCouncilRound, memberMessages, critiqueMessages, synthesisMessages, messagesToPrompt, MAX_MEMBERS } from "../src/council-round.js";

const m = (model, provider = "groq") => ({ kind: "cloud", provider, model });

test("prefs are normalised: invalid, paid and duplicate members dropped", () => {
  const data = { preferences: { councilMembers: [{ provider: "groq", model: "llama-3.3-70b-versatile" }, { provider: "groq", model: "llama-3.3-70b-versatile" }, { provider: "openrouter", model: "openai/gpt-4o" }, { provider: "evil", model: "x" }, null], claudeRole: "boss" } };
  const p = ensureCouncilPrefs(data);
  assert.equal(p.councilMembers.length, 1);
  assert.equal(p.claudeRole, "eindantwoord");
  assert.equal(p.chatMode, "council");
});

test("add/remove members with limits", () => {
  const data = {};
  assert.equal(addMember(data, "groq", "llama-3.3-70b-versatile"), "");
  assert.match(addMember(data, "groq", "llama-3.3-70b-versatile"), /al in je raad/);
  assert.match(addMember(data, "openrouter", "openai/gpt-4o"), /Ongeldig/);
  for (let i = 0; i < 10; i++) addMember(data, "openrouter", `x/m${i}:free`);
  assert.equal(data.preferences.councilMembers.length, MAX_MEMBERS);
  removeMember(data, "groq", "llama-3.3-70b-versatile");
  assert.equal(data.preferences.councilMembers.some(x => x.provider === "groq"), false);
});

test("round members respect keys and Claude role", () => {
  const data = { preferences: { councilMembers: [{ provider: "groq", model: "qwen/qwen3-32b" }, { provider: "gemini", model: "gemini-2.5-flash" }], claudeRole: "eindantwoord" } };
  let r = roundMembers(data, { keys: { groq: true }, claudeAvailable: true });
  assert.deepEqual(r.members.map(x => x.model), ["qwen/qwen3-32b"]);
  assert.equal(r.members[0].bloc, "Azië");
  assert.ok(r.claudeChair);
  data.preferences.claudeRole = "lid";
  r = roundMembers(data, { keys: { groq: true, gemini: true }, claudeAvailable: true });
  assert.equal(r.members.length, 3);
  data.preferences.claudeRole = "uit";
  r = roundMembers(data, { keys: { groq: true }, claudeAvailable: true });
  assert.equal(r.claudeChair, null);
  r = roundMembers({ preferences: { claudeRole: "eindantwoord" } }, { claudeAvailable: false });
  assert.equal(r.claudeChair, null);
});

test("every prompt message stays under the Rust 12,000 char limit", () => {
  const huge = "x".repeat(50000);
  const answers = Array.from({ length: 8 }, () => ({ text: huge }));
  for (const msgs of [memberMessages(huge, { context: huge, history: [{ role: "user", content: huge }] }), critiqueMessages(huge, answers), synthesisMessages(huge, answers, huge, huge)]) {
    for (const msg of msgs) assert.ok(msg.content.length <= 12000, msg.role + " " + msg.content.length);
    assert.ok(msgs.reduce((n, x) => n + x.content.length, 0) <= 48000);
  }
});

test("full round: answers, critique by a free member, Claude chairs", async () => {
  const calls = [];
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)" };
  const ask = async (member, msgs) => {
    const phase = msgs[0].content.includes("criticus") ? "critique" : msgs[0].content.includes("voorzitter") ? "final" : "answer";
    calls.push([member.model || member.tool, phase]);
    return `${phase} van ${member.model || member.tool}`;
  };
  const r = await runCouncilRound({ question: "Wat is 2+2?", members: [m("a"), m("b"), m("c")], claudeChair: claude, ask });
  assert.equal(r.final, "final van claude");
  assert.equal(r.critic.model, "a");
  assert.equal(calls.filter(c => c[0] === "claude").length, 1, "Claude only called once (saves usage)");
  assert.equal(calls.filter(c => c[1] === "answer").length, 3);
});

test("failures fall back: rate-limited members skipped, chair failure falls back", async () => {
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)" };
  const ask = async (member, msgs) => {
    if (member.model === "limited") throw "De gratis limiet van Groq is bereikt.";
    if (member.tool === "claude") throw "claude gaf een fout";
    return msgs[0].content.includes("voorzitter") ? "eind door " + member.model : "antwoord " + member.model;
  };
  const r = await runCouncilRound({ question: "Vraag", members: [m("limited"), m("ok1"), m("ok2")], claudeChair: claude, ask });
  assert.match(r.final, /^eind door ok/);
  assert.ok(r.notes.some(n => n.includes("geen antwoord")));
  assert.ok(r.notes.some(n => n.includes("Claude")));
});

test("no members at all, or everyone failing, gives a clear error", async () => {
  await assert.rejects(runCouncilRound({ question: "x", members: [], ask: async () => "" }), /nog geen leden/);
  await assert.rejects(runCouncilRound({ question: "x", members: [m("a")], ask: async () => { throw "429"; } }), /Geen enkel raadslid/);
  await assert.rejects(runCouncilRound({ question: "  ", members: [m("a")], ask: async () => "x" }), /Lege vraag/);
});

test("single member answer is returned directly without extra calls", async () => {
  let n = 0;
  const r = await runCouncilRound({ question: "x", members: [m("a")], ask: async () => { n++; return "enig antwoord"; } });
  assert.equal(r.final, "enig antwoord");
  assert.equal(n, 1);
});

test("only Claude (no free members) works", async () => {
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)" };
  const r = await runCouncilRound({ question: "x", members: [], claudeChair: claude, ask: async () => "claude zegt hallo" });
  assert.equal(r.final, "claude zegt hallo");
});

test("messagesToPrompt flattens for CLI tools", () => {
  const p = messagesToPrompt([{ role: "system", content: "S" }, { role: "user", content: "U" }]);
  assert.match(p, /INSTRUCTIES:\nS/);
  assert.match(p, /VRAAG:\nU/);
});

test("activity events: wait, busy, done/fout, critique and chair", async () => {
  const events = [];
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)", bloc: "Amerika's" };
  const ask = async (member, msgs) => { if (member.model === "bad") throw "429"; return "ok"; };
  await runCouncilRound({ question: "x", members: [m("a"), m("b"), m("bad")], claudeChair: claude, ask, onActivity: (label, state) => events.push(label.split(" · ")[0] + ":" + state) });
  for (const e of ["a:wacht", "a:bezig", "a:klaar", "bad:fout", "a:kritiek", "Claude (premium):voorzitter", "Claude (premium):klaar"]) assert.ok(events.includes(e), e);
});

test("a throwing activity callback never breaks the round", async () => {
  const r = await runCouncilRound({ question: "x", members: [m("a")], ask: async () => "ok", onActivity: () => { throw new Error("ui"); } });
  assert.equal(r.final, "ok");
});
