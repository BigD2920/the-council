import test from "node:test";
import assert from "node:assert/strict";
import {
  COST_LEDGER_VERSION,
  DEFAULT_BUDGET_WARN_RATIO,
  USAGE_GROUPS,
  UNGROUPED_TASK,
  extractTokenUsage,
  createCostLedger,
  normalizeCostLedger,
  recordUsage,
  aggregateUsage,
  usageTotals,
  usageOnDay,
  formatTokenCount,
  budgetStatus,
} from "../src/cost-tracker.js";

// Lokale tijd, december 2026 (maandindex 11). Zo testen we dezelfde kalenderdag als dayKey().
const at = (day, hour = 12, minute = 0) => new Date(2026, 11, day, hour, minute, 0, 0).getTime();
const NOW = at(24);

function ledgerWith(calls) {
  return calls.reduce((ledger, call) => recordUsage(ledger, call), createCostLedger());
}

test("extractTokenUsage leest OpenAI-, Anthropic-, Gemini- en genormaliseerde vormen", () => {
  assert.deepEqual(
    extractTokenUsage({ usage: { prompt_tokens: 120, completion_tokens: 30, total_tokens: 150 } }),
    { promptTokens: 120, completionTokens: 30, totalTokens: 150 },
  );
  assert.deepEqual(
    extractTokenUsage({ choices: [{ message: { content: "hoi" } }], usage: { prompt_tokens: "120", completion_tokens: "30", total_tokens: "150" } }),
    { promptTokens: 120, completionTokens: 30, totalTokens: 150 },
    "strings met getallen worden geaccepteerd",
  );
  assert.deepEqual(
    extractTokenUsage({ usage: { input_tokens: 5, output_tokens: 7 } }),
    { promptTokens: 5, completionTokens: 7, totalTokens: 12 },
    "zonder totaalveld telt de som",
  );
  assert.deepEqual(
    extractTokenUsage({ usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 8, totalTokenCount: 20 } }),
    { promptTokens: 12, completionTokens: 8, totalTokens: 20 },
  );
  assert.deepEqual(
    extractTokenUsage({ promptTokens: 3, completionTokens: 4, totalTokens: 7 }),
    { promptTokens: 3, completionTokens: 4, totalTokens: 7 },
  );
  assert.deepEqual(
    extractTokenUsage({ usage: { total_tokens: 50 } }),
    { promptTokens: 0, completionTokens: 0, totalTokens: 50 },
    "alleen een totaal is ook bruikbaar",
  );
});

test("extractTokenUsage maakt totalTokens nooit kleiner dan de som en rondt af", () => {
  assert.deepEqual(
    extractTokenUsage({ usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 3 } }),
    { promptTokens: 10, completionTokens: 5, totalTokens: 15 },
  );
  assert.deepEqual(
    extractTokenUsage({ usage: { prompt_tokens: 12.6, completion_tokens: 2.4 } }),
    { promptTokens: 13, completionTokens: 2, totalTokens: 15 },
  );
});

test("extractTokenUsage geeft null zonder bruikbare positieve tokenwaarden", () => {
  const empties = [
    null,
    undefined,
    5,
    "tekst",
    [],
    {},
    { usage: {} },
    { usage: { prompt_tokens: -3, completion_tokens: "x" } },
    { usage: { prompt_tokens: null, completion_tokens: "" } },
    { usage: { total_tokens: 0 } },
    { usage: { total_tokens: "geen getal" } },
  ];
  for (const value of empties) {
    assert.equal(extractTokenUsage(value), null, `verwacht null voor ${JSON.stringify(value)}`);
  }
});

test("recordUsage voegt een genormaliseerde regel toe zonder de oude ledger te muteren", () => {
  const empty = createCostLedger();
  assert.deepEqual(empty, { version: COST_LEDGER_VERSION, entries: [] });
  const frozen = JSON.stringify(empty);

  const first = recordUsage(empty, {
    provider: "groq",
    model: "llama-3.3-70b-versatile",
    taskId: "taak-1",
    at: at(24, 9, 30),
    response: {
      choices: [{ message: { content: "hoi" } }],
      usage: { prompt_tokens: 120, completion_tokens: 30, total_tokens: 150 },
    },
  });

  assert.equal(JSON.stringify(empty), frozen, "de meegegeven ledger blijft onaangeroerd");
  assert.notEqual(first, empty);
  assert.equal(first.version, COST_LEDGER_VERSION);
  assert.deepEqual(first.entries, [{
    at: at(24, 9, 30),
    day: "2026-12-24",
    provider: "groq",
    model: "llama-3.3-70b-versatile",
    taskId: "taak-1",
    promptTokens: 120,
    completionTokens: 30,
    totalTokens: 150,
  }]);

  const noTokens = recordUsage(first, {
    provider: "groq",
    model: "llama-3.3-70b-versatile",
    at: at(24),
    response: { choices: [] },
  });
  assert.deepEqual(noTokens.entries, first.entries, "zonder tokengebruik komt er geen regel bij");
  assert.equal(first.entries.length, 1);
});

