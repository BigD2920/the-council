// Kosten- en token-teller (nieuwe werkorder 6, stappen 1, 2 en 4): puur, lokaal en gratis.
//
// Houdt per AI-aanroep bij hoeveel tokens een (gratis) model gebruikte, aggregeert dat per
// model, aanbieder, taak en dag en waarschuwt alleen als een zelfgekozen dagbudget bijna of
// helemaal op is. Er wordt niets geblokkeerd en niets betaald. Er bestaan hier bewust geen
// prijzen of eurobedragen: alles draait op gratis quota en lokale opslag.
//
// De ledger is een gewoon serialiseerbaar object ({ version, entries }) dat de aanroeper in
// `data` kan bewaren. Alle functies zijn puur: ze muteren de meegegeven ledger nooit.

import { dayKey } from "./quota-ledger.js";

export const COST_LEDGER_VERSION = 1;
export const DEFAULT_BUDGET_WARN_RATIO = 0.8;
export const USAGE_GROUPS = Object.freeze(["model", "provider", "task", "day"]);
export const UNGROUPED_TASK = "(geen taak)";

const PROMPT_KEYS = ["promptTokens", "prompt_tokens", "input_tokens", "promptTokenCount"];
const COMPLETION_KEYS = ["completionTokens", "completion_tokens", "output_tokens", "candidatesTokenCount"];
const TOTAL_KEYS = ["totalTokens", "total_tokens", "totalTokenCount"];
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);

function tokenCount(value) {
  if (value == null || value === "") return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n);
}

function fieldCount(raw, keys) {
  for (const key of keys) {
    const value = raw[key];
    if (value == null || value === "") continue;
    const n = Number(value);
    if (Number.isFinite(n) && n >= 0) return Math.round(n);
  }
  return null;
}

function cleanText(value, fallback = "") {
  const text = String(value ?? "").trim().slice(0, 160);
  return text || fallback;
}

function dayString(value) {
  const text = typeof value === "string" ? value.trim() : "";
  return DAY_RE.test(text) ? text : null;
}

/** Het object met tokenvelden: `usage`, Gemini's `usageMetadata` of het bronobject zelf. */
function usageSource(source) {
  if (!isObject(source)) return null;
  for (const key of ["usage", "usageMetadata", "usage_metadata"]) {
    if (isObject(source[key])) return source[key];
  }
  return source;
}

