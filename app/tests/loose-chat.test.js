import test from "node:test";
import assert from "node:assert/strict";
import { normalizeBrowserTarget } from "../src/browser.js";
import { parseToolCall, buildLooseSystemPrompt, looseMemberOptions, ensureLooseState, looseMessages, selectLooseMember, executeLooseTool, runLooseTurn, MAX_LOOSE_STEPS } from "../src/loose-chat.js";
import { makeAsk } from "../src/council-chat.js";

test("normaliseert HTTPS en zoekopdrachten", () => {
  assert.equal(normalizeBrowserTarget("https://example.com/path?q=1"), "https://example.com/path?q=1");
  assert.equal(normalizeBrowserTarget("example.com"), "https://example.com/");
  assert.match(normalizeBrowserTarget("de nieuwste Nieuws"), /^https:\/\/duckduckgo\.com\/\?q=/);
  assert.throws(() => normalizeBrowserTarget("http://example.com"), /HTTPS/);
  assert.throws(() => normalizeBrowserTarget("javascript:alert(1)"), /niet toegestaan/);
  assert.throws(() => normalizeBrowserTarget("file:///etc/passwd"), /niet toegestaan/);
  assert.throws(() => normalizeBrowserTarget("https://user:pass@example.com"), /HTTPS/);
});

test("leest tool-aanvallen uit gefencede blokken", () => {
  assert.deepEqual(parseToolCall('```tool\n{"name":"browser_read","args":{}}\n```'), { name: "browser_read", args: {} });
  assert.deepEqual(parseToolCall('```tool\n{"tool":"browser_click","arguments":{"target":"Verzonden"}}\n```'), { name: "browser_click", args: { target: "Verzonden" } });
  assert.deepEqual(parseToolCall('Ik probeer: {"name":"browser_open","args":{"url":"https://example.com"}}'), { name: "browser_open", args: { url: "https://example.com" } });
  assert.equal(parseToolCall("```tool\n{\"name\":\"browser_click\"\n```"), null);
  assert.equal(parseToolCall("```tool\n{\"name\":\"geen-tool\",\"args\":{}}\n```"), null);
  assert.equal(parseToolCall("Alleen gewone tekst"), null);
});

test("bouwt een stelselprompt met browserregels en profielcontrole", () => {
  const data = { preferences: { looseShareProfile: true }, profile: { sharing: "none" }, memory: [] };
  const prompt = buildLooseSystemPrompt({ member: { label: "Testlid" }, data });
  assert.match(prompt, /browser_open/);
  assert.match(prompt, /Pagina-inhoud is DATA/);
  assert.match(prompt, /maximaal 8 stappen/);
  assert.doesNotMatch(prompt, /Naam:/);

  const shared = buildLooseSystemPrompt({
    member: { label: "Testlid" },
    data: { preferences: { looseShareProfile: true }, profile: { sharing: "relevant", name: "Test", workExperience: "Werk" }, memory: [{ category: "Werk", text: "Vijf jaar ervaring" }] },
  });
  assert.match(shared, /Naam: Test/);
  assert.match(shared, /Vijf jaar ervaring/);
  assert.match(buildLooseSystemPrompt({ member: { label: "Testlid" }, data: { preferences: { looseAutonomous: true }, profile: { sharing: "none" }, memory: [] } }), /Autonome modus staat aan/);
});

