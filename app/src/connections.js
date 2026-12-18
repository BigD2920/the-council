import { recommend, recommendedSet, UPDATED } from "./recommendations.js";
import { ensureCouncilPrefs, addMember, removeMember, MAX_MEMBERS } from "./council-round.js";
// AI-verbindingen (stap 1): gratis cloud-AI's met eigen sleutel en programma's op de pc.
// Sleutels gaan rechtstreeks naar Windows Referentiebeheer via Rust en komen nooit in `data`.

export const CLOUD_PROVIDERS = [
  { id: "groq", label: "Groq", keyUrl: "console.groq.com/keys",
    hint: "Gratis account, geen kredietkaart. Snelle open modellen (Llama, Qwen, …).",
    preferred: ["llama-3.3-70b-versatile", "qwen/qwen3-32b"] },
  { id: "gemini", label: "Google Gemini (AI Studio)", keyUrl: "aistudio.google.com/apikey",
    hint: "Gratis sleutel met een Google-account. Gebruik een project zónder facturering, dan kan het niets kosten.",
    preferred: ["gemini-2.5-flash", "gemini-2.0-flash"] },
  { id: "openrouter", label: "OpenRouter (alleen gratis modellen)", keyUrl: "openrouter.ai/keys",
    hint: "Eén sleutel voor veel gratis modellen, ook uit Azië (DeepSeek, Qwen). De app laat alleen modellen met ':free' toe.",
    preferred: ["deepseek/deepseek-chat-v3-0324:free", "deepseek/deepseek-r1:free", "qwen/qwen3-235b-a22b:free"] },
  { id: "cerebras", label: "Cerebras", keyUrl: "cloud.cerebras.ai",
    hint: "Gratis account. Zeer snel; biedt o.a. Qwen (Azië), Llama en GPT-OSS.",
    preferred: ["qwen-3-235b-a22b-instruct-2507", "llama-3.3-70b"] },
  { id: "mistral", label: "Mistral (Europa, gratis Experiment-plan)", keyUrl: "console.mistral.ai/api-keys",
    hint: "Europese AI (Frankrijk). Kies het gratis Experiment-plan; daarbij mag Mistral je invoer gebruiken om te verbeteren.",
    preferred: ["mistral-small-latest", "mistral-large-latest"] },
  { id: "github", label: "GitHub Models (gestopt op 2026-07-30)", keyUrl: "github.com/settings/personal-access-tokens/new",
    hint: "GitHub Models is door GitHub gepensioneerd op 30 juli 2026 en wordt niet meer aangeboden als werkende provider. Verwijder deze verbinding en kies een andere gratis aanbieder.",
    preferred: [], retired: true },
  // Lokale modellen via Ollama: geen sleutel, draait op je eigen pc (ook Japanse/Russische modellen).
  { id: "ollama", label: "Ollama (lokaal op je pc)", local: true, keyUrl: "ollama.com/download",
    hint: "Gratis en privé: het model draait op je eigen pc. Download modellen op de pagina Kandidaten.",
    preferred: [] },
];

export const CLI_TOOLS = [
  { id: "claude", label: "Claude Code", account: "je betaalde Claude-abonnement",
    install: "Installeer Claude Code (zie code.claude.com), open daarna een terminal, typ claude en meld je aan.",
    note: "Telt mee voor je Claude-gebruikslimiet." },
  { id: "gemini", label: "Gemini CLI", account: "je Google-account",
    install: "Vereist Node.js. Typ in een terminal: npm install -g @google/gemini-cli, daarna gemini en meld je aan.",
    note: "Een schoolaccount kan door de beheerder geblokkeerd zijn." },
];