test("recordUsage ruimt rommelige invoer op en accepteert een lege of beschadigde ledger", () => {
  const messy = recordUsage(createCostLedger(), {
    provider: "   ",
    model: "  Llama  ",
    task_id: "  taak-x ",
    at: at(24, 8, 15),
    usage: { prompt_tokens: "10", completion_tokens: "5" },
  });
  assert.deepEqual(messy.entries, [{
    at: at(24, 8, 15),
    day: "2026-12-24",
    provider: "onbekend",
    model: "Llama",
    taskId: "taak-x",
    promptTokens: 10,
    completionTokens: 5,
    totalTokens: 15,
  }]);

  assert.deepEqual(recordUsage(null, { at: at(24), provider: "ollama", model: "llama3", usage: { prompt_tokens: 2, completion_tokens: 1 } }).entries.length, 1);
  assert.deepEqual(recordUsage(createCostLedger(), null), createCostLedger());
  assert.deepEqual(recordUsage(createCostLedger(), "geen object"), createCostLedger());
  assert.deepEqual(recordUsage(createCostLedger(), { provider: "groq", at: at(24), usage: { prompt_tokens: -5 } }), createCostLedger());
});

test("normalizeCostLedger herstelt totalen, vult dag en aanbieder aan en is idempotent", () => {
  const dirty = {
    version: 99,
    entries: [
      null,
      "x",
      { at: at(24), promptTokens: 10, completionTokens: 5, totalTokens: 3, provider: "  groq ", model: " mixtral ", taskId: " t ", day: "kapot" },
      { at: at(25), prompt_tokens: 999 },
      { promptTokens: 10, at: "geen-tijd" },
      { at: at(25), totalTokens: 0 },
      { at: at(25), promptTokens: "20", completionTokens: 0, totalTokens: "20", provider: "", model: "  ", day: "2026-12-25" },
    ],
  };
  const clean = normalizeCostLedger(dirty);
  assert.equal(clean.version, COST_LEDGER_VERSION);
  assert.equal(clean.entries.length, 2);
  assert.deepEqual(clean.entries[0], {
    at: at(24),
    day: "2026-12-24",
    provider: "groq",
    model: "mixtral",
    taskId: "t",
    promptTokens: 10,
    completionTokens: 5,
    totalTokens: 15,
  });
  assert.deepEqual(clean.entries[1], {
    at: at(25),
    day: "2026-12-25",
    provider: "onbekend",
    model: "onbekend",
    taskId: "",
    promptTokens: 20,
    completionTokens: 0,
    totalTokens: 20,
  });
  assert.deepEqual(normalizeCostLedger(clean), clean, "tweede keer normaliseren verandert niets");
  assert.deepEqual(normalizeCostLedger(null), createCostLedger());
  assert.deepEqual(normalizeCostLedger({ entries: "kapot" }), createCostLedger());
});

test("aggregateUsage telt per model en usageTotals geeft de som", () => {
  const ledger = ledgerWith([
    { provider: "groq", model: "llama", taskId: "taak-a", at: at(24, 9), usage: { prompt_tokens: 100, completion_tokens: 50 } },
    { provider: "groq", model: "llama", taskId: "taak-a", at: at(24, 10), usage: { prompt_tokens: 30, completion_tokens: 20 } },
    { provider: "mistral", model: "small", taskId: "taak-b", at: at(24, 11), usage: { prompt_tokens: 60, completion_tokens: 40 } },
    { provider: "groq", model: "llama", taskId: "taak-b", at: at(25, 8), usage: { prompt_tokens: 25, completion_tokens: 5 } },
  ]);

  assert.deepEqual(aggregateUsage(ledger), [
    { key: "groq/llama", calls: 3, promptTokens: 155, completionTokens: 75, totalTokens: 230 },
    { key: "mistral/small", calls: 1, promptTokens: 60, completionTokens: 40, totalTokens: 100 },
  ]);
  assert.deepEqual(usageTotals(ledger), { calls: 4, promptTokens: 215, completionTokens: 115, totalTokens: 330 });
});

