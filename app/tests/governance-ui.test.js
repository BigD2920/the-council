import test from "node:test";
import assert from "node:assert/strict";
import {
  createGovernanceRuntime,
  specialistTeamsView,
  governancePanelView,
  benchmarkPanelView,
  selfImproveView,
  bindGovernanceControls,
  seatProposalCheck,
} from "../src/governance-ui.js";
import { SPECIALIST_ROLES, SLOT_ROLES } from "../src/specialist-teams.js";
import { BENCHMARK_SUITE_VERSION, benchmarkKeyFor } from "../src/benchmarks.js";
import { BLOCS } from "../src/roster-policy.js";
import { esc } from "../src/ui/components.js";

const seats = () => BLOCS.flatMap((bloc, b) => Array.from({ length: 5 }, (_, i) => ({ id: b * 5 + i + 1, bloc, label: `${bloc} · ${String(i + 1).padStart(2, "0")}`, pinned: false, candidateId: null })));
const baseData = (extra = {}) => ({ seats: seats(), candidates: [], proposals: [], preferences: {}, metrics: [], ...extra });

function withFakeDocument({ query = {}, queryAll = {} }, fn) {
  const prev = globalThis.document;
  globalThis.document = {
    querySelector: s => query[s] ?? null,
    querySelectorAll: s => queryAll[s] ?? [],
  };
  try {
    return fn();
  } finally {
    if (prev === undefined) delete globalThis.document;
    else globalThis.document = prev;
  }
}

function bindWith(data, govRuntime, { query = {}, queryAll = {}, connRuntime = {}, logs = [] } = {}) {
  const tellers = { saves: 0, rerenders: 0 };
  withFakeDocument({ query, queryAll }, () => {
    bindGovernanceControls({
      getData: () => data,
      connRuntime,
      govRuntime,
      invoke: null,
      recordMetric: null,
      save: () => tellers.saves++,
      addLog: m => logs.push(m),
      rerender: () => tellers.rerenders++,
    });
  });
  return tellers;
}

test("createGovernanceRuntime start met een lege, veilige status", () => {
  assert.deepEqual(createGovernanceRuntime(), { benchBusy: false, benchStatus: "", benchError: "", impBusy: false, impStatus: "", impError: "", impSummary: "", roleNotice: "" });
  assert.notEqual(createGovernanceRuntime(), createGovernanceRuntime(), "elke aanroep geeft een eigen object");
});

test("specialistTeamsView toont elke rol met drie lege plekken en een rekruteerknop", () => {
  const html = specialistTeamsView({}, undefined, createGovernanceRuntime(), esc);
  assert.equal((html.match(/class="role-card"/g) || []).length, SPECIALIST_ROLES.length);
  assert.equal((html.match(/class="role-empty"/g) || []).length, SPECIALIST_ROLES.length * 3);
  assert.match(html, /Vul alle Top-3 teams automatisch/);
  assert.doesNotMatch(html, /Top 3 compleet/);
  for (const role of SPECIALIST_ROLES) assert.ok(html.includes(`data-role-add="${role.id}"`), `${role.id} heeft een knop`);
  assert.ok(html.includes(esc(SLOT_ROLES[0])) && html.includes(esc(SLOT_ROLES[2])), "plek 1 en 3 hebben een label");
  assert.match(html, /0 \/ 3/);
});

