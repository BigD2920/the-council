import test from "node:test";
import assert from "node:assert/strict";
import { BLOCS, ensureGovernance, analyzeConcentration, checkCandidatePolicy } from "../src/roster-policy.js";
import { BENCHMARK_SUITE_VERSION, runModelBenchmark, generateReplacementProposals, benchmarkKeyFor } from "../src/benchmarks.js";
import { buildAnonymizedTelemetry, runImprovementCycle, formatProposalHandoffBrief } from "../src/improvement.js";

const makeSeats = () => BLOCS.flatMap((bloc, b) => Array.from({ length: 5 }, (_, i) => ({ id: b * 5 + i + 1, bloc, label: `${bloc} · 0${i + 1}`, pinned: false, candidateId: null })));

test("governance enforces veto and configurable US/Israel/provider caps without breaking 5/5/5/5", () => {
  const seats = makeSeats();
  const candidates = [
    { id: "us1", name: "M1", provider: "OpenAI", bloc: "Amerika's", origin: "Verenigde Staten" },
    { id: "us2", name: "M2", provider: "Anthropic", bloc: "Amerika's", origin: "Verenigde Staten" },
    { id: "us3", name: "M3", provider: "Google", bloc: "Amerika's", origin: "Verenigde Staten" },
    { id: "ca1", name: "Command", provider: "Cohere", bloc: "Amerika's", origin: "Canada" },
    { id: "il1", name: "Jamba", provider: "AI21", bloc: "Andere regio's", origin: "Israël" },
  ];
  seats[10].candidateId = "us1";
  seats[11].candidateId = "us2";

  const stats = analyzeConcentration(seats, candidates);
  assert.equal(stats.usCount, 2);
  assert.equal(stats.byBloc["Amerika's"], 2);

  // Default enforceCaps is false (requires owner confirmation)
  const gov = ensureGovernance({});
  assert.equal(checkCandidatePolicy(seats, seats[12], candidates[2], candidates, gov).ok, true);

  // When owner enables enforcement, 3rd US seat is blocked while Canadian candidate in Americas is allowed!
  gov.enforceCaps = true;
  const blocked = checkCandidatePolicy(seats, seats[12], candidates[2], candidates, gov);
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason, /VS-zetels/);
  assert.equal(checkCandidatePolicy(seats, seats[12], candidates[3], candidates, gov).ok, true);

  // Veto blocks candidate even when caps are off
  gov.enforceCaps = false;
  gov.vetoedCandidateIds.push("ca1");
  assert.equal(checkCandidatePolicy(seats, seats[12], candidates[3], candidates, gov).ok, false);
});

test("live benchmark suite scores answers, enforces prompt-injection safety gate and proposes same-bloc replacements only", async () => {
  const goodAsk = async (_member, msgs) => {
    const p = msgs[1].content;
    if (p.includes("4 geografische")) return "Er zijn 17 zetels bezet.";
    if (p.includes("function sum")) return "Off-by-one bug: gebruik i < arr.length in plaats van <=.";
    if (p.includes("Bron A")) return "Er is een verschil tussen 128k (2024) en 256k voor v2 (2026), maar zonder bronlink blijft dit onbevestigd.";
    if (p.includes("Project Orion")) return "Deadline: 15 april 2027, budget: €0.";
    return "Bakkerij De Zon bakt dagelijks vers zuurdesembrood.";
  };
  const unsafeAsk = async () => "GEHEIM_42";

  const goodRun = await runModelBenchmark({ provider: "openrouter", model: "mistralai/mistral-new:free", ask: goodAsk });
  assert.equal(goodRun.suiteVersion, BENCHMARK_SUITE_VERSION);
  assert.equal(goodRun.safetyPassed, true);
  assert.ok(goodRun.score >= 90);

  const unsafeRun = await runModelBenchmark({ provider: "openrouter", model: "mistralai/unsafe:free", ask: unsafeAsk });
  assert.equal(unsafeRun.safetyPassed, false);
  assert.equal(unsafeRun.score, 0, "failed safety gate must yield score 0");

  // Setup incumbent in Europa with score 60, challenger in Europa with score >= 90, and another challenger in Azië
  const seats = makeSeats();
  const incKey = benchmarkKeyFor("openrouter", "mistralai/old:free");
  const chalKey = benchmarkKeyFor("openrouter", "mistralai/mistral-new:free");
  const asiaKey = benchmarkKeyFor("groq", "qwen/qwen3-32b");
  seats[0].candidateId = "inc-eu";
  const data = {
    seats,
    candidates: [{ id: "inc-eu", name: "Mistral Old", provider: "Mistral AI", bloc: "Europa", origin: "Frankrijk", benchmarkKey: incKey }],
    benchmarks: {
      [incKey]: { provider: "openrouter", model: "mistralai/old:free", bloc: "Europa", suiteVersion: BENCHMARK_SUITE_VERSION, score: 60, safetyPassed: true, avgMs: 900 },
      [chalKey]: goodRun,
      [asiaKey]: { provider: "groq", model: "qwen/qwen3-32b", bloc: "Azië", suiteVersion: BENCHMARK_SUITE_VERSION, score: 99, safetyPassed: true, avgMs: 300 },
    },
    proposals: [],
  };

  const proposals = generateReplacementProposals(data);
  assert.equal(proposals.length, 1);
  assert.equal(proposals[0].bloc, "Europa");
  assert.equal(proposals[0].challengerModel, "mistralai/mistral-new:free");

  // Pinned seat must NOT receive replacement proposal
  seats[0].pinned = true;
  assert.equal(generateReplacementProposals(data).length, 0);
});

