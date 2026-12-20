import test from "node:test";
import assert from "node:assert/strict";
import { recordActivity, activityPanel, councilStatus } from "../src/council-chat.js";

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

test("activity keeps one card per AI and a bounded timeline", () => {
  const s = { members: [], timeline: [] };
  recordActivity(s, "Groq A", "wacht", "Wacht");
  recordActivity(s, "Groq A", "bezig", "Denkt", "Azië");
  for (let i = 0; i < 40; i++) recordActivity(s, "X", "klaar", "k" + i);
  assert.equal(s.members.length, 2);
  assert.equal(s.members[0].state, "bezig");
  assert.equal(s.members[0].bloc, "Azië");
  assert.equal(s.timeline.length, 30);
});

test("panel escapes text and shows colours per state", () => {
  councilStatus.members = [{ label: "<b>x</b>", state: "fout", text: "<img onerror=1>", bloc: "Europa" }];
  councilStatus.timeline = [];
  const html = activityPanel(esc);
  assert.equal(/<img|<b>x/.test(html), false);
  assert.match(html, /st-error/);
  councilStatus.members = [];
});

test("panel toont een rustige lege toestand en de actieve pill", () => {
  councilStatus.members = [];
  councilStatus.timeline = [];
  councilStatus.text = "";
  councilStatus.running = false;
  assert.match(activityPanel(esc), /Stel een vraag in Council-ronde/);
  assert.match(activityPanel(esc), /Rust/);
  councilStatus.running = true;
  councilStatus.text = "Verbindingen controleren…";
  const active = activityPanel(esc);
  assert.match(active, /Bezig/);
  assert.match(active, /Verbindingen controleren/);
  councilStatus.running = false;
  councilStatus.text = "";
});

test("panel toont leden-kaarten en een tijdlijn", () => {
  councilStatus.members = [
    { label: "Groq", state: "klaar", text: "Klaar (1.2 s)", bloc: "Azië" },
    { label: "OpenRouter", state: "fout", text: "geen sleutel", bloc: "Europa" },
  ];
  councilStatus.timeline = [{ at: "21:00", label: "Groq · Azië", state: "klaar", text: "Klaar (1.2 s)" }];
  const html = activityPanel(esc);
  assert.match(html, /Groq/);
  assert.match(html, /OpenRouter/);
  assert.match(html, /Tijdlijn/);
  assert.match(html, /21:00/);
  councilStatus.members = [];
  councilStatus.timeline = [];
});

test("personalContext volgt de instelling Standaard delen", async () => {
  const { personalContext } = await import("../src/council-chat.js");
  const base = { profile: { name: "Big D", location: "Kalmthout", workExperience: "", education: "", skills: "C#", preferences: "", sharing: "relevant" }, memory: [{ category: "Werk", text: "zoekt job" }] };
  const rel = personalContext(base);
  assert.match(rel, /Big D/); assert.match(rel, /Kalmthout/); assert.match(rel, /zoekt job/);
  assert.equal(personalContext({ ...base, profile: { ...base.profile, sharing: "none" } }), "");
  const ask = { ...base, profile: { ...base.profile, sharing: "ask" } };
  assert.equal(personalContext(ask, () => false), "");
  assert.match(personalContext(ask, () => true), /Big D/);
  assert.equal(personalContext(ask), "");
  assert.equal(personalContext({ profile: { sharing: "relevant" }, memory: [] }), "");
});

test("buildLibraryContext geeft de vraag mee zodat bibliotheekcitaten echt in de Council-context komen", async () => {
  const { buildLibraryContext } = await import("../src/council-chat.js");
  const files = [
    { path: "notities/algemeen.md", text: "Welkom\nDit is een korte notitie over boodschappen.\nMelk en brood." },
    { path: "kapot.md", error: "onleesbaar" },
    { path: "audio/voice.md", text: "Titel\nLijn 2\nWhisper AI draait lokaal zonder cloudkosten.\nSlot" },
  ];

  // Vraag over Whisper: alleen het relevante citaat met bronregel, niet het hele bestand.
  const cited = buildLibraryContext(files, "Hoe werkt Whisper AI lokaal?");
  assert.match(cited, /\[Bron: audio\/voice\.md L\d+-L\d+\]/);
  assert.match(cited, /Whisper AI draait lokaal/);
  assert.equal(cited.includes("boodschappen"), false, "niet-relevant contextbestand hoort niet in het citaat");

  // Geen enkele treffer: eerlijke terugval op de volledige bestanden.
  const fallback = buildLibraryContext(files, "xyzzy");
  assert.match(fallback, /Bestanden uit de bibliotheek/);
  assert.match(fallback, /boodschappen/);
  assert.match(fallback, /Whisper AI draait lokaal/);
  assert.equal(fallback.includes("onleesbaar"), false, "bestanden met leesfout hebben geen tekst en worden overgeslagen");
});