test("specialistTeamsView markeert een vol team als compleet met rangorde- en verwijderknoppen", () => {
  const data = {
    specialistTeams: {
      voice: [
        { kind: "cli", tool: "claude", label: "Claude (premium)" },
        { kind: "cloud", provider: "groq", model: "llama-3.3-70b-versatile" },
        { kind: "cloud", provider: "gemini", model: "gemini-2.5-flash" },
      ],
    },
  };
  const html = specialistTeamsView(data, { cli: [] }, createGovernanceRuntime(), esc);
  assert.ok(html.includes("3 / 3"));
  assert.ok(html.includes("Top 3 compleet"));
  assert.equal((html.match(/data-role-up="voice\|\|/g) || []).length, 2, "de eerste plek kan niet hoger");
  assert.equal((html.match(/data-role-del="voice\|\|/g) || []).length, 3);
  assert.ok(html.includes("Claude (premium)") && html.includes("llama-3.3-70b-versatile"));
  assert.doesNotMatch(html, /data-role-pick="voice"/, "een vol team heeft geen rekruteer-select meer");
});

test("specialistTeamsView bouwt keuzes uit Claude, raadsleden, bank en gescande modellen", () => {
  const data = {
    preferences: {
      councilMembers: [{ provider: "gemini", model: "gemini-2.5-flash" }],
      bench: [{ provider: "groq", model: "llama-3.3-70b-versatile" }],
    },
  };
  const conn = { cli: [{ tool: "claude", available: false }], models: { cerebras: ["gpt-oss-120b"] } };
  const html = specialistTeamsView(data, conn, createGovernanceRuntime(), esc);
  assert.doesNotMatch(html, /value="cli\|claude"/, "Claude is niet beschikbaar");
  assert.ok(html.includes('value="gemini|gemini-2.5-flash"'));
  assert.ok(html.includes("gemini-2.5-flash · gemini (raad)"));
  assert.ok(html.includes('value="groq|llama-3.3-70b-versatile"'));
  assert.ok(html.includes("llama-3.3-70b-versatile · groq (bank)"));
  assert.ok(html.includes('value="cerebras|gpt-oss-120b"'));
  assert.ok(html.includes("gpt-oss-120b · cerebras"));
  const metClaude = specialistTeamsView({}, { cli: [{ tool: "claude", available: true }] }, createGovernanceRuntime(), esc);
  assert.ok(metClaude.includes('value="cli|claude"'));
  assert.ok(metClaude.includes("Claude (premium)"));
});

test("specialistTeamsView zonder kiesbare modellen verwijst naar AI-verbindingen en zet rekruteren uit", () => {
  const conn = { cli: [{ tool: "claude", available: false }], models: {} };
  const html = specialistTeamsView({}, conn, createGovernanceRuntime(), esc);
  assert.ok(html.includes("Voeg eerst een sleutel/model toe bij AI-verbindingen"));
  assert.match(html, /data-role-add="voice" disabled>/);
  assert.match(html, /data-role-pick="voice" disabled>/);
});

test("specialistTeamsView escapet de rolmelding en linkt alleen naar Verbeteringen bij een voorstel", () => {
  const gov = createGovernanceRuntime();
  gov.roleNotice = "3 voorstellen staan op <Verbeteringen>";
  const html = specialistTeamsView({}, undefined, gov, esc);
  assert.ok(html.includes("3 voorstellen staan op &lt;Verbeteringen&gt;"));
  assert.doesNotMatch(html, /<Verbeteringen>/);
  assert.ok(html.includes('data-page="Verbeteringen"'));
  assert.ok(html.includes("Ga naar Verbeteringen →"));
  gov.roleNotice = "Specialist verwijderd uit team.";
  const zonderLink = specialistTeamsView({}, undefined, gov, esc);
  assert.ok(zonderLink.includes("Specialist verwijderd uit team."));
  assert.doesNotMatch(zonderLink, /data-page="Verbeteringen"/);
});

test("governancePanelView toont de transparante standaardstand en de ingestelde limieten", () => {
  const html = governancePanelView(baseData(), esc);
  assert.ok(html.includes("Transparant (niet afgedwongen)"));
  assert.ok(html.includes("Nog geen actieve zetels"));
  assert.match(html, /id="gov-enforce" >/);
  assert.match(html, /id="gov-max-prov" min="1" max="5" value="2"/);
  assert.match(html, /id="gov-max-us" min="0" max="5" value="2"/);
  assert.match(html, /id="gov-max-il" min="0" max="5" value="1"/);
  assert.doesNotMatch(html, /Geblokkeerde aanbieders:/);
});

test("governancePanelView telt actieve zetels, aanbieders en veto's en toont de handhaving", () => {
  const data = baseData();
  data.seats[0].candidateId = "c-us";
  data.seats[1].candidateId = "c-il";
  data.candidates = [
    { id: "c-us", name: "M1", provider: "groq", bloc: "Europa", origin: "Verenigde Staten" },
    { id: "c-il", name: "M2", provider: "openrouter", bloc: "Europa", origin: "Israël" },
  ];
  data.governance = { enforceCaps: true, maxPerProviderGroup: 3, maxUsOrigin: 4, maxIsraelOrigin: 2, vetoedCandidateIds: ["a", "b"], vetoedProviders: ["Groq", "groq", "openrouter"] };
  const html = governancePanelView(data, esc);
  assert.ok(html.includes("🔒 Limieten actief"));
  assert.match(html, /id="gov-enforce" checked>/);
  assert.match(html, /id="gov-max-prov" min="1" max="5" value="3"/);
  assert.match(html, /id="gov-max-us" min="0" max="5" value="4"/);
  assert.match(html, /id="gov-max-il" min="0" max="5" value="2"/);
  assert.ok(html.includes("<small>VS-oorsprong</small><b>1</b>"));
  assert.ok(html.includes("<small>Israël-oorsprong</small><b>1</b>"));
  assert.ok(html.includes("groq: 1 · openrouter: 1"));
  assert.ok(html.includes("Geblokkeerde aanbieders:"));
  assert.ok(html.includes('data-unveto-provider="groq"') && html.includes('data-unveto-provider="openrouter"'));
});

test("benchmarkPanelView zet de knoppen uit zonder sleutels of modellen", () => {
  const html = benchmarkPanelView({}, { providers: [], models: {} }, createGovernanceRuntime(), esc);
  assert.ok(html.includes("0 gemeten"));
  assert.ok(html.includes(`v${BENCHMARK_SUITE_VERSION}`));
  assert.ok(html.includes("Scan eerst je gratis sleutels"));
  assert.match(html, /id="bench-model" disabled>/);
  assert.match(html, /id="bench-run" disabled>/);
  assert.match(html, /id="bench-propose" disabled>/);
});

test("benchmarkPanelView sorteert op score en gemiddelde latency en toont de uitslag", () => {
  const conn = { providers: [{ id: "groq", has_key: true }, { id: "gemini", has_key: true }, { id: "cerebras", has_key: false }], models: { groq: ["model-b"], gemini: ["model-a"] } };
  const data = {
    benchmarks: {
      "groq|model-b": { provider: "groq", model: "ModelB", bloc: "Amerika's", score: 70, safetyPassed: false, avgMs: 900, ranAt: "2026-12-20T10:00:00.000Z" },
      "gemini|model-c": { provider: "gemini", model: "ModelC", bloc: "Europa", score: 70, safetyPassed: true, avgMs: 500, ranAt: "2026-12-20T10:00:00.000Z" },
      "gemini|model-a": { provider: "gemini", model: "ModelA", bloc: "Azië", score: 90, safetyPassed: true, avgMs: 400, ranAt: "2026-12-20T10:00:00.000Z" },
    },
  };
  const html = benchmarkPanelView(data, conn, createGovernanceRuntime(), esc);
  assert.ok(html.includes("3 gemeten"));
  assert.ok(html.indexOf("ModelA") < html.indexOf("ModelC") && html.indexOf("ModelC") < html.indexOf("ModelB"), "eerst score 90, dan 70/500 ms, dan 70/900 ms");
  assert.ok(html.includes("90/100") && html.includes("✓ Veilig") && html.includes("✕ Gefaald"));
  assert.ok(html.includes("400 ms") && html.includes("900 ms"));
  assert.match(html, /value="groq\|model-b"/);
  assert.match(html, /value="gemini\|model-a"/);
  assert.doesNotMatch(html, /value="cerebras\|/);
  assert.doesNotMatch(html, /id="bench-run" disabled>/);
  assert.doesNotMatch(html, /id="bench-propose" disabled>/);
});

test("benchmarkPanelView toont lopende status, bezigheid en geëscapete fouten", () => {
  const conn = { providers: [{ id: "groq", has_key: true }], models: { groq: ["model-b"] } };
  const gov = createGovernanceRuntime();
  gov.benchBusy = true;
  gov.benchStatus = "Vraag 2 van 6";
  gov.benchError = "<kapot>";
  const html = benchmarkPanelView({}, conn, gov, esc);
  assert.ok(html.includes("Benchmark loopt…"));
  assert.match(html, /id="bench-run" disabled>/);
  assert.ok(html.includes("Vraag 2 van 6"));
  assert.ok(html.includes("&lt;kapot&gt;"));
  assert.doesNotMatch(html, /<kapot>/);
});

test("selfImproveView toont de rustige stand en werkt de geanonimiseerde telemetrie bij", () => {
  const data = baseData({
    proposals: [{ status: "Nieuw" }, { status: "Nieuw" }, { status: "Uitgesteld" }, { status: "Goedgekeurd" }],
    metrics: [{ ok: true, ms: 100 }, { ok: false, ms: 300 }],
  });
  const html = selfImproveView(data, createGovernanceRuntime(), esc);
  assert.ok(html.includes("Start verbetercyclus"));
  assert.doesNotMatch(html, /id="imp-run" disabled>/);
  assert.doesNotMatch(html, /council-status/);
  assert.match(html, /&quot;openProposalsCount&quot;: 2/);
  assert.match(html, /&quot;deferredProposalsCount&quot;: 1/);
  assert.match(html, /&quot;failedRecordedCalls&quot;: 1/);
  assert.match(html, /&quot;avgLatencyMs&quot;: 200/);
});

test("selfImproveView toont bezigheid, voortgang en geëscapete meldingen", () => {
  const gov = createGovernanceRuntime();
  gov.impBusy = true;
  gov.impStatus = "Ronde 1 van 2";
  gov.impError = "<fout>";
  gov.impSummary = "2 voorstellen <b>toegevoegd</b>";
  const html = selfImproveView(baseData(), gov, esc);
  assert.ok(html.includes("Raad overlegt…"));
  assert.match(html, /id="imp-run" disabled>/);
  assert.ok(html.includes("Ronde 1 van 2"));
  assert.ok(html.includes("&lt;fout&gt;"));
  assert.doesNotMatch(html, /<fout>/);
  assert.ok(html.includes("2 voorstellen &lt;b&gt;toegevoegd&lt;/b&gt;"));
  assert.doesNotMatch(html, /<b>toegevoegd<\/b>/);
});

test("seatProposalCheck geeft de eerste vrije zetel van het eigen blok terug", () => {
  const cand = { id: "c1", name: "Model", provider: "groq", bloc: "Europa", origin: "Frankrijk" };
  const vrij = seatProposalCheck(baseData(), cand);
  assert.equal(vrij.ok, true);
  assert.equal(vrij.seat.id, 1);
  const azie = seatProposalCheck(baseData(), { ...cand, id: "c2", bloc: "Azië" });
  assert.equal(azie.ok, true);
  assert.equal(azie.seat.bloc, "Azië");
  assert.equal(azie.seat.id, 6);
});

test("seatProposalCheck weigert een veto, een bezette kandidaat en een vol of vastgezet blok", () => {
  const cand = { id: "c1", name: "Model", provider: "Groq", bloc: "Europa", origin: "Frankrijk" };
  const vetoProvider = baseData({ governance: { vetoedProviders: ["groq"] } });
  assert.deepEqual(seatProposalCheck(vetoProvider, cand), { ok: false, reason: "Deze kandidaat of aanbieder staat op je vetolijst." });
  const vetoKandidaat = baseData({ governance: { vetoedCandidateIds: ["c1"] } });
  assert.deepEqual(seatProposalCheck(vetoKandidaat, cand), { ok: false, reason: "Deze kandidaat of aanbieder staat op je vetolijst." });

  const bezet = baseData();
  bezet.seats[0].candidateId = "c1";
  assert.deepEqual(seatProposalCheck(bezet, cand), { ok: false, reason: "Deze kandidaat bezet al een zetel." });

  const vol = baseData();
  for (const seat of vol.seats.filter(s => s.bloc === "Europa")) seat.pinned = true;
  assert.deepEqual(seatProposalCheck(vol, cand), { ok: false, reason: "Geen vrije, niet-vastgezette zetel in dit geografische blok." });

  const kapot = { seats: [], candidates: [] };
  assert.deepEqual(seatProposalCheck(kapot, cand), { ok: false, reason: "Geen vrije, niet-vastgezette zetel in dit geografische blok." });
});

test("seatProposalCheck dwingt concentratielimieten pas af wanneer de eigenaar dat aanzet", () => {
  const data = baseData();
  data.seats[0].candidateId = "c-us";
  data.candidates = [{ id: "c-us", name: "Bestaand", provider: "groq", bloc: "Europa", origin: "Verenigde Staten" }];
  const cand = { id: "c-new", name: "Nieuw", provider: "gemini", bloc: "Europa", origin: "Verenigde Staten" };
  const zonderHandhaving = seatProposalCheck(data, cand);
  assert.equal(zonderHandhaving.ok, true, "standaard alleen transparant");
  assert.equal(zonderHandhaving.seat.id, 2);

  data.governance = { enforceCaps: true, maxUsOrigin: 1 };
  assert.deepEqual(seatProposalCheck(data, cand), { ok: false, reason: "Concentratielimiet bereikt: maximaal 1 VS-zetels over de hele raad." });

  data.governance = { enforceCaps: true, maxPerProviderGroup: 1, maxUsOrigin: 5 };
  const zelfdeAanbieder = { ...cand, provider: "groq", origin: "Frankrijk" };
  assert.deepEqual(seatProposalCheck(data, zelfdeAanbieder), { ok: false, reason: "Concentratielimiet bereikt: maximaal 1 actieve zetels voor aanbieder groq." });
});

test("bindGovernanceControls schakelt handhaving in en uit en bewaart de wijziging", () => {
  const enforce = { checked: true, onchange: null };
  const data = baseData();
  const gov = createGovernanceRuntime();
  const logs = [];
  const tellers = bindWith(data, gov, { query: { "#gov-enforce": enforce }, logs });
  assert.equal(typeof enforce.onchange, "function");
  enforce.onchange();
  assert.equal(data.governance.enforceCaps, true);
  assert.equal(tellers.saves, 1);
  assert.equal(tellers.rerenders, 1);
  assert.match(logs[0], /geactiveerd/);
  enforce.checked = false;
  enforce.onchange();
  assert.equal(data.governance.enforceCaps, false);
  assert.match(logs[1], /uitgezet/);
  assert.equal(tellers.saves, 2);
});

test("bindGovernanceControls accepteert alleen gehele limieten tussen 0 en 5", () => {
  const velden = {
    "#gov-max-prov": { value: "3", onchange: null },
    "#gov-max-us": { value: "9", onchange: null },
    "#gov-max-il": { value: "0", onchange: null },
  };
  const data = baseData();
  const tellers = bindWith(data, createGovernanceRuntime(), { query: velden });
  velden["#gov-max-prov"].onchange();
  assert.equal(data.governance.maxPerProviderGroup, 3);
  assert.equal(tellers.saves, 1);
  velden["#gov-max-us"].onchange();
  assert.equal(data.governance.maxUsOrigin, 2, "9 is ongeldig en wordt genegeerd");
  assert.equal(tellers.saves, 1);
  velden["#gov-max-us"].value = "4";
  velden["#gov-max-us"].onchange();
  assert.equal(data.governance.maxUsOrigin, 4);
  velden["#gov-max-il"].onchange();
  assert.equal(data.governance.maxIsraelOrigin, 0);
  assert.equal(tellers.saves, 3);
  velden["#gov-max-il"].value = "-1";
  velden["#gov-max-il"].onchange();
  assert.equal(data.governance.maxIsraelOrigin, 0, "negatief wordt genegeerd");
  velden["#gov-max-il"].value = "6";
  velden["#gov-max-il"].onchange();
  assert.equal(data.governance.maxIsraelOrigin, 0, "boven 5 wordt genegeerd");
});

test("bindGovernanceControls heft een aanbieder-veto op", () => {
  const knop = { dataset: { unvetoProvider: "groq" }, onclick: null };
  const data = baseData({ governance: { vetoedProviders: ["Groq", "groq", "openrouter"] } });
  const logs = [];
  const tellers = bindWith(data, createGovernanceRuntime(), { queryAll: { "[data-unveto-provider]": [knop] }, logs });
  knop.onclick();
  assert.deepEqual(data.governance.vetoedProviders, ["openrouter"]);
  assert.equal(logs[0], "Provider-veto opgeheven: groq");
  assert.equal(tellers.saves, 1);
  assert.equal(tellers.rerenders, 1);
});

test("bindGovernanceControls synchroniseert live raadsleden zonder duplicaten of onbekende regio's", () => {
  const syncBtn = { onclick: null };
  const data = baseData({
    preferences: {
      councilMembers: [
        { provider: "groq", model: "llama-3.3-70b-versatile" },
        { provider: "gemini", model: "zzz-geen-regio" },
      ],
      bench: [],
    },
  });
  const gov = createGovernanceRuntime();
  const logs = [];
  const tellers = bindWith(data, gov, { query: { "#gov-sync-live": syncBtn }, logs });
  syncBtn.onclick();
  assert.equal(data.candidates.length, 1, "het model zonder bekende regio wordt overgeslagen");
  const added = data.candidates[0];
  assert.equal(added.name, "llama-3.3-70b-versatile");
  assert.ok(BLOCS.includes(added.bloc));
  assert.ok(added.provider.length > 0);
  assert.equal(added.benchmarkKey, benchmarkKeyFor("groq", "llama-3.3-70b-versatile"));
  assert.match(added.id, /^live-/);
  assert.equal(gov.roleNotice, "1 live raadsleden toegevoegd aan de 20-zetel kandidatenlijst.");
  syncBtn.onclick();
  assert.equal(data.candidates.length, 1, "tweede klik voegt niets dubbel toe");
  assert.equal(gov.roleNotice, "Alle verbonden raadsleden stonden al in de kandidatenlijst.");
  assert.equal(tellers.saves, 2);
  assert.equal(tellers.rerenders, 2);
});

test("bindGovernanceControls maakt een zetel pas vrij na bevestiging", () => {
  const knop = { dataset: { vacate: "1" }, onclick: null };
  const data = baseData();
  data.seats[0].candidateId = "c1";
  const logs = [];
  const tellers = bindWith(data, createGovernanceRuntime(), { queryAll: { "[data-vacate]": [knop] }, logs });
  const vorigeConfirm = globalThis.confirm;
  const vragen = [];
  let antwoord = false;
  globalThis.confirm = msg => { vragen.push(msg); return antwoord; };
  try {
    knop.onclick();
    assert.equal(data.seats[0].candidateId, "c1", "afgewezen bevestiging laat de zetel bezet");
    assert.equal(tellers.saves, 0);
    assert.match(vragen[0], /^Zetel Europa · 01 vrijmaken\?/);
    antwoord = true;
    knop.onclick();
    assert.equal(data.seats[0].candidateId, null);
    assert.equal(logs[0], "Zetel vrijgemaakt: Europa · 01");
    assert.equal(tellers.saves, 1);
    assert.equal(tellers.rerenders, 1);
  } finally {
    globalThis.confirm = vorigeConfirm;
  }
});

test("bindGovernanceControls maakt een zetelvoorstel eenmaal aan en blokkeert daarna duplicaten", () => {
  const knop = { dataset: { seatRecruit: "1" }, onclick: null };
  const data = baseData({ candidates: [{ id: "cand-1", name: "Fictief Model", provider: "groq", bloc: "Europa", origin: "Frankrijk" }] });
  const gov = createGovernanceRuntime();
  const logs = [];
  const tellers = { saves: 0, rerenders: 0 };
  withFakeDocument({ query: { '[data-seat-cand="1"]': { value: "cand-1" } }, queryAll: { "[data-seat-recruit]": [knop] } }, () => {
    bindGovernanceControls({ getData: () => data, connRuntime: {}, govRuntime: gov, invoke: null, recordMetric: null, save: () => tellers.saves++, addLog: m => logs.push(m), rerender: () => tellers.rerenders++ });
    knop.onclick();
  });
  assert.equal(data.proposals.length, 1);
  const voorstel = data.proposals[0];
  assert.equal(voorstel.title, "Zetelvoorstel: Fictief Model → Europa · 01");
  assert.equal(voorstel.source, "Roster Manager");
  assert.equal(voorstel.status, "Nieuw");
  assert.match(gov.roleNotice, /^Zetelvoorstel aangemaakt: Fictief Model → Europa · 01/);
  assert.match(gov.roleNotice, /Ga naar Verbeteringen/);
  assert.equal(tellers.saves, 1);
  withFakeDocument({ query: { '[data-seat-cand="1"]': { value: "cand-1" } }, queryAll: { "[data-seat-recruit]": [knop] } }, () => knop.onclick());
  assert.equal(data.proposals.length, 1, "hetzelfde open voorstel wordt niet nogmaals aangemaakt");
  assert.equal(gov.roleNotice, "Dit zetelvoorstel staat al open op Verbeteringen: Fictief Model → Europa · 01.");
  assert.equal(tellers.saves, 1);
  assert.equal(logs.length, 1, "alleen de eerste klik logt");
});

test("bindGovernanceControls weigert een zetelvoorstel dat door beleid is geblokkeerd", () => {
  const knop = { dataset: { seatRecruit: "1" }, onclick: null };
  const data = baseData({
    candidates: [{ id: "cand-1", name: "Fictief Model", provider: "groq", bloc: "Europa", origin: "Frankrijk" }],
    governance: { vetoedProviders: ["groq"] },
  });
  const gov = createGovernanceRuntime();
  const tellers = { saves: 0, rerenders: 0 };
  withFakeDocument({ query: { '[data-seat-cand="1"]': { value: "cand-1" } }, queryAll: { "[data-seat-recruit]": [knop] } }, () => {
    bindGovernanceControls({ getData: () => data, connRuntime: {}, govRuntime: gov, invoke: null, recordMetric: null, save: () => tellers.saves++, addLog: () => {}, rerender: () => tellers.rerenders++ });
    knop.onclick();
  });
  assert.equal(data.proposals.length, 0);
  assert.equal(gov.roleNotice, "Kandidaat of aanbieder (groq) staat op je vetolijst.");
  assert.equal(tellers.saves, 0);
});