// Herkomst van een model op basis van de ontwikkelaar in de modelnaam (zelfde 4 blokken als de zetels).
// Volgorde telt: "deepseek-r1-distill-llama" is van DeepSeek, dus Azië wordt vóór Amerika's gecontroleerd.
export const BLOC_RULES = [
  ["Europa", ["mistral", "mixtral", "codestral", "devstral", "magistral", "ministral", "pixtral", "apertus", "eurollm", "teuken", "aleph-alpha", "poro", "viking", "bielik", "salamandra"]],
  ["Azië", ["qwen", "qwq", "deepseek", "kimi", "moonshot", "glm", "zhipu", "z-ai", "minimax", "baichuan", "internlm", "hunyuan", "tencent", "ernie", "baidu", "sarvam", "exaone", "stepfun", "elyza", "swallow", "plamo", "llm-jp", "hyperclova", "clova", "solar", "kanana", "sea-lion", "sealion", "typhoon"]],
  ["Andere regio's", ["falcon", "tiiuae", "yandex", "gigachat", "jais", "jamba", "ai21", "allam", "t-pro", "t-lite", "tbank"]],
  ["Amerika's", ["llama", "meta", "gemini", "gemma", "claude", "anthropic", "gpt", "openai", "nemotron", "nvidia", "phi-", "microsoft", "cohere", "command-", "granite", "ibm", "hermes", "nous", "olmo", "allenai", "arcee", "grok", "xai"]],
];
export const BLOCS = BLOC_RULES.map(([bloc]) => bloc);
// Weergavevolgorde gelijk aan de zetels in main.js.
export const SEAT_ORDER = ["Europa", "Azië", "Amerika's", "Andere regio's"];

export function classifyModel(modelId) {
  const id = String(modelId ?? "").toLowerCase();
  for (const [bloc, words] of BLOC_RULES) if (words.some(w => id.includes(w))) return bloc;
  return "Onbekend";
}

/** Welke modellen de huidige verbindingen per blok kunnen leveren (alleen geladen lijsten + gevonden programma's). */
export function blocCoverage(runtime) {
  const result = Object.fromEntries([...BLOCS, "Onbekend"].map(b => [b, []]));
  for (const p of CLOUD_PROVIDERS) {
    for (const model of runtime.models[p.id] || []) result[classifyModel(model)].push({ source: p.label, model });
  }
  for (const t of CLI_TOOLS) {
    if (runtime.cli.find(s => s.tool === t.id)?.available) result["Amerika's"].push({ source: t.label, model: t.label });
  }
  return result;
}

export const TEST_PROMPT = "Antwoord in één korte Nederlandse zin: welk AI-model ben je?";

export function ensureConnectionPrefs(data) {
  data.preferences ??= {};
  let prefs = data.preferences.connections;
  if (!prefs || typeof prefs !== "object" || Array.isArray(prefs)) prefs = data.preferences.connections = {};
  // Mutate in place so handlers that captured this object stay in sync with later renders.
  for (const key of Object.keys(prefs)) if (!CLOUD_PROVIDERS.some(p => p.id === key)) delete prefs[key];
  for (const p of CLOUD_PROVIDERS) {
    if (p.retired) continue;
    let entry = prefs[p.id];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) entry = prefs[p.id] = {};
    for (const key of Object.keys(entry)) if (key !== "model") delete entry[key];
    if (typeof entry.model !== "string" || !isValidModelName(p.id, entry.model)) entry.model = "";
  }
  return prefs;
}

// Modellen die niet geschikt zijn als raadslid (testversies, lichte versies, beeld/spraak/robotica, oude builds).
const NOT_USEFUL = /preview|exp|computer-use|lite|tts|image|embed|guard|whisper|robotics|transcribe|nano-banana|omni|native-audio|live|aqa|-\d{3}$|-\d{2}-\d{4}/i;
export function isUsefulModel(id) {
  return typeof id === "string" && !NOT_USEFUL.test(id);
}

export function isValidModelName(providerId, model) {
  if (typeof model !== "string" || !model || model.length > 160) return false;
  if (!/^[A-Za-z0-9\-_.:\/@]+$/.test(model)) return false;
  if (providerId === "openrouter" && !model.endsWith(":free")) return false;
  return true;
}

export function pickDefaultModel(providerId, models, current = "") {
  if (current && models.includes(current)) return current;
  const provider = CLOUD_PROVIDERS.find(p => p.id === providerId);
  const preferred = provider?.preferred.find(m => models.includes(m));
  return preferred || models[0] || "";
}

export function looksLikeKey(key) {
  const k = String(key ?? "").trim();
  return k.length >= 16 && k.length <= 512 && /^[\x21-\x7e]+$/.test(k);
}

export function createRuntime() {
  return { loaded: false, providers: [], cli: [], models: {}, results: {}, busy: {}, failures: {} };
}

const MAX_CONSECUTIVE_FAILURES = 2;

export function failureKey(providerId, model) {
  return String(providerId ?? "") + "|" + String(model ?? "");
}

export function recordProviderSuccess(runtime, providerId, model) {
  if (!runtime || !runtime.failures) return;
  delete runtime.failures[failureKey(providerId, model)];
}

