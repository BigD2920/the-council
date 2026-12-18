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
  for (let i = 0; i < 25; i++) addMember(data, "openrouter", `x/m${i}:free`);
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

test("20 zetels: per vraag een deel, rotatie, bank valt in, zelfregeling", async () => {
  const { applyRoundHealth, benchMember } = await import("../src/council-round.js");
  const m = (provider, model) => ({ provider, model });
  const data = { preferences: { claudeRole: "uit", perRound: 3, councilMembers: [
    m("openrouter", "mistralai/a:free"), m("openrouter", "mistralai/b:free"), m("groq", "qwen/qwen3-32b"), m("groq", "moonshotai/kimi-k2-instruct"), m("groq", "llama-3.3-70b-versatile")],
    bench: [m("openrouter", "deepseek/deepseek-r1:free")] } };
  const keys = { groq: true, openrouter: true };
  let r = roundMembers(data, { keys });
  assert.equal(r.members.length, 3);
  assert.deepEqual(r.members.map(x => x.bloc).sort(), ["Amerika's", "Azië", "Europa"]);
  const first = r.members.map(x => x.model);
  applyRoundHealth(data, r.members.map(member => ({ member, ok: true, text: "ok" })));
  r = roundMembers(data, { keys });
  assert.notDeepEqual(r.members.map(x => x.model), first, "rotatie wisselt leden");
  // limiet: rust 15 min
  const now = Date.now();
  const notes = applyRoundHealth(data, [{ member: { kind: "cloud", provider: "groq", model: "qwen/qwen3-32b" }, ok: false, error: "Gratis limiet bereikt (429)" }], now);
  assert.match(notes[0], /rust 15 minuten/);
  data.preferences.perRound = 5;
  r = roundMembers(data, { keys, now: now + 1000 });
  assert.ok(!r.members.some(x => x.model === "qwen/qwen3-32b"));
  assert.equal(r.substitutes, 1);
  assert.ok(r.members.some(x => x.model === "deepseek/deepseek-r1:free" && x.substitute));
  // 404: naar de bank, vervanger uit dezelfde regio (Azië)
  const n2 = applyRoundHealth(data, [{ member: { kind: "cloud", provider: "groq", model: "moonshotai/kimi-k2-instruct" }, ok: false, error: "groq biedt dit model niet aan (404)" }], now);
  assert.match(n2[0], /deepseek-r1:free neemt de plaats in/);
  assert.ok(data.preferences.bench.some(x => x.model === "moonshotai/kimi-k2-instruct"));
  assert.equal(benchMember(data, "groq", "llama-3.3-70b-versatile"), "");
  assert.ok(!data.preferences.councilMembers.some(x => x.model === "llama-3.3-70b-versatile"));
});

test("404 zelfregeling vervangt nooit over geografische blokken heen", async () => {
  const { applyRoundHealth } = await import("../src/council-round.js");
  const data = {
    preferences: {
      claudeRole: "uit",
      councilMembers: [{ provider: "openrouter", model: "mistralai/mistral-small:free" }],
      bench: [{ provider: "groq", model: "llama-3.3-70b-versatile" }],
    },
  };
  const notes = applyRoundHealth(
    data,
    [{ member: { kind: "cloud", provider: "openrouter", model: "mistralai/mistral-small:free" }, ok: false, error: "404 model not found" }],
    Date.now(),
  );
  assert.equal(data.preferences.councilMembers.length, 0, "geen Amerikaanse invaller op een Europese zetel");
  assert.ok(data.preferences.bench.some(x => x.model === "llama-3.3-70b-versatile"));
  assert.match(notes[0], /blijft leeg/);
});

test("degraded state: half of members failing sets degraded flag and warning", async () => {
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)" };
  const ask = async (member, msgs) => {
    if (member.tool === "claude") throw "claude is down";
    if (member.model === "dead") throw "De gratis limiet van Groq is bereikt.";
    if (member.model === "also-dead") throw "OpenRouter quota uitgeput.";
    return "antwoord " + member.model;
  };
  const r = await runCouncilRound({
    question: "Vraag",
    members: [m("dead"), m("also-dead"), m("ok1"), m("ok2")],
    claudeChair: claude,
    ask,
  });
  assert.equal(r.degraded, true);
  assert.ok(r.notes.some(n => n.includes("WAARSCHUWING")), "degraded warning present: " + JSON.stringify(r.notes));
  assert.ok(r.final.includes("ok1") || r.final.includes("ok2"), "final answer from working member");
});