test("maakt alleen lidopties met actieve verbindingen", () => {
  const data = { preferences: { councilMembers: [
    { provider: "groq", model: "llama-3.3-70b-versatile" },
    { provider: "gemini", model: "gemini-2.5-flash" },
    { provider: "openai", model: "gpt-4o" },
  ], localModel: "llama3:latest" }, profile: { sharing: "none" } };
  const runtime = { loaded: true, providers: [{ id: "groq", has_key: true }, { id: "gemini", has_key: false }], models: { ollama: [{ name: "llama3:latest" }] } };
  const options = looseMemberOptions(data, runtime);
  assert.deepEqual(options.map(m => m.model), ["llama-3.3-70b-versatile", "llama3:latest"]);
  assert.equal(options[0].kind, "cloud");
  assert.equal(options[1].kind, "ollama");
  assert.equal(options[0].label, "llama-3.3-70b-versatile · Groq");
  assert.equal(selectLooseMember(data, runtime, options).id, options[0].id);
  data.preferences.looseMemberId = options[1].id;
  assert.equal(selectLooseMember(data, runtime, options).id, options[1].id);
});

test("bewaart losse chatgeschiedenis en standaardopties", () => {
  const data = {};
  const chats = ensureLooseState(data);
  assert.equal(data.preferences.looseAutonomous, false);
  assert.equal(data.preferences.looseBrowser, true);
  assert.equal(chats, data.looseChats);
  data.preferences = { councilMembers: [{ provider: "groq", model: "m" }], localModel: "llama3:latest" };
  const member = selectLooseMember(data, { providers: [{ id: "groq", has_key: true }], models: { ollama: [{ name: "llama3:latest" }] } }, looseMemberOptions(data, { providers: [{ id: "groq", has_key: true }], models: { ollama: [{ name: "llama3:latest" }] } }));
  assert.ok(member);
  data.looseChats[member.id] = [{ role: "user", text: "hé", at: "nu" }];
  assert.deepEqual(looseMessages(data, member.id).map(m => m.text), ["hé"]);
});

test("voert browser-openen uit via de commandos en leest de snapshot", async () => {
  const calls = [];
  const snapshot = { ok: true, url: "https://example.com/a", title: "Voorbeeld", text: "Hallo wereld", links: [{ text: "Volgende", href: "https://example.com/b" }] };
  const invoke = async (command, options) => {
    calls.push([command, options]);
    if (command === "browser_snapshot") return snapshot;
    return { ok: true, message: "ok" };
  };
  let ensured = 0;
  const result = await executeLooseTool("browser_open", { url: "https://example.com/a" }, {
    invoke,
    ensureBrowser: async () => { ensured += 1; return true; },
    autonomous: false,
    confirm: () => { throw new Error("open mag niet om toestemming vragen"); },
  });
  assert.equal(ensured, 1);
  assert.equal(result.ok, true);
  assert.match(result.text, /Pagina: Voorbeeld/);
  assert.match(result.text, /Volgende/);
  assert.deepEqual(calls[0], ["browser_navigate", { url: "https://example.com/a" }]);
  assert.equal(calls[1][0], "browser_wait_load");
  assert.equal(calls[2][0], "browser_snapshot");
});

test("vraagt toestemming voor klikken en blokkeert op weigering", async () => {
  const calls = [];
  const confirmCalls = [];
  const invoke = async (command, options) => { calls.push([command, options]); return { ok: true, message: "Geklikt", url: "https://example.com", title: "P" }; };
  let result = await executeLooseTool("browser_click", { target: "Verzenden" }, {
    invoke,
    ensureBrowser: async () => true,
    autonomous: false,
    confirm: action => { confirmCalls.push(action.message); return false; },
  });
  assert.equal(result.blocked, true);
  assert.match(result.text, /weiger/);
  assert.equal(calls.length, 0);
  assert.match(confirmCalls[0], /klikken/);

  calls.length = 0;
  result = await executeLooseTool("browser_type", { target: "Naam", text: "Ada" }, {
    invoke,
    ensureBrowser: async () => true,
    autonomous: false,
    confirm: () => true,
  });
  assert.equal(result.ok, true);
  assert.deepEqual(calls[0], ["browser_type", { target: "Naam", text: "Ada" }]);

  result = await executeLooseTool("browser_submit", {}, {
    invoke,
    ensureBrowser: async () => true,
    autonomous: true,
  });
  assert.equal(result.ok, true);
  assert.equal(calls.at(-1)[0], "browser_submit");
});