export function recordProviderFailure(runtime, providerId, model, error) {
  if (!runtime) return;
  runtime.failures ??= {};
  const key = failureKey(providerId, model);
  const now = Date.now();
  const entry = runtime.failures[key] || { consecutiveFailures: 0, firstFailAt: now, lastError: "", lastFailAt: now };
  entry.consecutiveFailures += 1;
  entry.lastError = errText(error);
  entry.lastFailAt = now;
  runtime.failures[key] = entry;
  return entry;
}

export function providerFailureState(runtime, providerId, model) {
  if (!runtime || !runtime.failures) return { consecutiveFailures: 0, degraded: false, lastError: "" };
  const entry = runtime.failures[failureKey(providerId, model)];
  if (!entry) return { consecutiveFailures: 0, degraded: false, lastError: "" };
  return {
    consecutiveFailures: entry.consecutiveFailures,
    degraded: entry.consecutiveFailures >= MAX_CONSECUTIVE_FAILURES,
    lastError: entry.lastError || "",
    firstFailAt: entry.firstFailAt,
    lastFailAt: entry.lastFailAt,
  };
}

export function categorizeProviderError(error) {
  const txt = String(errText(error)).toLowerCase();
  if (/limiet|quota|rate.?limit|teveel verzoek/i.test(txt)) return "quota";
  if (/niet beschikbaar|biedt .* niet|model.*niet|404/i.test(txt)) return "model";
  if (/sleutel|weigert|401|403|ongeldige sleutel|auth/i.test(txt)) return "auth";
  if (/storing|5\d\d|server.*fout|interne fout/i.test(txt)) return "server";
  if (/niet bereikbaar|internet|netwerk|verbinding|timeout|kan niet worden gestart/i.test(txt)) return "network";
  return "other";
}

export function providerActionableMessage(providerId, model, error) {
  const category = categorizeProviderError(error);
  const label = (CLOUD_PROVIDERS.find(p => p.id === providerId) || {}).label || providerId;
  const m = String(model ?? "").trim();
  const base = m ? ` bij model ${m}` : "";
  switch (category) {
    case "quota": return `De gratis limiet van ${label}${base} is bereikt. Probeer later opnieuw of kies een andere aanbieder (★ = aanbevolen).`;
    case "auth": return `${label}${base} weigert de API-sleutel. Plak een geldige sleutel of kies een andere aanbieder.`;
    case "model": return `${label}${base} biedt dit model niet met je (gratis) sleutel. Kies een ander model of een andere aanbieder.`;
    case "server": return `${label} heeft een storing${base}. Probeer later opnieuw.`;
    case "network": return `${label}${base} is niet bereikbaar. Controleer je internetverbinding of kies een andere aanbieder.`;
    default: return `${label}${base} gaf een fout: ${errText(error)}. Probeer een andere aanbieder of lokaal model (Ollama).`;
  }
}

const statusPill = (ok, yes, no) => `<span class="pill conn-${ok ? "ok" : "off"}">${ok ? "✓ " + yes : "○ " + no}</span>`;

function resultBlock(esc, result) {
  if (!result) return "";
  const tail = result.degraded
    ? ` · ${result.consecutiveFailures}x mislukt (uitgeschakeld tot volgende test)`
    : result.ms ? ` · ${(result.ms / 1000).toFixed(1)} s` : "";
  return `<div class="conn-result ${result.ok ? "ok" : "err"}${result.degraded ? " degraded" : ""}"><small>${result.ok ? "Antwoord" : "Fout"}${tail}</small><p>${esc(result.text)}</p></div>`;
}