test("all chairs fail: first answer used with explicit unvetted warning", async () => {
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)" };
  const callCount = new Map();
  const ask = async (member, msgs) => {
    const n = (callCount.get(member) || 0) + 1;
    callCount.set(member, n);
    if (member.tool === "claude") throw "claude is down";
    if (member.model === "c" || member.model === "d") throw "rate limited";
    if (n === 1) return "antwoord van " + member.model;
    throw "stoel faalt";
  };
  const r = await runCouncilRound({
    question: "Vraag",
    members: [m("a"), m("b"), m("c"), m("d")],
    claudeChair: claude,
    ask,
  });
  assert.equal(r.degraded, true, "half of members failed → degraded");
  assert.ok(r.notes.some(n => n.includes("ONBEVESTIGD")), "unvetted warning present: " + JSON.stringify(r.notes));
  assert.equal(r.final, "antwoord van a", "fallback to first working answer");
});

test("no failures: degraded is false and no warning", async () => {
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)" };
  const ask = async (member, msgs) => "antwoord " + member.model;
  const r = await runCouncilRound({
    question: "Vraag",
    members: [m("a"), m("b")],
    claudeChair: claude,
    ask,
  });
  assert.equal(r.degraded, false);
  assert.ok(!r.notes.some(n => n.includes("WAARSCHUWING") || n.includes("ONBEVESTIGD")), "no degraded warnings when all succeed");
});

test("everyone failing: error includes degraded flag", async () => {
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)" };
  const ask = async () => { throw "alle providers down"; };
  try {
    await runCouncilRound({ question: "Vraag", members: [m("x")], claudeChair: claude, ask });
    assert.fail("moest falen");
  } catch (e) {
    assert.equal(e.degraded, true, "error should carry degraded flag");
    assert.ok(e.answers);
  }
});

test("incoherent answer (gibberish) is rejected and falls back to other members", async () => {
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)" };
  const ask = async (member, msgs) => {
    if (member.model === "gibberish") return "aaaaaaa bbbbbb cccccc"; // gibberish
    if (member.tool === "claude") return "eindantwoord van claude";
    return "antwoord van " + member.model;
  };
  const r = await runCouncilRound({
    question: "Leg uit waarom de hemel blauw is in detail.",
    members: [m("gibberish"), m("ok1"), m("ok2")],
    claudeChair: claude,
    ask,
  });
  assert.ok(r.final.includes("ok1") || r.final.includes("ok2") || r.final.includes("claude"), "final from working member or claude: " + r.final);
  assert.ok(r.notes.some(n => n.includes("geen antwoord") || n.includes("afgewezen")), "note about rejected answer: " + JSON.stringify(r.notes));
});

test("incoherent answer (repeated word) is rejected and not used as final", async () => {
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)" };
  const ask = async (member, msgs) => {
    if (member.model === "repeater") return "nee nee nee nee nee nee";
    if (member.tool === "claude") return "eindantwoord van claude";
    return "antwoord van " + member.model;
  };
  const r = await runCouncilRound({
    question: "Leg uit waarom de hemel blauw is in detail.",
    members: [m("repeater"), m("ok1")],
    claudeChair: claude,
    ask,
  });
  assert.ok(!r.final.includes("nee nee nee"), "repeated-word answer should not be in final: " + r.final);
});

test("incoherent answer (empty) is rejected and counted as failure", async () => {
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)" };
  const ask = async (member, msgs) => {
    if (member.model === "empty") return "";
    if (member.tool === "claude") return "eindantwoord van claude";
    return "antwoord van " + member.model;
  };
  const r = await runCouncilRound({
    question: "Wat is 2+2?",
    members: [m("empty"), m("ok1")],
    claudeChair: claude,
    ask,
  });
  assert.ok(r.final.includes("ok1") || r.final.includes("claude"), "final from working member: " + r.final);
});
