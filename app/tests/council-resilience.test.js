import test from "node:test";
import assert from "node:assert/strict";
import {
  selectTieredMembers,
  disagreementSpread,
  shouldEscalateToFullCouncil,
  withTimeout,
  ProviderRateLimiter,
  pickFailoverReserve,
  providerQuotaMeters,
  runResilientRound,
} from "../src/council-resilience.js";
import { createQuotaLedger, recordQuota } from "../src/quota-ledger.js";

const BLOCS = ["Europa", "Azië", "Amerika's", "Overig/Eurazië"];
const PROVIDERS = ["ollama", "groq", "mistral", "cerebras", "gemini"];

function makeRoster20() {
  const members = [];
  for (let b = 0; b < BLOCS.length; b++) {
    for (let i = 0; i < 5; i++) {
      members.push({
        id: `m-${b}-${i}`,
        provider: PROVIDERS[i],
        model: `model-${b}-${i}`,
        bloc: BLOCS[b],
        role: i === 0 ? "coding" : i === 1 ? "research" : "reasoning",
      });
    }
  }
  return members;
}

test("selectTieredMembers kiest 5 zetels met alle 4 regio-blokken vertegenwoordigd", () => {
  const roster = makeRoster20();
  const snapshot = JSON.stringify(roster);
  const tier1 = selectTieredMembers(roster, { initialCount: 5 });
  assert.equal(tier1.length, 5);
  assert.equal(new Set(tier1.map(m => m.bloc)).size, 4, "alle 4 regio-blokken zitten in de eerste golf");
  assert.equal(JSON.stringify(roster), snapshot, "invoerlijst blijft ongewijzigd");
});

test("ProviderRateLimiter respecteert RPM, gelijktijdigheid en halveert RPM na HTTP 429", async () => {
  let clock = new Date(2026, 11, 24, 12, 0, 0, 0).getTime();
  const sleeps = [];
  const limiter = new ProviderRateLimiter({
    limits: { groq: { rpm: 2, rpd: 50, maxConcurrent: 1 } },
    now: () => clock,
    sleep: async ms => {
      sleeps.push(ms);
      clock += ms;
    },
  });

  let active = 0;
  let maxActive = 0;
  const runJob = () =>
    limiter.schedule("groq", async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active--;
      return "ok";
    });

  const results = await Promise.all([runJob(), runJob(), runJob()]);
  assert.deepEqual(results, ["ok", "ok", "ok"]);
  assert.equal(maxActive, 1, "maxConcurrent=1 wordt strikt nageleefd");
  assert.ok(sleeps.some(ms => ms >= 59_000), "derde aanroep wacht tot het volgende minuutvenster");

  limiter.recordFailure("groq", { status: 429, error: "HTTP 429 Too Many Requests" });
  const state = limiter.getProviderState("groq");
  assert.equal(state.rpmLimit, 1, "RPM halveert na HTTP 429 (2 -> 1)");
  await assert.rejects(() => limiter.schedule("groq", async () => "no"), err => err.code === "QUOTA_BLOCKED");
});

test("pickFailoverReserve kiest dezelfde rol eerst en slaat geblokkeerde aanbieders over", () => {
  const now = new Date(2026, 11, 24, 12, 0, 0, 0).getTime();
  const ledger = recordQuota(createQuotaLedger(now), "groq", now, { ok: false, status: 429 });
  const failed = { id: "m1", provider: "groq", model: "fail-1", role: "coding" };
  const reserves = [
    { id: "r1", provider: "ollama", model: "res-other", role: "research" },
    { id: "r2", provider: "groq", model: "res-blocked", role: "coding" },
    { id: "r3", provider: "cerebras", model: "res-coding-2", role: "coding" },
    { id: "r4", provider: "mistral", model: "res-coding-1", role: "coding" },
  ];
  const picked = pickFailoverReserve(failed, reserves, { ledger, now });
  assert.equal(picked?.id, "r4", "zelfde rol (coding) + hoogste ladderpositie zonder blokkade");
});