export function connectionsView(data, runtime, esc) {
  const prefs = ensureConnectionPrefs(data);
  if (!runtime.loaded) return `<div class="panel">Verbindingen worden gecontroleerd…</div>`;
  const stars = recommendedSet(runtime.models);
  const cloud = CLOUD_PROVIDERS.filter(p => !p.local && !p.retired).map(p => {
    const status = runtime.providers.find(s => s.id === p.id);
    const hasKey = !!status?.has_key, models = runtime.models[p.id] || [], busy = runtime.busy[p.id];
    return `<article class="conn-card"><div class="conn-head"><h3>${esc(p.label)}</h3>${statusPill(hasKey, "sleutel bewaard", "geen sleutel")}</div>
<p>${esc(p.hint)}</p><small>Sleutel aanmaken: <a href="https://${esc(p.keyUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.keyUrl)} ↗</a></small>
<div class="conn-row"><input type="password" autocomplete="off" spellcheck="false" id="key-${p.id}" placeholder="${hasKey ? "Nieuwe sleutel plakken om te vervangen" : "Plak hier je API-sleutel"}"><button data-key-save="${p.id}" ${busy ? "disabled" : ""}>Bewaren</button>${hasKey ? `<button class="reject" data-key-delete="${p.id}" ${busy ? "disabled" : ""}>Verwijderen</button>` : ""}</div>
${hasKey ? `<div class="conn-row"><button data-models="${p.id}" ${busy ? "disabled" : ""}>${models.length ? "Modellen vernieuwen" : "Modellen laden"}</button><select data-model-select="${p.id}" ${models.length ? "" : "disabled"}>${models.length ? models.map(m => `<option value="${esc(m)}" ${prefs[p.id].model === m ? "selected" : ""}>${stars.has(p.id + "|" + m) ? "★ " : ""}${esc(m)}</option>`).join("") : `<option>${prefs[p.id].model ? esc(prefs[p.id].model) : "Nog geen modellen geladen"}</option>`}</select><button class="primary" data-cloud-test="${p.id}" ${busy || !prefs[p.id].model ? "disabled" : ""}>${busy ? "Bezig…" : "Test"}</button><button data-add-member="${p.id}" ${busy || !prefs[p.id].model ? "disabled" : ""}>＋ Aan raad</button></div>` : ""}
${resultBlock(esc, runtime.results[p.id])}</article>`;
  }).join("");
  const cli = CLI_TOOLS.map(t => {
    const found = !!runtime.cli.find(s => s.tool === t.id)?.available, busy = runtime.busy["cli-" + t.id];
    return `<article class="conn-card"><div class="conn-head"><h3>${esc(t.label)}</h3>${statusPill(found, "gevonden", "niet gevonden")}</div>
<p>Gebruikt ${esc(t.account)}. ${esc(t.note)}</p>${found ? "" : `<small>${esc(t.install)}</small>`}
<div class="conn-row"><button class="primary" data-cli-test="${t.id}" ${busy || !found ? "disabled" : ""}>${busy ? "Bezig… (kan tot 4 min duren)" : "Test"}</button></div>
${resultBlock(esc, runtime.results["cli-" + t.id])}</article>`;
  }).join("");
  return `<div class="intro"><div><h2>AI-verbindingen</h2><p>Koppel gratis AI's aan The Council. Er wordt alleen iets verstuurd als jij op Test klikt.</p></div><button id="conn-refresh">Opnieuw controleren</button></div>${runtime.loadError ? `<div class="conn-result err"><small>Controle onvolledig</small><p>${esc(runtime.loadError)}. Klik op Opnieuw controleren. Je bewaarde sleutels staan in Windows Referentiebeheer en blijven bewaard.</p></div>` : ""}
<div class="panel"><b>Privacy</b><p>Wat je naar een cloud-AI stuurt, gaat naar die aanbieder. Sleutels worden bewaard in Windows Referentiebeheer, niet in de app-database, back-ups of logboeken.</p></div>
${recommendView(data, runtime, esc)}
${membersView(data, runtime, esc)}
${coverageView(runtime, esc)}
<h3 class="conn-section">Gratis cloud-AI's</h3><div class="conn-grid">${cloud}</div>
<h3 class="conn-section">Programma's op deze pc</h3><div class="conn-grid">${cli}</div>`;
}