test("councilSubmit onthoudt blijvende feiten ook na een Top-3-teamronde", async () => {
  const { councilSubmit } = await import("../src/council-chat.js");
  const model = "llama-3.3-70b-versatile";
  const data = {
    activeProjectId: "p1",
    chat: [{ role: "user", projectId: "p1", text: "Hallo", at: "" }],
    profile: { sharing: "relevant" },
    memory: [],
    preferences: {
      chatTeam: "code",
      claudeRole: "uit",
      autoRemember: true,
      councilMembers: [{ provider: "groq", model }],
      bench: [],
      contextFiles: [],
    },
    specialistTeams: { code: [{ kind: "cloud", provider: "groq", model }] },
    specialistTeamSize: 3,
  };
  let extractCalls = 0;
  const invoke = async (cmd, args = {}) => {
    if (cmd === "provider_list") return [{ id: "groq", label: "Groq", has_key: true }];
    if (cmd === "cli_status") return [{ tool: "claude", available: false }];
    if (cmd === "ollama_list_models") return [];
    if (cmd === "cloud_chat") {
      const sys = (args.messages || []).find(m => m.role === "system")?.content || "";
      if (sys.includes("hoogstens 3 nieuwe, blijvende feiten")) {
        extractCalls++;
        return "- Geeft de voorkeur aan een licht thema";
      }
      return "Dit is een geldig Nederlands antwoord met voldoende inhoud.";
    }
    throw new Error("onverwachte aanroep: " + cmd);
  };
  const reply = await councilSubmit({
    data, text: "Ik geef de voorkeur aan een licht thema voor de app.", invoke,
    runtime: { providers: [], cli: [], models: {} },
    activeProject: () => ({ name: "Testproject" }),
    logMessage: () => {},
    addLog: () => {},
    recordMetric: () => {},
    save: () => {},
    shell: () => {},
    setBusy: () => {},
  });
  assert.match(reply, /geldig Nederlands antwoord/);
  assert.equal(extractCalls, 1, "herinneringsronde moet ook na een Top-3-team draaien");
  assert.equal(data.memory.length, 1);
  assert.match(data.memory[0].text, /licht thema/i);

  assert.equal(data.memory[0].category, "Automatisch");
});

test("councilSubmit slaat geen feiten op als toestemming voor delen wordt geweigerd", async () => {
  const { councilSubmit } = await import("../src/council-chat.js");
  const previousConfirm = globalThis.confirm;
  globalThis.confirm = () => false;
  try {
    const model = "llama-3.3-70b-versatile";
    const data = {
      activeProjectId: "p1",
      chat: [{ role: "user", projectId: "p1", text: "Hallo", at: "" }],
      profile: { sharing: "ask" },
      memory: [],
      preferences: {
        chatTeam: "code", claudeRole: "uit", autoRemember: true,
        councilMembers: [{ provider: "groq", model }],
        bench: [], contextFiles: [],
      },
      specialistTeams: { code: [{ kind: "cloud", provider: "groq", model }] },
      specialistTeamSize: 3,
    };
    let extractionCalls = 0;
    const invoke = async (cmd, args = {}) => {
      if (cmd === "provider_list") return [{ id: "groq", label: "Groq", has_key: true }];
      if (cmd === "cli_status") return [{ tool: "claude", available: false }];
      if (cmd === "ollama_list_models") return [];
      if (cmd === "cloud_chat") {
        const sys = (args.messages || []).find(m => m.role === "system")?.content || "";
        if (sys.includes("hoogstens 3 nieuwe, blijvende feiten")) {
          extractionCalls++;
          return "- Privéfeit";
        }
        return "Dit is een geldig Nederlands antwoord met voldoende inhoud.";
      }
      throw new Error("onverwachte aanroep: " + cmd);
    };
    const reply = await councilSubmit({
      data, text: "Onthoud dit alleen als ik toestemming geef.", invoke,
      runtime: { providers: [], cli: [], models: {} },
      activeProject: () => ({ name: "Testproject" }),
      logMessage: () => {}, addLog: () => {}, recordMetric: () => {},
      save: () => {}, shell: () => {}, setBusy: () => {},
    });
    assert.match(reply, /geldig Nederlands antwoord/);
    assert.equal(extractionCalls, 0);
    assert.deepEqual(data.memory, []);
  } finally {
    if (previousConfirm === undefined) delete globalThis.confirm;
    else globalThis.confirm = previousConfirm;
  }
});

test("Top-3-team onthoudt feiten ook als raad en bank leeg zijn (review ChatGPT 17-12)", async () => {
  const { councilSubmit } = await import("../src/council-chat.js");
  const model = "llama-3.3-70b-versatile";
  const data = {
    activeProjectId: "p1",
    chat: [{ role: "user", projectId: "p1", text: "Hallo", at: "" }],
    profile: { sharing: "relevant" },
    memory: [],
    preferences: {
      chatTeam: "code",
      claudeRole: "uit",
      autoRemember: true,
      councilMembers: [],
      bench: [],
      contextFiles: [],
    },
    specialistTeams: { code: [{ kind: "cloud", provider: "groq", model }] },
    specialistTeamSize: 3,
  };
  let extractCalls = 0;
  const invoke = async (cmd, args = {}) => {
    if (cmd === "provider_list") return [{ id: "groq", label: "Groq", has_key: true }];
    if (cmd === "cli_status") return [{ tool: "claude", available: false }];
    if (cmd === "ollama_list_models") return [];
    if (cmd === "cloud_chat") {
      const sys = (args.messages || []).find(m => m.role === "system")?.content || "";
      if (sys.includes("hoogstens 3 nieuwe, blijvende feiten")) {
        extractCalls++;
        return "- Woont in Gent";
      }
      return "Dit is een geldig Nederlands antwoord met voldoende inhoud.";
    }
    throw new Error("onverwachte aanroep: " + cmd);
  };
  const reply = await councilSubmit({
    data, text: "Ik woon in Gent en wil dat onthouden.", invoke,
    runtime: { providers: [], cli: [], models: {} },
    activeProject: () => ({ name: "Testproject" }),
    logMessage: () => {},
    addLog: () => {},
    recordMetric: () => {},
    save: () => {},
    shell: () => {},
    setBusy: () => {},
  });
  assert.match(reply, /geldig Nederlands antwoord/);
  assert.equal(extractCalls, 1, "herinneringsronde moet een teamlid gebruiken als raad/bank leeg zijn");
  assert.equal(data.memory.length, 1);
  assert.match(data.memory[0].text, /Gent/i);
  assert.equal(data.memory[0].category, "Automatisch");
});