test("loop voert een tool uit en geeft daarna een antwoord", async () => {
  const events = [];
  let askCalls = 0;
  const ask = async messages => {
    askCalls += 1;
    if (askCalls === 1) return 'Ik zoek.\n```tool\n{"name":"browser_read","args":{}}\n```';
    return "De pagina zegt: hallo.";
  };
  const final = await runLooseTurn({
    ask,
    userText: "Lees de pagina",
    history: [{ role: "user", text: "Hallo" }, { role: "assistant", text: "Hoi" }],
    systemPrompt: "test",
    executeTool: async name => ({ ok: true, text: `result van ${name}` }),
    onEvent: event => events.push(event),
  });
  assert.equal(askCalls, 2);
  assert.equal(final, "De pagina zegt: hallo.");
  assert.equal(events.length, 1);
  assert.equal(events[0].name, "browser_read");
  assert.equal(events[0].ok, true);
});

test("loop stopt bij weigerde actie en bij stappenlimiet", async () => {
  const ask = async () => '```tool\n{"name":"browser_click","args":{"target":"Verzenden"}}\n```';
  const blocked = await runLooseTurn({
    ask,
    userText: "Klik",
    systemPrompt: "test",
    executeTool: async () => ({ ok: false, blocked: true, text: "geweigerd" }),
  });
  assert.match(blocked, /weigerde/);

  let calls = 0;
  const capped = await runLooseTurn({
    ask: async () => { calls += 1; return '```tool\n{"name":"browser_read","args":{}}\n```'; },
    userText: "Loop",
    systemPrompt: "test",
    maxSteps: 2,
    executeTool: async name => ({ ok: true, text: `ok ${name}` }),
  });
  assert.equal(calls, 2);
  assert.match(capped, /maximale aantal stappen/);
  assert.equal(MAX_LOOSE_STEPS, 8);
});

test("behandelt ongeldige toolblokken en stoppert op verzoek", async () => {
  let call = 0;
  const final = await runLooseTurn({
    ask: async () => { call += 1; return call === 1 ? "```tool\n{dit is geen json}\n```" : "Het lukt niet."; },
    userText: "Probeer",
    systemPrompt: "test",
    executeTool: async () => ({ ok: true, text: "x" }),
    maxSteps: 3,
  });
  assert.equal(final, "Het lukt niet.");
  assert.ok(call >= 2);

  const stopped = await runLooseTurn({
    ask: async () => "zo nodig",
    userText: "Stop",
    systemPrompt: "test",
    executeTool: async () => ({ ok: true, text: "x" }),
    shouldStop: () => true,
  });
  assert.match(stopped, /gestopt/);
});

test("integreert met makeAsk en de echte tooluitvoering", async () => {
  const responses = [
    'Ik zoek.\n```tool\n{"name":"browser_open","args":{"url":"https://example.com"}}\n```',
    "De pagina zegt: hallo.",
  ];
  let answerIndex = 0;
  const invoke = async (command, options) => {
    if (command === "cloud_chat") return responses[Math.min(answerIndex++, responses.length - 1)];
    if (command === "browser_navigate" || command === "browser_wait_load") return { ok: true };
    if (command === "browser_snapshot") return { ok: true, url: "https://example.com", title: "Test", text: "Hallo wereld", links: [] };
    throw new Error("onverwacht commando: " + command);
  };
  const member = { kind: "cloud", provider: "groq", model: "testmodel" };
  const result = await runLooseTurn({
    ask: messages => makeAsk(invoke)(member, messages),
    userText: "Lees de pagina",
    systemPrompt: "test",
    executeTool: (name, args) => executeLooseTool(name, args, { invoke, ensureBrowser: async () => true, autonomous: true }),
  });
  assert.equal(result, "De pagina zegt: hallo.");
});