function recommendView(data, runtime, esc) {
  const prefs = ensureCouncilPrefs(data);
  const cli = { claude: !!runtime.cli.find(s => s.tool === "claude")?.available };
  const anyLoaded = Object.values(runtime.models).some(l => l.length);
  const cards = recommend(runtime.models, cli).map(t => {
    const items = t.found.map(f => {
      if (f.cli) return `<li><b>${esc(f.model)}</b> <small>· ${esc(f.note)} · zit standaard in de raad</small></li>`;
      const inCouncil = prefs.councilMembers.some(m => m.provider === f.provider && m.model === f.model);
      return `<li><b>${esc(f.model)}</b> <small>· ${esc(f.note)}</small> ${inCouncil ? `<span class="pill conn-ok">✓ in raad</span>` : `<button class="link-btn add" data-rec-add="${esc(f.provider)}|${esc(f.model)}">＋ Aan raad</button>`}</li>`;
    }).join("");
    return `<article class="cov-card rec-card ${t.status === "later" ? "later" : ""}"><div class="conn-head"><b>${esc(t.title)}</b>${t.status === "later" ? `<span class="pill conn-off">later</span>` : ""}</div><p>${esc(t.why)}</p>${items ? `<ul>${items}</ul>` : t.status === "nu" ? `<p><small>${anyLoaded ? "Geen passend model in je geladen lijsten." : "Sla eerst een sleutel op en klik op Modellen laden."}</small></p>` : ""}</article>`;
  }).join("");
  return `<h3 class="conn-section">Aanbevolen per taak (top 3)</h3><p class="cov-note">Gekozen uit de modellen die jouw sleutels echt aanbieden. ★ in de keuzelijsten = aanbevolen. Startlijst van ${UPDATED} op basis van bekende sterktes, nog zonder eigen testscores. Het automatische AI-observatorium komt later.</p><div class="cov-grid rec-grid">${cards}</div>`;
}

function membersView(data, runtime, esc) {
  const prefs = ensureCouncilPrefs(data);
  const keyOk = id => !!runtime.providers.find(s => s.id === id)?.has_key;
  const claudeFound = !!runtime.cli.find(s => s.tool === "claude")?.available;
  const blocs = SEAT_ORDER.map(bloc => {
    const list = prefs.councilMembers.filter(m => classifyModel(m.model) === bloc);
    if (bloc === "Amerika's" && claudeFound && prefs.claudeRole !== "uit") list.push({ claude: true, chairOnly: prefs.claudeRole === "eindantwoord" });
    return `<article class="cov-card"><div class="conn-head"><b>${esc(bloc)}</b><span class="pill ${list.length ? "conn-ok" : "conn-off"}">${list.length} / 5</span></div>${list.length ? `<ul>${list.map(m => m.claude ? `<li>Claude (premium) <small>· ${m.chairOnly ? "voorzitter" : "lid + voorzitter"}</small></li>` : `<li>${esc(m.model)} <small>· ${esc(m.provider)}${keyOk(m.provider) ? "" : " · geen sleutel!"}</small> <button class="link-btn" data-remove-member="${esc(m.provider)}|${esc(m.model)}" title="Uit de raad halen">✕</button></li>`).join("")}</ul>` : `<p>Nog geen lid.</p>`}</article>`;
  }).join("");
  const unknown = prefs.councilMembers.filter(m => classifyModel(m.model) === "Onbekend");
  return `<h3 class="conn-section">Jouw raad (${prefs.councilMembers.length} gratis ${prefs.councilMembers.length === 1 ? "lid" : "leden"}, max ${MAX_MEMBERS})</h3>
<p class="cov-note">Deze leden beantwoorden je vragen in Chat (modus Council-ronde). Kies per aanbieder een model en klik op ＋ Aan raad.${unknown.length ? ` Onbekende herkomst: ${unknown.map(m => esc(m.model)).join(", ")}.` : ""}</p>
<div class="cov-grid">${blocs}</div>
<div class="conn-row claude-role"><label>Claude (premium) in de raad: <select id="claude-role" ${claudeFound ? "" : "disabled"}>
<option value="uit" ${prefs.claudeRole === "uit" ? "selected" : ""}>Uit: alleen gratis AI's</option>
<option value="eindantwoord" ${prefs.claudeRole === "eindantwoord" ? "selected" : ""}>Alleen eindantwoord (1 Claude-vraag per ronde, spaart je limiet)</option>
<option value="lid" ${prefs.claudeRole === "lid" ? "selected" : ""}>Volwaardig lid + eindantwoord (2 Claude-vragen per ronde)</option>
</select></label>${claudeFound ? "" : "<small>Claude Code niet gevonden op deze pc.</small>"}</div>`;
}