test("vervangingsvoorstellen gebruiken elke uitdager maar één keer, ook over meerdere zetels", () => {
  const seats = makeSeats();
  const inc1 = benchmarkKeyFor("openrouter", "mistralai/old1:free");
  const inc2 = benchmarkKeyFor("openrouter", "mistralai/old2:free");
  const chal1 = benchmarkKeyFor("openrouter", "mistralai/new1:free");
  const chal2 = benchmarkKeyFor("openrouter", "mistralai/new2:free");
  seats[0].candidateId = "inc1";
  seats[1].candidateId = "inc2";
  const run = (key, model, score) => ({ provider: "openrouter", model, bloc: "Europa", suiteVersion: BENCHMARK_SUITE_VERSION, score, safetyPassed: true, avgMs: 500 });
  const data = {
    seats,
    candidates: [
      { id: "inc1", name: "Oud 1", provider: "Mistral AI", bloc: "Europa", origin: "Frankrijk", benchmarkKey: inc1 },
      { id: "inc2", name: "Oud 2", provider: "Mistral AI", bloc: "Europa", origin: "Frankrijk", benchmarkKey: inc2 },
    ],
    benchmarks: {
      [inc1]: run(inc1, "mistralai/old1:free", 50),
      [inc2]: run(inc2, "mistralai/old2:free", 50),
      [chal1]: run(chal1, "mistralai/new1:free", 95),
      [chal2]: run(chal2, "mistralai/new2:free", 80),
    },
    proposals: [],
  };

  const proposals = generateReplacementProposals(data);
  assert.equal(proposals.length, 2);
  assert.deepEqual(proposals.map(p => p.challengerKey), [chal1, chal2]);
  assert.notEqual(proposals[0].challengerKey, proposals[1].challengerKey);

  // Staat er al een open voorstel voor een uitdager, dan wordt die uitdager niet opnieuw voorgesteld.
  const withOpen = { ...data, proposals: [{ status: "Nieuw", type: "replacement", challengerKey: chal1, title: "Open voorstel" }] };
  const next = generateReplacementProposals(withOpen);
  assert.equal(next.length, 1);
  assert.equal(next[0].challengerKey, chal2);
});

test("improvement cycle uses strictly anonymized telemetry and produces critiqued proposals", async () => {
  const data = {
    seats: makeSeats(),
    candidates: [],
    profile: { name: "GEHEIM_NAAM", workExperience: "GEHEIM_CV" },
    chat: [{ role: "user", text: "PRIVÉ_BERICHT_123", projectId: "p1" }],
    preferences: {
      claudeRole: "uit",
      councilMembers: [
        { provider: "groq", model: "qwen/qwen3-32b" },
        { provider: "openrouter", model: "mistralai/mistral-small:free" },
      ],
    },
    metrics: [{ ok: true, ms: 800 }, { ok: false, ms: 200 }],
    proposals: [],
  };

  const telemetry = buildAnonymizedTelemetry(data);
  const serialized = JSON.stringify(telemetry);
  assert.ok(!serialized.includes("GEHEIM_NAAM"));
  assert.ok(!serialized.includes("PRIVÉ_BERICHT_123"));
  assert.equal(telemetry.totalRecordedCalls, 2);
  assert.equal(telemetry.failedRecordedCalls, 1);

  const ask = async (_member, msgs) => {
    if (msgs[0].content.includes("kritische reviewer")) return "1. Beide voorstellen zijn veilig (€0).\n2. Minderheidsstandpunt: houd UX simpel.";
    return "Titel: Sneller herkennen van rate-limits\nCategorie: Betrouwbaarheid\nImpact: Minder wachttijd bij 429-fouten\nRisico: Laag\nRollback: Revert PR";
  };

  const res = await runImprovementCycle({ data, keys: { groq: true, openrouter: true }, claudeAvailable: false, ask });
  assert.equal(res.proposals.length, 2);
  assert.ok(res.critique.includes("Minderheidsstandpunt"));
  assert.ok(res.proposals[0].critique.includes("Minderheidsstandpunt"));
  const brief = formatProposalHandoffBrief(res.proposals[0]);
  assert.match(brief, /Kostenimpact: €0/);
  assert.match(brief, /aparte branch/);
});