function compareText(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Leest tokengebruik uit een AI-antwoord of een los usage-object.
 * Ondersteunt OpenAI-compatibel (`prompt_tokens`/`completion_tokens`/`total_tokens`, onder
 * `usage`), Anthropic (`input_tokens`/`output_tokens`) en Gemini (`usageMetadata` met
 * `promptTokenCount`/`candidatesTokenCount`/`totalTokenCount`), plus al genormaliseerde
 * velden (`promptTokens`, enz.). Geeft `{ promptTokens, completionTokens, totalTokens }` of
 * `null` als er geen positieve tokenwaarden zijn. `totalTokens` is nooit kleiner dan de som.
 */
export function extractTokenUsage(source) {
  const raw = usageSource(source);
  if (!raw) return null;
  const prompt = fieldCount(raw, PROMPT_KEYS);
  const completion = fieldCount(raw, COMPLETION_KEYS);
  const promptTokens = prompt ?? 0;
  const completionTokens = completion ?? 0;
  const sum = promptTokens + completionTokens;
  let total = fieldCount(raw, TOTAL_KEYS);
  if (total === null) total = sum;
  if (total <= 0 && sum <= 0) return null;
  return { promptTokens, completionTokens, totalTokens: Math.max(total, sum) };
}

/** Lege ledger voor `data` (de aanroeper bewaart hem; geen timers of opslag in deze module). */
export function createCostLedger() {
  return { version: COST_LEDGER_VERSION, entries: [] };
}

/**
 * Maakt een schone kopie van een (mogelijk beschadigde) ledger: ongeldige regels vallen af,
 * tellers worden niet-negatieve gehele getallen en `day` wordt uit `at` afgeleid als hij
 * ontbreekt of ongeldig is.
 */
export function normalizeCostLedger(ledger) {
  const entries = [];
  for (const raw of Array.isArray(ledger?.entries) ? ledger.entries : []) {
    if (!isObject(raw)) continue;
    const at = Number(raw.at);
    if (!Number.isFinite(at) || at < 0) continue;
    const promptTokens = tokenCount(raw.promptTokens);
    const completionTokens = tokenCount(raw.completionTokens);
    const totalTokens = Math.max(tokenCount(raw.totalTokens), promptTokens + completionTokens);
    if (totalTokens <= 0) continue;
    entries.push({
      at,
      day: dayString(raw.day) || dayKey(at),
      provider: cleanText(raw.provider, "onbekend"),
      model: cleanText(raw.model, "onbekend"),
      taskId: cleanText(raw.taskId),
      promptTokens,
      completionTokens,
      totalTokens,
    });
  }
  return { version: COST_LEDGER_VERSION, entries };
}

/**
 * Voegt één aanroep toe en geeft een nieuwe ledger terug (de oude blijft onaangeroerd).
 * `call` mag een volledig AI-antwoord zijn (`response`) of velden bevatten:
 * `{ provider, model, taskId, at, usage | usageMetadata | response }`. Zonder bruikbare
 * tokenwaarden of met een ongeldige `call` komt er geen regel bij.
 */
export function recordUsage(ledger, call = {}) {
  const base = normalizeCostLedger(ledger);
  if (!isObject(call)) return base;
  const atRaw = Number(call.at);
  const at = Number.isFinite(atRaw) && atRaw >= 0 ? atRaw : Date.now();
  const source = call.usage ?? call.usageMetadata ?? call.usage_metadata ?? call.response ?? call;
  const usage = extractTokenUsage(source);
  if (!usage) return base;
  const entry = {
    at,
    day: dayKey(at),
    provider: cleanText(call.provider, "onbekend"),
    model: cleanText(call.model, "onbekend"),
    taskId: cleanText(call.taskId ?? call.task_id),
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
    totalTokens: usage.totalTokens,
  };
  return { version: COST_LEDGER_VERSION, entries: [...base.entries, entry] };
}

function entriesInRange(ledger, from, to) {
  const min = dayString(from);
  const max = dayString(to);
  return normalizeCostLedger(ledger).entries.filter(entry =>
    (!min || entry.day >= min) && (!max || entry.day <= max));
}

/**
 * Aggregeert gebruik per `model` (standaard, sleutel `aanbieder/model`), `provider`, `task`
 * (lege taak wordt `(geen taak)`) of `day` (lokale `JJJJ-MM-DD`). `from`/`to` zijn
 * inclusieve daggrenzen; ongeldige waarden worden genegeerd. Gesorteerd op totale tokens
 * (aflopend) en daarna op sleutel, zodat de uitvoer deterministisch is.
 */
export function aggregateUsage(ledger, { by = "model", from = null, to = null } = {}) {
  const group = String(by ?? "model").toLowerCase();
  if (!USAGE_GROUPS.includes(group)) throw new RangeError(`Onbekende groepering: ${by}`);
  const rows = new Map();
  for (const entry of entriesInRange(ledger, from, to)) {
    const key = group === "model"
      ? `${entry.provider}/${entry.model}`
      : group === "provider"
        ? entry.provider
        : group === "task"
          ? entry.taskId || UNGROUPED_TASK
          : entry.day;
    const row = rows.get(key) || { key, calls: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };
    row.calls += 1;
    row.promptTokens += entry.promptTokens;
    row.completionTokens += entry.completionTokens;
    row.totalTokens += entry.totalTokens;
    rows.set(key, row);
  }
  return [...rows.values()].sort((a, b) => b.totalTokens - a.totalTokens || compareText(a.key, b.key));
}

/** Totalen over (een bereik van) dagen: `{ calls, promptTokens, completionTokens, totalTokens }`. */
export function usageTotals(ledger, { from = null, to = null } = {}) {
  const totals = { calls: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  for (const entry of entriesInRange(ledger, from, to)) {
    totals.calls += 1;
    totals.promptTokens += entry.promptTokens;
    totals.completionTokens += entry.completionTokens;
    totals.totalTokens += entry.totalTokens;
  }
  return totals;
}

/** Totalen voor één lokale kalenderdag (standaard vandaag); een ongeldige dag geeft nullen. */
export function usageOnDay(ledger, day = dayKey(Date.now())) {
  const key = dayString(day);
  if (!key) return { calls: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 };
  return usageTotals(ledger, { from: key, to: key });
}

/** Aantal tokens met punt als duizendtalscheiding (nl-BE), bijv. 12345 → "12.345". */
export function formatTokenCount(value) {
  const n = Math.max(0, Math.round(Number(value) || 0));
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Dagbudget als waarschuwing, nooit als blokkade of betaling. Zonder positief
 * `dailyTokenBudget` is de status uitgeschakeld (`level: "none"`). Met budget:
 * `ok` onder `warnRatio` (standaard 80%), `warn` vanaf die drempel en `over` vanaf 100%.
 * Alleen tokens van vandaag (`dayKey(now)`) tellen mee.
 */
export function budgetStatus(ledger, { dailyTokenBudget = null, now = Date.now(), warnRatio = DEFAULT_BUDGET_WARN_RATIO } = {}) {
  const day = dayKey(now);
  const used = usageOnDay(ledger, day).totalTokens;
  const rawBudget = dailyTokenBudget == null || dailyTokenBudget === "" ? NaN : Number(dailyTokenBudget);
  if (!Number.isFinite(rawBudget) || rawBudget < 1) {
    return {
      enabled: false,
      level: "none",
      day,
      used,
      budget: null,
      remaining: null,
      percent: null,
      exceeded: false,
      warning: false,
      message: "",
    };
  }
  const budget = Math.floor(rawBudget);
  const ratioRaw = Number(warnRatio);
  const ratio = Number.isFinite(ratioRaw) && ratioRaw > 0 ? Math.min(1, ratioRaw) : DEFAULT_BUDGET_WARN_RATIO;
  const warnAt = Math.ceil(budget * ratio);
  const exceeded = used >= budget;
  const warning = used >= warnAt;
  const level = exceeded ? "over" : warning ? "warn" : "ok";
  const percent = Math.round((used / budget) * 1000) / 10;
  const remaining = Math.max(0, budget - used);
  const shown = formatTokenCount(used);
  const total = formatTokenCount(budget);
  const wholePercent = Math.round((used / budget) * 100);
  const message = exceeded
    ? `Dagbudget bereikt: ${shown}/${total} tokens vandaag. Alleen een waarschuwing; er wordt niets geblokkeerd of betaald.`
    : warning
      ? `Let op: ${wholePercent}% van je dagbudget gebruikt (${shown}/${total} tokens vandaag).`
      : `Vandaag ${shown}/${total} tokens gebruikt (${wholePercent}% van je dagbudget).`;
  return { enabled: true, level, day, used, budget, remaining, percent, exceeded, warning, message };
}