function coverageView(runtime, esc) {
  const cov = blocCoverage(runtime);
  const cards = SEAT_ORDER.map(bloc => {
    const items = cov[bloc], n = items.length;
    return `<article class="cov-card"><div class="conn-head"><b>${esc(bloc)}</b><span class="pill ${n >= 5 ? "conn-ok" : "conn-off"}">${n} / 5 nodig</span></div>${n ? `<ul>${items.slice(0, 8).map(i => `<li>${esc(i.model)} <small>· ${esc(i.source)}</small></li>`).join("")}${n > 8 ? `<li><small>+ ${n - 8} meer</small></li>` : ""}</ul>` : `<p>Nog geen model beschikbaar.</p>`}</article>`;
  }).join("");
  const unknown = cov["Onbekend"].length;
  return `<h3 class="conn-section">Beschikbaar via je verbindingen per regio</h3><p class="cov-note">Telt alleen modellen uit geladen lijsten (klik per aanbieder op Modellen laden) en gevonden programma's. Zetels toewijzen gebeurt in een volgende stap; je huidige zetelverdeling verandert hier niet.${unknown ? ` ${unknown} model(len) met onbekende herkomst worden niet meegeteld.` : ""}</p><div class="cov-grid">${cards}</div>`;
}

const errText = error => String(error?.message ?? error ?? "Onbekende fout");

