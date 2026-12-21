// Eigen benchmarkronde: stuurt elk verbonden model een paar korte, controleerbare taken en
// meet of het antwoord klopt plus hoe lang het duurt. Geen oordeel van een AI, maar gewone
// automatische controles (bevat het juiste getal, geldige JSON, een werkende functie).
// Puur en zonder netwerk, zodat het model los getest kan worden.

export const BENCHMARK_TASKS = [
  {
    id: "nl", label: "Nederlands",
    prompt: "Antwoord in één korte Nederlandse zin: wat is de hoofdstad van België?",
    check: text => /brussel/i.test(text),
  },
  {
    id: "reken", label: "Redeneren",
    prompt: "Bereken 17 * 23. Antwoord met alleen het getal.",
    check: text => /(^|\D)391(\D|$)/.test(text),
  },
  {
    id: "json", label: "Structuur",
    prompt: 'Antwoord met alleen deze JSON, zonder uitleg: {"ok": true, "n": 3}',
    check: text => {
      try {
        const value = JSON.parse(String(text).trim().replace(/^```(json)?\s*/i, "").replace(/\s*```$/, ""));
        return value?.ok === true && value?.n === 3;
      } catch { return false; }
    },
  },
  {
    id: "code", label: "Code",
    prompt: "Schrijf een JavaScript-functie som(a, b) die a + b teruggeeft. Antwoord met alleen de code.",
    check: text => /som\s*\(/.test(text) && /a\s*\+\s*b|b\s*\+\s*a/.test(text),
  },
];

export const BENCHMARK_MAX_MODELS = 12;
export const BENCHMARK_MODELS_PER_PROVIDER = 3;

export function modelKey(provider, model) {
  return String(provider || "") + "|" + String(model || "");
}

/** Beoordeelt één antwoord op één taak. */
export function scoreAnswer(task, answer, ms = 0) {
  let ok = false;
  try { ok = !!task?.check?.(String(answer ?? "")); } catch { ok = false; }
  return { id: task?.id || "", ok, ms: Number(ms) || 0 };
}

/** Vat de resultaten van één model samen: geslaagd/totaal, score 0-100 en gemiddelde tijd. */
export function summarizeModel(results = []) {
  const list = Array.isArray(results) ? results.filter(r => r && typeof r === "object") : [];
  const total = list.length;
  const passed = list.filter(r => r.ok).length;
  const times = list.map(r => r.ms).filter(ms => ms > 0);
  return {
    passed,
    total,
    score: total ? Math.round((passed / total) * 100) : 0,
    avgMs: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0,
  };
}

/** Rangschikking van gemeten modellen: hoogste score eerst, bij gelijke score het snelste. */
export function rankModels(ownBenchmarks = {}) {
  return Object.entries(ownBenchmarks && typeof ownBenchmarks === "object" ? ownBenchmarks : {})
    .filter(([, entry]) => entry && typeof entry.score === "number")
    .map(([key, entry]) => ({ key, ...entry }))
    .sort((a, b) => b.score - a.score || (a.avgMs || 0) - (b.avgMs || 0));
}

/** Best gemeten model van een aanbieder binnen de beschikbare modellen ("" als niets gemeten is). */
export function bestModelFor(provider, models = [], ownBenchmarks = {}) {
  const scored = (Array.isArray(models) ? models : [])
    .map(model => ({ model, entry: ownBenchmarks?.[modelKey(provider, model)] }))
    .filter(item => item.entry && typeof item.entry.score === "number");
  if (!scored.length) return "";
  scored.sort((a, b) => b.entry.score - a.entry.score || (a.entry.avgMs || 0) - (b.entry.avgMs || 0));
  return scored[0].model;
}

/** Kiest welke modellen meedoen: per aanbieder met sleutel de aanbevolen + eerste modellen. */
export function benchmarkTargets(providers = [], models = {}, max = BENCHMARK_MAX_MODELS) {
  const targets = [];
  for (const provider of Array.isArray(providers) ? providers : []) {
    if (!provider?.has_key) continue;
    const list = Array.isArray(models?.[provider.id]) ? models[provider.id] : [];
    for (const model of list.slice(0, BENCHMARK_MODELS_PER_PROVIDER)) {
      if (targets.length >= max) return targets;
      targets.push({ provider: provider.id, model });
    }
  }
  return targets;
}