test("aggregateUsage groepeert per aanbieder, taak en dag en filtert inclusief op datum", () => {
  const ledger = ledgerWith([
    { provider: "groq", model: "llama", taskId: "taak-a", at: at(24, 9), usage: { prompt_tokens: 100, completion_tokens: 50 } },
    { provider: "groq", model: "llama", taskId: "taak-a", at: at(24, 10), usage: { prompt_tokens: 30, completion_tokens: 20 } },
    { provider: "mistral", model: "small", taskId: "taak-b", at: at(24, 11), usage: { prompt_tokens: 60, completion_tokens: 40 } },
    { provider: "groq", model: "llama", taskId: "taak-b", at: at(25, 8), usage: { prompt_tokens: 25, completion_tokens: 5 } },
  ]);

  assert.deepEqual(aggregateUsage(ledger, { by: "provider" }), [
    { key: "groq", calls: 3, promptTokens: 155, completionTokens: 75, totalTokens: 230 },
    { key: "mistral", calls: 1, promptTokens: 60, completionTokens: 40, totalTokens: 100 },
  ]);
  assert.deepEqual(aggregateUsage(ledger, { by: "task" }), [
    { key: "taak-a", calls: 2, promptTokens: 130, completionTokens: 70, totalTokens: 200 },
    { key: "taak-b", calls: 2, promptTokens: 85, completionTokens: 45, totalTokens: 130 },
  ]);
  assert.deepEqual(aggregateUsage(ledger, { by: "day" }), [
    { key: "2026-12-24", calls: 3, promptTokens: 190, completionTokens: 110, totalTokens: 300 },
    { key: "2026-12-25", calls: 1, promptTokens: 25, completionTokens: 5, totalTokens: 30 },
  ]);

  assert.deepEqual(usageTotals(ledger, { from: "2026-12-24", to: "2026-12-24" }), { calls: 3, promptTokens: 190, completionTokens: 110, totalTokens: 300 });
  assert.deepEqual(usageTotals(ledger, { from: "2026-12-25" }), { calls: 1, promptTokens: 25, completionTokens: 5, totalTokens: 30 });
  assert.deepEqual(usageTotals(ledger, { to: "2026-12-24" }), { calls: 3, promptTokens: 190, completionTokens: 110, totalTokens: 300 });
  assert.deepEqual(usageTotals(ledger, { from: "geen-dag", to: "kapot" }), usageTotals(ledger), "ongeldige grenzen worden genegeerd");
  assert.equal(usageOnDay(ledger, "2026-12-24").totalTokens, 300);
  assert.deepEqual(usageOnDay(ledger, "vandaag?"), { calls: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 });
});

test("een taakloze aanroep valt onder (geen taak) en een onbekende groepering geeft een fout", () => {
  const noTask = ledgerWith([
    { provider: "ollama", model: "llama3", at: at(24), usage: { prompt_tokens: 3, completion_tokens: 1 } },
  ]);
  assert.deepEqual(aggregateUsage(noTask, { by: "task" }), [
    { key: UNGROUPED_TASK, calls: 1, promptTokens: 3, completionTokens: 1, totalTokens: 4 },
  ]);
  assert.deepEqual(aggregateUsage(createCostLedger()), []);
  assert.deepEqual(aggregateUsage(null), []);
  assert.throws(() => aggregateUsage(noTask, { by: "onzin" }), RangeError);
  assert.throws(() => aggregateUsage(noTask, { by: "onzin" }), /Onbekende groepering: onzin/);
  assert.deepEqual(USAGE_GROUPS, ["model", "provider", "task", "day"]);
  assert.equal(DEFAULT_BUDGET_WARN_RATIO, 0.8);
});

test("dagtotalen en budget kijken alleen naar de lokale kalenderdag", () => {
  const boundary = ledgerWith([
    { provider: "ollama", model: "llama3", at: at(24, 23, 59), usage: { prompt_tokens: 4, completion_tokens: 1 } },
    { provider: "ollama", model: "llama3", at: at(25, 0, 1), usage: { prompt_tokens: 6, completion_tokens: 2 } },
  ]);
  assert.equal(usageOnDay(boundary, "2026-12-24").totalTokens, 5);
  assert.equal(usageOnDay(boundary, "2026-12-25").totalTokens, 8);

  const late = budgetStatus(boundary, { dailyTokenBudget: 5, now: at(24, 23, 59) });
  assert.equal(late.used, 5);
  assert.equal(late.level, "over");
  const nextDay = budgetStatus(boundary, { dailyTokenBudget: 10, now: at(25, 0, 1) });
  assert.equal(nextDay.used, 8);
  assert.equal(nextDay.level, "warn");
  assert.equal(nextDay.percent, 80);
});

