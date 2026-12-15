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

test("20 zetels: rotatie, bank valt in, zelfregeling en altijd volledige Council (20 leden)", async () => {
  const { applyRoundHealth, benchMember } = await import("../src/council-round.js");
  const m = (provider, model) => ({ provider, model });
  const data = { preferences: { claudeRole: "uit", perRound: 10, councilMembers: [
    m("openrouter", "mistralai/a:free"), m("openrouter", "mistralai/b:free"), m("groq", "qwen/qwen3-32b"), m("groq", "moonshotai/kimi-k2-instruct"), m("groq", "llama-3.3-70b-versatile")],
    bench: [m("openrouter", "deepseek/deepseek-r1:free")] } };
  const keys = { groq: true, openrouter: true };
  // Oude beperking (bv. 10) wordt automatisch naar alle 20 leden opgewaardeerd.
  assert.equal(ensureCouncilPrefs(data).perRound, 20);
  // Met optionele interne limit kunnen we rotatie over regio's blijven testen.
  let r = roundMembers(data, { keys, limit: 3 });
  assert.equal(r.members.length, 3);
  assert.deepEqual(r.members.map(x => x.bloc).sort(), ["Amerika's", "Azië", "Europa"]);
  const first = r.members.map(x => x.model);
  applyRoundHealth(data, r.members.map(member => ({ member, ok: true, text: "ok" })));
  r = roundMembers(data, { keys, limit: 3 });
  assert.notDeepEqual(r.members.map(x => x.model), first, "rotatie wisselt leden");
  // limiet: rust 15 min
  const now = Date.now();
  const notes = applyRoundHealth(data, [{ member: { kind: "cloud", provider: "groq", model: "qwen/qwen3-32b" }, ok: false, error: "Gratis limiet bereikt (429)" }], now);
  assert.match(notes[0], /rust 15 minuten/);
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

test("multi-wave reservebank-invallers, voorzitter-vangnet en foutdiagnose", async () => {
  const { summarizeRoundFailures } = await import("../src/council-round.js");

  // Wave 1 invaller (gemini) faalt ook op 429 → Wave 2 invaller (mistral) neemt alsnog over!
  const asked = [];
  const r1 = await runCouncilRound({
    question: "Leg MCP kort uit",
    members: [m("a", "groq")],
    benchPool: [m("b", "gemini"), m("c", "mistral")],
    ask: async (member) => {
      asked.push(`${member.provider}|${member.model}`);
      if (member.provider === "groq" || member.provider === "gemini") throw new Error("429 rate limit");
      return "MCP is een open standaard voor AI-tools.";
    },
  });
  assert.deepEqual(asked, ["groq|a", "gemini|b", "mistral|c"]);
  assert.match(r1.final, /MCP/);
  assert.ok(r1.notes.some(n => n.includes("invaller")));

  // Standaard (allowChairFallback = false): als alle gratis leden + bank falen, verbruikt Claude géén limiet en faalt de ronde eerlijk
  const claude = { kind: "cli", tool: "claude", label: "Claude (premium)" };
  let claudeCalled = 0;
  await assert.rejects(
    runCouncilRound({
      question: "Noodvraag",
      members: [m("a", "groq")],
      benchPool: [m("b", "gemini")],
      claudeChair: claude,
      ask: async (member) => {
        if (member.kind === "cli") { claudeCalled++; return "Mag niet automatisch vuren"; }
        throw new Error("429 quota exceeded");
      },
    }),
    /Geen enkel raadslid[\s\S]*429/
  );
  assert.equal(claudeCalled, 0, "Claude-voorzitter mag standaard niet automatisch worden aangesproken zonder opt-in");

  // Alleen bij expliciete opt-in (allowChairFallback: true) vangt claudeChair de vraag op
  const r2 = await runCouncilRound({
    question: "Noodvraag",
    members: [m("a", "groq")],
    benchPool: [m("b", "gemini")],
    claudeChair: claude,
    allowChairFallback: true,
    ask: async (member) => {
      if (member.kind === "cli") return "Opgevangen door voorzitter.";
      throw new Error("429 quota exceeded");
    },
  });
  assert.equal(r2.final, "Opgevangen door voorzitter.");
  assert.ok(r2.notes.some(n => n.includes("voorzitter-vangnet ving het antwoord op")));

  // Gestructureerde foutdiagnose wanneer niemand antwoordt
  const diag = summarizeRoundFailures([
    { ok: false, error: "429 Too Many Requests" },
    { ok: false, error: "401 ongeldige sleutel" },
    { ok: false, error: "404 model not found" },
  ]);
  assert.equal(diag.counts.rateLimit, 1);
  assert.equal(diag.counts.auth, 1);
  assert.equal(diag.counts.notFound, 1);
  assert.match(diag.summary, /429/);
  assert.match(diag.summary, /API-sleutel/);
  assert.match(diag.summary, /404/);
});

test("volledige Council (20 leden per vraag) + strenge 2-critici kruiscontrole bij 4+ leden", async () => {
  const { PER_ROUND_OPTIONS } = await import("../src/council-round.js");
  assert.ok(PER_ROUND_OPTIONS.includes(20), "alle 20 leden moeten kiesbaar zijn");

  // Alle 20 leden kunnen in één ronde worden ingezet.
  const twenty = Array.from({ length: 20 }, (_, i) => ({ provider: i % 2 ? "groq" : "openrouter", model: i % 2 ? `llama-${i}` : `x/m${i}:free` }));
  const data = { preferences: { perRound: 20, claudeRole: "uit", councilMembers: twenty } };
  assert.equal(ensureCouncilPrefs(data).perRound, 20);
  const picked = roundMembers(data, { keys: { groq: true, openrouter: true } });
  assert.equal(picked.members.length, 20);

  // Zelfs met 20 enorme antwoorden blijft elke prompt onder de Rust 12.000-tekenlimiet.
  const huge = "a".repeat(30000);
  const twentyAnswers = Array.from({ length: 20 }, () => ({ text: huge }));
  for (const msgs of [critiqueMessages(huge, twentyAnswers), synthesisMessages(huge, twentyAnswers, huge, huge)]) {
    for (const msg of msgs) assert.ok(msg.content.length <= 12000, msg.role + " " + msg.content.length);
  }

  // Bij 4+ antwoorden voeren 2 onafhankelijke critici (bij voorkeur andere aanbieders) kruiscontrole uit.
  const r = await runCouncilRound({
    question: "Controleer dit ontwerp op fouten",
    members: [m("a", "groq"), m("b", "groq"), m("c", "mistral"), m("d", "gemini")],
    ask: async (member, msgs) => {
      if (msgs[0].content.includes("criticus")) return `Kritiek van ${member.provider}/${member.model}`;
      if (msgs[0].content.includes("voorzitter")) return `Eindantwoord door ${member.provider}/${member.model}`;
      return `Antwoord van ${member.provider}/${member.model}`;
    },
  });
  assert.equal(r.critics.length, 2, "twee onafhankelijke critici bij 4+ antwoorden");
  assert.notEqual(r.critics[0].provider, r.critics[1].provider, "tweede criticus bij voorkeur van andere aanbieder");
  assert.match(r.critique, /Peer-review 1/);
  assert.match(r.critique, /Peer-review 2/);
  assert.ok(r.notes.some(n => n.includes("Strenge teamwork-controle")));
});