test("getrapte ronde: eensgezind blijft bij 5 zetels; onenigheid of fullCouncil schaalt op zonder dubbele aanroepen", async () => {
  const roster = makeRoster20();
  const calledAgree = [];
  const agree = await runResilientRound({
    question: "Wat is de basisregel?",
    members: roster,
    ask: async member => {
      calledAgree.push(member.id);
      return "Beide apparaten synchroniseren via de prive repo zonder geheimen lokaal te lekken.";
    },
    providerLimits: {
      ollama: { rpm: Infinity, rpd: Infinity, maxConcurrent: 5 },
      groq: { rpm: 100, rpd: 200, maxConcurrent: 5 },
      mistral: { rpm: 100, rpd: 200, maxConcurrent: 5 },
      cerebras: { rpm: 100, rpd: 200, maxConcurrent: 5 },
      gemini: { rpm: 100, rpd: 200, maxConcurrent: 5 },
    },
  });
  assert.equal(agree.escalated, false);
  assert.equal(agree.escalationReason, "eens");
  assert.equal(calledAgree.length, 5);

  const calledDisagree = [];
  const uniqueWords = [
    "appel banaan kers druif",
    "fiets trein boot vliegtuig",
    "stoel tafel kast bed",
    "zomer herfst winter lente",
    "rood blauw groen geel",
  ];
  const disagree = await runResilientRound({
    question: "Kies één richting.",
    members: roster,
    ask: async member => {
      calledDisagree.push(member.id);
      return uniqueWords[calledDisagree.length % uniqueWords.length];
    },
    providerLimits: {
      ollama: { rpm: Infinity, rpd: Infinity, maxConcurrent: 10 },
      groq: { rpm: 100, rpd: 200, maxConcurrent: 10 },
      mistral: { rpm: 100, rpd: 200, maxConcurrent: 10 },
      cerebras: { rpm: 100, rpd: 200, maxConcurrent: 10 },
      gemini: { rpm: 100, rpd: 200, maxConcurrent: 10 },
    },
  });
  assert.equal(disagree.escalated, true);
  assert.equal(disagree.escalationReason, "onenigheid");
  assert.equal(calledDisagree.length, 20);
  assert.equal(new Set(calledDisagree).size, 20, "eerste 5 zetels worden niet opnieuw bevraagd");

  assert.equal(disagreementSpread([{ ok: true, rank: 1 }, { ok: true, rank: 5 }]) > 0.45, true);
  assert.equal(shouldEscalateToFullCouncil([{ ok: true, text: "a" }], { fullCouncil: true }).reason, "gevraagd");

  const calledFull = [];
  const full = await runResilientRound({
    question: "Volledige raad graag.",
    members: roster,
    fullCouncil: true,
    ask: async member => {
      calledFull.push(member.id);
      return "Eensgezind antwoord.";
    },
    providerLimits: {
      ollama: { rpm: Infinity, rpd: Infinity, maxConcurrent: 10 },
      groq: { rpm: 100, rpd: 200, maxConcurrent: 10 },
      mistral: { rpm: 100, rpd: 200, maxConcurrent: 10 },
      cerebras: { rpm: 100, rpd: 200, maxConcurrent: 10 },
      gemini: { rpm: 100, rpd: 200, maxConcurrent: 10 },
    },
  });
  assert.equal(full.escalated, true);
  assert.equal(calledFull.length, 20);
});

test("withTimeout breekt een trage stap af met TIMEOUT-code", async () => {
  await assert.rejects(
    () => withTimeout(() => new Promise(resolve => setTimeout(() => resolve("laat"), 500)), 20, "trage-zetel"),
    err => err.code === "TIMEOUT" && err.timedOut === true,
  );
});

test("acceptatie #333: 20 nep-leden waarvan 6 falen (30%) geven toch een eindantwoord binnen tijdslimiet", async () => {
  const roster = makeRoster20();
  const reserves = [
    { id: "res-1", provider: "ollama", model: "res-ollama-1", bloc: "Europa", role: "coding" },
    { id: "res-2", provider: "ollama", model: "res-ollama-2", bloc: "Azië", role: "research" },
    { id: "res-3", provider: "ollama", model: "res-ollama-3", bloc: "Amerika's", role: "reasoning" },
  ];
  const fail429 = new Set(["m-0-1", "m-1-2"]);
  const fail500 = new Set(["m-2-3", "m-3-4"]);
  const failTimeout = new Set(["m-1-0", "m-2-1"]);

  const t0 = Date.now();
  const result = await runResilientRound({
    question: "Geef een kort oordeel over de architectuur.",
    members: roster,
    reserves,
    fullCouncil: true,
    phaseTimeouts: { answerMs: 40, critiqueMs: 40, synthesisMs: 80 },
    providerLimits: {
      ollama: { rpm: Infinity, rpd: Infinity, maxConcurrent: 10 },
      groq: { rpm: 100, rpd: 200, maxConcurrent: 10 },
      mistral: { rpm: 100, rpd: 200, maxConcurrent: 10 },
      cerebras: { rpm: 100, rpd: 200, maxConcurrent: 10 },
      gemini: { rpm: 100, rpd: 200, maxConcurrent: 10 },
    },
    ask: async member => {
      if (fail429.has(member.id)) {
        const err = new Error("HTTP 429 rate limit");
        err.status = 429;
        throw err;
      }
      if (fail500.has(member.id)) {
        const err = new Error("HTTP 500 serverfout");
        err.status = 500;
        throw err;
      }
      if (failTimeout.has(member.id)) {
        return new Promise(resolve => setTimeout(() => resolve("te laat"), 300));
      }
      return `Helder advies van ${member.id}.`;
    },
  });
  const elapsed = Date.now() - t0;

  assert.ok(elapsed < 1000, `ronde rondde op tijd af (${elapsed} ms)`);
  assert.ok(result.final && result.final.length > 20, "eindantwoord aanwezig");
  assert.equal(result.totalAttempted, 20);
  assert.equal(result.replacedCount, 3, "3 beschikbare reserves hebben falende zetels opgevangen");
  assert.equal(result.failedCount, 3, "overige 3 falende zetels blokkeren de ronde niet");
  assert.ok(result.answers.filter(a => a.replaced && a.badge === "vervangen").length === 3);

  const meters = providerQuotaMeters(["groq", "ollama"], { ledger: result.quota });
  assert.equal(meters.length, 2);
  assert.match(meters[0].text, /Groq/);
  assert.ok(meters[0].used >= 1, "Groq-aanroepen zijn vastgelegd in quota-ledger");

  const blockedLedger = recordQuota(createQuotaLedger(), "groq", Date.now(), { ok: false, status: 429 });
  const blockedMeters = providerQuotaMeters(["groq", "ollama"], { ledger: blockedLedger });
  assert.equal(blockedMeters[0].blocked, true, "Groq staat geblokkeerd na HTTP 429 in het register");
});