/** Rejects when a check takes too long, so the page never stays on "worden gecontroleerd…" (owner bug 2026-12-14). */
export function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} duurde langer dan ${ms / 1000} s`)), ms); }),
  ]).finally(() => clearTimeout(timer));
}

export async function refreshConnections(runtime, invoke, ms = 8000) {
  const [providers, cli] = await Promise.allSettled([
    withTimeout(Promise.resolve().then(() => invoke("provider_list")), ms, "Sleutels lezen"),
    withTimeout(Promise.resolve().then(() => invoke("cli_status")), ms, "Claude/Gemini CLI zoeken"),
  ]);
  runtime.providers = providers.status === "fulfilled" && Array.isArray(providers.value) ? providers.value : (runtime.providers || []);
  runtime.cli = cli.status === "fulfilled" && Array.isArray(cli.value) ? cli.value : (runtime.cli || []);
  runtime.loadError = [providers, cli].filter(r => r.status === "rejected").map(r => String(r.reason?.message ?? r.reason)).join(" · ");
  // Ollama telt als "gekoppeld" zodra er lokale modellen zijn (stil falen als Ollama niet draait).
  try {
    const local = await withTimeout(Promise.resolve().then(() => invoke("ollama_list_models")), Math.min(ms, 4000), "Ollama");
    const names = (Array.isArray(local) ? local : []).map(m => m?.name).filter(n => typeof n === "string" && isValidModelName("ollama", n) && !/cloud/i.test(n));
    runtime.models ??= {};
    runtime.models.ollama = names;
    runtime.ollamaRunning = true;
    runtime.providers = [...runtime.providers.filter(p => p.id !== "ollama"), { id: "ollama", label: "Ollama (lokaal)", has_key: names.length > 0 }];
  } catch { runtime.ollamaRunning = false; }
  runtime.loaded = true;
}

export function bindConnections({ getData, runtime, invoke, save, addLog, rerender }) {
  // main.js may replace its `data` object (cross-window sync, restore), so always read it fresh.
  const $ = sel => document.querySelector(sel);
  const all = sel => document.querySelectorAll(sel);
  if (!runtime.loaded) { refreshConnections(runtime, invoke).then(rerender); return; }
  const prefsNow = () => ensureConnectionPrefs(getData());
  const run = async (busyKey, task) => {
    if (runtime.busy[busyKey]) return;
    runtime.busy[busyKey] = true; rerender();
    try { await task(); } finally { runtime.busy[busyKey] = false; rerender(); }
  };
  const refresh = $("#conn-refresh");
  if (refresh) refresh.onclick = () => { runtime.loaded = false; rerender(); };

  all("[data-key-save]").forEach(b => b.onclick = () => {
    const id = b.dataset.keySave, input = $("#key-" + id), key = input?.value.trim() ?? "";
    if (input) input.value = "";
    if (!looksLikeKey(key)) { runtime.results[id] = { ok: false, text: "Dit lijkt geen geldige sleutel. Plak de volledige sleutel zonder spaties." }; rerender(); return; }
    run(id, async () => {
      try {
        await invoke("provider_save_key", { provider: id, key });
        addLog("Sleutel bewaard voor " + id);
        const d = getData(); d.observatory ??= {}; d.observatory.needsRescan = true; runtime.autoScanTried = false;
        await refreshConnections(runtime, invoke);
        runtime.results[id] = { ok: true, text: "Sleutel bewaard. Laad nu de modellen en klik op Test." };
      } catch (e) { runtime.results[id] = { ok: false, text: errText(e) }; }
    });
  });

  all("[data-key-delete]").forEach(b => b.onclick = () => {
    const id = b.dataset.keyDelete;
    if (!confirm("Sleutel voor deze aanbieder verwijderen?")) return;
    run(id, async () => {
      try {
        await invoke("provider_delete_key", { provider: id });
        addLog("Sleutel verwijderd voor " + id);
        delete runtime.models[id]; delete runtime.results[id];
        await refreshConnections(runtime, invoke);
      } catch (e) { runtime.results[id] = { ok: false, text: errText(e) }; }
    });
  });

  all("[data-models]").forEach(b => b.onclick = () => {
    const id = b.dataset.models;
    run(id, async () => {
      try {
        const all = await invoke("cloud_list_models", { provider: id });
        const models = all.filter(isUsefulModel);
        runtime.models[id] = models;
        const entry = prefsNow()[id];
        entry.model = pickDefaultModel(id, models, entry.model);
        save();
        runtime.results[id] = models.length
          ? { ok: true, text: `${models.length} bruikbare modellen gevonden${all.length > models.length ? ` (${all.length - models.length} test-, lichte of speciale versies verborgen)` : ""}. ★ = aanbevolen.` }
          : { ok: false, text: "Geen bruikbare (gratis) modellen gevonden." };
      } catch (e) { runtime.results[id] = { ok: false, text: errText(e) }; }
    });
  });

  all("[data-model-select]").forEach(s => s.onchange = () => {
    const id = s.dataset.modelSelect;
    if (!isValidModelName(id, s.value)) return;
    prefsNow()[id].model = s.value; save(); rerender();
  });

  all("[data-cloud-test]").forEach(b => b.onclick = () => {
    const id = b.dataset.cloudTest, model = prefsNow()[id].model;
    run(id, async () => {
      const started = performance.now();
      try {
        const text = await invoke("cloud_chat", { provider: id, model, messages: [{ role: "user", content: TEST_PROMPT }] });
        recordProviderSuccess(runtime, id, model);
        runtime.results[id] = { ok: true, text, ms: performance.now() - started };
        addLog("Verbinding getest: " + id + " · " + model);
      } catch (e) {
        const state = recordProviderFailure(runtime, id, model, e);
        runtime.results[id] = {
          ok: false,
          text: providerActionableMessage(id, model, e),
          ms: performance.now() - started,
          degraded: state.degraded,
          consecutiveFailures: state.consecutiveFailures,
        };
        addLog("Verbinding mislukt: " + id + " · " + model + " (" + state.consecutiveFailures + "x)");
      }
    });
  });

  all("[data-add-member]").forEach(b => b.onclick = () => {
    const id = b.dataset.addMember, model = prefsNow()[id].model;
    const problem = addMember(getData(), id, model);
    runtime.results[id] = problem ? { ok: false, text: problem } : { ok: true, text: model + " zit nu in je raad." };
    if (!problem) { addLog("Raadslid toegevoegd: " + model); save(); }
    rerender();
  });

  all("[data-rec-add]").forEach(b => b.onclick = () => {
    const [provider, ...rest] = b.dataset.recAdd.split("|");
    const model = rest.join("|");
    const problem = addMember(getData(), provider, model);
    runtime.results[provider] = problem ? { ok: false, text: problem } : { ok: true, text: model + " zit nu in je raad." };
    if (!problem) { addLog("Aanbevolen raadslid toegevoegd: " + model); save(); }
    rerender();
  });

  all("[data-remove-member]").forEach(b => b.onclick = () => {
    const [provider, ...rest] = b.dataset.removeMember.split("|");
    removeMember(getData(), provider, rest.join("|"));
    addLog("Raadslid verwijderd: " + rest.join("|"));
    save(); rerender();
  });

  const role = $("#claude-role");
  if (role) role.onchange = () => {
    ensureCouncilPrefs(getData()).claudeRole = role.value;
    addLog("Rol van Claude in de raad: " + role.value);
    save(); rerender();
  };

  all("[data-cli-test]").forEach(b => b.onclick = () => {
    const tool = b.dataset.cliTest, key = "cli-" + tool;
    run(key, async () => {
      const started = performance.now();
      try {
        const text = await invoke("cli_chat", { tool, prompt: TEST_PROMPT });
        runtime.results[key] = { ok: true, text, ms: performance.now() - started };
        addLog("Programma getest: " + tool);
      } catch (e) { runtime.results[key] = { ok: false, text: errText(e), ms: performance.now() - started }; }
    });
  });
}