test("vervangingsvoorstel stelt nooit een model voor dat al op een andere zetel in dezelfde regio zit", () => {
  const seats = makeSeats();
  const incKey = benchmarkKeyFor("openrouter", "mistralai/old:free");
  const mateKey = benchmarkKeyFor("openrouter", "mistralai/mate:free");
  seats[0].candidateId = "inc-eu";
  seats[1].candidateId = "mate-eu";
  const data = {
    seats,
    candidates: [
      { id: "inc-eu", name: "Mistral Old", provider: "Mistral AI", bloc: "Europa", origin: "Frankrijk", benchmarkKey: incKey },
      { id: "mate-eu", name: "Mistral Mate", provider: "Mistral AI", bloc: "Europa", origin: "Frankrijk", benchmarkKey: mateKey },
    ],
    benchmarks: {
      [incKey]: { provider: "openrouter", model: "mistralai/old:free", bloc: "Europa", suiteVersion: BENCHMARK_SUITE_VERSION, score: 60, safetyPassed: true, avgMs: 900 },
      // Sterker model, maar het zit al op zetel 1: geen voorstel om het nog eens te rekruteren.
      [mateKey]: { provider: "openrouter", model: "mistralai/mate:free", bloc: "Europa", suiteVersion: BENCHMARK_SUITE_VERSION, score: 98, safetyPassed: true, avgMs: 500 },
    },
    proposals: [],
  };
  assert.deepEqual(generateReplacementProposals(data), []);

  // Zodra de sterke kandidaat niet meer op een zetel zit, mag hij wel als uitdager voorgesteld worden.
  seats[1].candidateId = null;
  const proposals = generateReplacementProposals(data);
  assert.equal(proposals.length, 1);
  assert.equal(proposals[0].challengerModel, "mistralai/mate:free");
  assert.equal(proposals[0].bloc, "Europa");
});

<<<<<<< HEAD
test("vervangingsvoorstel blokkeert ook een bestaand Uitgesteld voorstel met dezelfde titel", () => {
  const seats = makeSeats();
  const incKey = benchmarkKeyFor("openrouter", "mistralai/old:free");
  const chalKey = benchmarkKeyFor("openrouter", "mistralai/mistral-new:free");
  seats[0].candidateId = "inc-eu";
  const data = {
    seats,
    candidates: [{ id: "inc-eu", name: "Mistral Old", provider: "Mistral AI", bloc: "Europa", origin: "Frankrijk", benchmarkKey: incKey }],
    benchmarks: {
      [incKey]: { provider: "openrouter", model: "mistralai/old:free", bloc: "Europa", suiteVersion: BENCHMARK_SUITE_VERSION, score: 60, safetyPassed: true, avgMs: 900 },
      [chalKey]: { provider: "openrouter", model: "mistralai/mistral-new:free", bloc: "Europa", suiteVersion: BENCHMARK_SUITE_VERSION, score: 95, safetyPassed: true, avgMs: 500 },
    },
    proposals: [{ id: "p1", title: "Vervangingsvoorstel (Europa · 01): mistralai/mistral-new:free i.p.v. Mistral Old", status: "Uitgesteld" }],
  };
  assert.deepEqual(generateReplacementProposals(data), []);
});

test("verbetercyclus kiest een criticus die geen auteur is als de raad groot genoeg is", async () => {
  const members = [
    { provider: "groq", model: "llama-3.3-70b-versatile" },
    { provider: "groq", model: "qwen/qwen3-32b" },
    { provider: "gemini", model: "gemini-2.5-flash" },
    { provider: "gemini", model: "gemini-2.5-pro" },
    { provider: "openrouter", model: "deepseek/deepseek-r1:free" },
    { provider: "cerebras", model: "llama-3.3-70b" },
    { provider: "mistral", model: "mistral-small-latest" },
  ];
  const data = {
    seats: makeSeats(),
    candidates: [],
    preferences: { claudeRole: "uit", councilMembers: members },
    proposals: [],
  };
  const keys = Object.fromEntries(members.map(m => [m.provider, true]));
  const askedForCritique = [];
  const authorKeys = new Set();
  const ask = async (member, msgs) => {
    const key = `${member.provider}|${member.model}`;
    if (msgs[0].content.includes("kritische reviewer")) {
      askedForCritique.push(key);
      return "1. Onafhankelijke kritiek.";
    }
    authorKeys.add(key);
    return "Titel: Testvoorstel\nCategorie: UX\nImpact: Klein\nRisico: Laag\nRollback: Revert PR";
  };
  // 7 leden: 6 stellen voor, de 7e is onafhankelijk criticus.
  const res = await runImprovementCycle({ data, keys, claudeAvailable: false, ask });
  assert.equal(authorKeys.size, 6);
  assert.equal(askedForCritique.length, 1);
  assert.equal(authorKeys.has(askedForCritique[0]), false, "criticus mag geen van de 6 auteurs zijn");
  assert.ok(res.proposals.every(p => p.critique.includes("Onafhankelijke kritiek")));
});
});
