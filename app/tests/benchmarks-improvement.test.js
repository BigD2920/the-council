import test from "node:test";
import assert from "node:assert/strict";
import { BLOCS, ensureGovernance, analyzeConcentration, checkCandidatePolicy } from "../src/roster-policy.js";
import { BENCHMARK_SUITE_VERSION, runModelBenchmark, generateReplacementProposals, benchmarkKeyFor } from "../src/benchmarks.js";
import { buildAnonymizedTelemetry, runImprovementCycle, formatProposalHandoffBrief, consolidateProposals } from "../src/improvement.js";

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

test("consolidateProposals groepeert voorstellen met gelijkaardige titels", () => {
  const proposals = [
    { id: "a", title: "Snellere rate-limit herkenning", detail: "A" },
    { id: "b", title: "Rate-limits sneller detecteren en melden", detail: "B" },
    { id: "c", title: "Benchmarks uitbreiden met visie-taken", detail: "C" },
    { id: "d", title: "UX verbeteren op de startpagina", detail: "D" },
  ];
  const consolidated = consolidateProposals(proposals);
  assert.equal(consolidated.length, 3);
  const first = consolidated.find(p => p.id === "a");
  assert.ok(first);
  assert.equal(first.duplicateCount, 1);
  assert.ok(first.duplicates.some(d => d.id === "b"));
});

test("consolidateProposals houdt onverwante titels apart", () => {
  const proposals = [
    { id: "a", title: "Rate-limits sneller detecteren", detail: "A" },
    { id: "b", title: "Visie-benchmarks toevoegen", detail: "B" },
    { id: "c", title: "Stemherkenningslatentie verlagen", detail: "C" },
  ];
  const consolidated = consolidateProposals(proposals);
  assert.equal(consolidated.length, 3);
  for (const p of consolidated) assert.equal(p.duplicateCount, 0);
});

test("consolidateProposals geeft lege array bij lege input", () => {
  assert.deepEqual(consolidateProposals([]), []);
  assert.deepEqual(consolidateProposals(null), []);
});

test("consolidateProposals bewaart alle oorspronkelijke velden van primary", () => {
  const proposals = [
    { id: "a", title: "Rate-limit herkenning verbeteren", category: "Betrouwbaarheid", cost: "€0", status: "Nieuw", detail: "Detail A" },
    { id: "b", title: "Rate-limit detectie sneller maken", category: "Betrouwbaarheid", cost: "€0", status: "Nieuw", detail: "Detail B" },
  ];
  const consolidated = consolidateProposals(proposals);
  assert.equal(consolidated[0].category, "Betrouwbaarheid");
  assert.equal(consolidated[0].cost, "€0");
  assert.equal(consolidated[0].status, "Nieuw");
  assert.equal(consolidated[0].detail, "Detail A");
});
