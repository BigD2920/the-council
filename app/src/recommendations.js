// Aanbevolen modellen per taak (kleine versie, bijgewerkt 2026-12-14 door Claude).
// Werkt met patronen op modelnamen zodat nieuwe versies (bv. gemini-3-pro) automatisch meetellen.
// Geen benchmarkcijfers: dit is een startlijst op basis van algemeen bekende sterktes.
// The Council kan deze lijst later zelf bijwerken (AI-observatorium, roadmap fase 8).

export const UPDATED = "2026-12-14";

const SKIP = /preview|exp|lite|-00\d|tts|image|embed|guard|whisper|vision-preview|instant/i;

export const TASKS = [
  { id: "denken", title: "Moeilijke vragen en eindantwoord", status: "nu",
    why: "De grootste, slimste modellen. Goed als voorzitter of voor lastige vragen.",
    picks: [
      { cli: "claude", note: "Claude via je abonnement" },
      { provider: "gemini", match: /^gemini-pro-latest$/, note: "Gemini Pro (altijd nieuwste)" },
      { provider: "gemini", match: /^gemini-[\d.]+-pro$/, note: "Gemini Pro" },
      { provider: "openrouter", match: /deepseek-r1|deepseek-chat-v3|deepseek-v3/, note: "DeepSeek (China)" },
      { provider: "openrouter", match: /qwen3-235b|qwen3-max/, note: "Qwen groot (China)" },
      { provider: "groq", match: /gpt-oss-120b/, note: "OpenAI open model" },
    ] },
  { id: "snel", title: "Snel en veel bulkwerk", status: "nu",
    why: "Snel en met ruime gratis limieten. Ideaal voor de eerste antwoorden zodat Claude gespaard blijft.",
    picks: [
      { provider: "gemini", match: /^gemini-flash-latest$/, note: "Gemini Flash (altijd nieuwste)" },
      { provider: "gemini", match: /^gemini-[\d.]+-flash$/, note: "Gemini Flash" },
      { provider: "groq", match: /^llama-3\.3-70b/, note: "Llama 70B op Groq" },
      { provider: "groq", match: /qwen3-32b/, note: "Qwen 32B op Groq (China)" },
      { provider: "groq", match: /kimi-k2/, note: "Kimi K2 (China)" },
    ] },
  { id: "code", title: "Programmeren", status: "nu",
    why: "Sterk in code schrijven en uitleggen.",
    picks: [
      { cli: "claude", note: "Claude Code" },
      { provider: "openrouter", match: /qwen3?-coder/, note: "Qwen Coder" },
      { provider: "groq", match: /kimi-k2/, note: "Kimi K2" },
      { provider: "openrouter", match: /devstral|codestral/, note: "Mistral code (Europa)" },
      { provider: "groq", match: /gpt-oss-120b/, note: "OpenAI open model" },
    ] },
  { id: "europa", title: "Europese stem in de raad", status: "nu",
    why: "Voor de 5/5/5/5-verdeling: modellen uit Europa.",
    picks: [
      { provider: "openrouter", match: /mistralai\/mistral-(small|medium|large)/, note: "Mistral (Frankrijk)" },
      { provider: "openrouter", match: /mistralai\//, note: "Mistral (Frankrijk)" },
    ] },
  { id: "spraak", title: "Spraak (voicechat)", status: "later",
    why: "Nog niet gekoppeld in The Council. Kandidaten met spraakfuncties: Gemini (Live) en Claude-spraak. Komt in de spraakfase.",
    picks: [] },
  { id: "scherm", title: "Scherm delen en beelden begrijpen", status: "later",
    why: "Nog niet gekoppeld. Kandidaten die beelden begrijpen: Gemini Flash/Pro, Claude, Llama 4 en Qwen-VL. Komt in de schermdeelfase.",
    picks: [] },
];

/** Zoekt per taak de eerste 3 beschikbare modellen uit de geladen lijsten. */
export function recommend(models, cliAvailable = {}) {
  return TASKS.map(task => {
    const found = [];
    for (const pick of task.picks) {
      if (found.length >= 3) break;
      if (pick.cli) {
        if (cliAvailable[pick.cli]) found.push({ cli: pick.cli, model: "Claude (premium)", note: pick.note });
        continue;
      }
      const candidates = (models[pick.provider] || []).filter(id => pick.match.test(id) && !SKIP.test(id)).sort().reverse();
      const id = candidates.find(c => !found.some(f => f.provider === pick.provider && f.model === c));
      if (id) found.push({ provider: pick.provider, model: id, note: pick.note });
    }
    return { ...task, found };
  });
}

/** Set van "provider|model" die ergens aanbevolen worden, voor een ★ in keuzelijsten. */
export function recommendedSet(models) {
  const set = new Set();
  for (const t of recommend(models)) for (const f of t.found) if (f.provider) set.add(f.provider + "|" + f.model);
  return set;
}