test("budgetStatus is uitgeschakeld zonder positief budget en muteert de ledger niet", () => {
  const ledger = ledgerWith([
    { provider: "groq", model: "llama", at: at(24, 9), usage: { prompt_tokens: 500, completion_tokens: 299 } },
    { provider: "groq", model: "llama", at: at(25, 9), usage: { prompt_tokens: 5000, completion_tokens: 4000 } },
  ]);
  const frozen = JSON.stringify(ledger);
  for (const bad of [null, undefined, 0, -100, NaN, Infinity, "geen", ""]) {
    const status = budgetStatus(ledger, { dailyTokenBudget: bad, now: NOW });
    assert.equal(status.enabled, false, `budget ${String(bad)} is uitgeschakeld`);
    assert.equal(status.level, "none");
    assert.equal(status.budget, null);
    assert.equal(status.message, "");
    assert.equal(status.used, 799, "alleen de 799 tokens van vandaag tellen");
    assert.equal(status.exceeded, false);
  }
  assert.equal(JSON.stringify(ledger), frozen, "budgetStatus verandert de ledger niet");
});

test("budgetStatus waarschuwt vanaf de drempel (80%) en meldt overschrijding zonder te blokkeren", () => {
  const atBudget = total => ledgerWith([
    { provider: "groq", model: "llama", at: at(24, 9), usage: { prompt_tokens: total } },
  ]);

  const ok = budgetStatus(atBudget(799), { dailyTokenBudget: 1000, now: NOW });
  assert.equal(ok.enabled, true);
  assert.equal(ok.level, "ok");
  assert.equal(ok.day, "2026-12-24");
  assert.equal(ok.used, 799);
  assert.equal(ok.budget, 1000);
  assert.equal(ok.remaining, 201);
  assert.equal(ok.percent, 79.9);
  assert.equal(ok.exceeded, false);
  assert.equal(ok.warning, false);
  assert.match(ok.message, /Vandaag 799\/1\.000 tokens gebruikt \(80% van je dagbudget\)\./);

  const warn = budgetStatus(atBudget(800), { dailyTokenBudget: 1000, now: NOW });
  assert.equal(warn.level, "warn");
  assert.equal(warn.exceeded, false);
  assert.equal(warn.warning, true);
  assert.equal(warn.remaining, 200);
  assert.equal(warn.percent, 80);
  assert.equal(warn.message, "Let op: 80% van je dagbudget gebruikt (800/1.000 tokens vandaag).");

  const exact = budgetStatus(atBudget(1000), { dailyTokenBudget: 1000, now: NOW });
  assert.equal(exact.level, "over");
  assert.equal(exact.exceeded, true);
  assert.equal(exact.warning, true);
  assert.equal(exact.remaining, 0);
  assert.equal(exact.percent, 100);
  assert.equal(exact.message, "Dagbudget bereikt: 1.000/1.000 tokens vandaag. Alleen een waarschuwing; er wordt niets geblokkeerd of betaald.");

  const over = budgetStatus(atBudget(1500), { dailyTokenBudget: 1000, now: NOW });
  assert.equal(over.level, "over");
  assert.equal(over.remaining, 0);
  assert.equal(over.percent, 150);
  assert.match(over.message, /Dagbudget bereikt: 1\.500\/1\.000 tokens vandaag/);

  const strict = budgetStatus(atBudget(799), { dailyTokenBudget: 1000, now: NOW, warnRatio: 0.5 });
  assert.equal(strict.level, "warn");
  const fallback = budgetStatus(atBudget(799), { dailyTokenBudget: 1000, now: NOW, warnRatio: -1 });
  assert.equal(fallback.level, "ok", "een ongeldige drempel valt terug op 80%");
  const halfBudget = budgetStatus(atBudget(999), { dailyTokenBudget: 999.9, now: NOW });
  assert.equal(halfBudget.budget, 999, "budget wordt naar beneden afgerond");
  assert.equal(halfBudget.level, "over");
});

test("formatTokenCount gebruikt punt als duizendtalscheiding", () => {
  assert.equal(formatTokenCount(0), "0");
  assert.equal(formatTokenCount(999), "999");
  assert.equal(formatTokenCount(1000), "1.000");
  assert.equal(formatTokenCount(1234567), "1.234.567");
  assert.equal(formatTokenCount("4200"), "4.200");
  assert.equal(formatTokenCount(1234.6), "1.235");
  assert.equal(formatTokenCount(-5), "0");
  assert.equal(formatTokenCount(undefined), "0");
});
