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
    hint: "Europese AI (Frankrijk) — vult meteen tot 5+ Europese modellen (Mistral, Codestral, Devstral, Pixtral, Magistral). Kies het gratis Experiment-plan (€0); daarbij mag Mistral je invoer gebruiken om te verbeteren.",
    preferred: ["mistral-small-latest", "mistral-large-latest"] },
  { id: "github", label: "GitHub Models (gratis met je GitHub-account)", keyUrl: "github.com/settings/personal-access-tokens/new",
    hint: "Maak een fine-grained token met alleen de rechten Models: Read. Biedt o.a. DeepSeek, Mistral, Llama, Phi en Cohere met lage dagelijkse limieten.",
    preferred: ["deepseek/DeepSeek-V3-0324", "mistral-ai/mistral-small-2503"] },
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
  ["Europa", ["mistral", "mixtral", "codestral", "devstral", "magistral", "ministral", "pixtral", "apertus", "eurollm", "teuken", "aleph-alpha", "pharia", "poro", "viking", "bielik", "salamandra"]],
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
    let entry = prefs[p.id];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) entry = prefs[p.id] = {};
    for (const key of Object.keys(entry)) if (key !== "model") delete entry[key];
    if (typeof entry.model !== "string" || !isValidModelName(p.id, entry.model)) entry.model = "";
  }
  return prefs;
}

// Modellen die niet geschikt zijn als raadslid (testversies, lichte versies, beeld/spraak/robotica, oude builds, niet-NL nichemodellen).
const NOT_USEFUL = /preview|exp|computer-use|lite|tts|image|embed|guard|safeguard|whisper|robotics|transcribe|nano-banana|omni|native-audio|live|aqa|allam|playai|orpheus|compound|moderation|rerank|-\d{3}$|-\d{2}-\d{4}/i;
export function isUsefulModel(id) {
  return typeof id === "string" && !NOT_USEFUL.test(id);
}

export function isValidModelName(providerId, model) {
  if (typeof model !== "string" || !model || model.length > 160) return false;
  if (!/^[A-Za-z0-9\-_.:\/@]+$/.test(model)) return false;
  if (providerId === "openrouter" && !model.endsWith(":free")) return false;
  return true;
}

export function filterProviderModels(providerId, list) {
  return (Array.isArray(list) ? list : []).filter(m => isUsefulModel(m) && isValidModelName(providerId, m));
}

export function pickDefaultModel(providerId, models, current = "") {
  const valid = (Array.isArray(models) ? models : []).filter(m => isValidModelName(providerId, m));
  if (current && valid.includes(current)) return current;
  const provider = CLOUD_PROVIDERS.find(p => p.id === providerId);
  const preferred = provider?.preferred.find(m => valid.includes(m));
  return preferred || valid[0] || "";
}

export function looksLikeKey(key) {
  const k = String(key ?? "").trim();
  return k.length >= 16 && k.length <= 512 && /^[\x21-\x7e]+$/.test(k);
}

export function createRuntime() {
  return {
    loaded: false, providers: [], cli: [], models: {}, loadedProviders: {}, results: {}, busy: {}, batchSummary: null,
    aiUpdates: { loaded: false, checking: false, busy: false, running: "", items: [], error: "", summary: "", progress: { done: 0, total: 0 } },
  };
}

/** Bepaalt welke actieve Council-leden op dit apparaat momenteel geen sleutel hebben of verdwenen zijn uit een geladen lijst. */
export function summarizeConnectionHealth(data, runtime) {
  const prefs = ensureCouncilPrefs(data);
  const providers = Array.isArray(runtime?.providers) ? runtime.providers : [];
  const modelsMap = runtime?.models && typeof runtime.models === "object" ? runtime.models : {};
  const loadedProviders = runtime?.loadedProviders && typeof runtime.loadedProviders === "object" ? runtime.loadedProviders : {};
  const cliList = Array.isArray(runtime?.cli) ? runtime.cli : [];
  const keySet = new Set(providers.filter(p => p?.has_key).map(p => p.id));
  const connectedProviders = CLOUD_PROVIDERS.filter(p => !p.local && keySet.has(p.id)).length + (keySet.has("ollama") ? 1 : 0);
  const totalModels = Object.values(modelsMap).reduce((sum, list) => sum + (Array.isArray(list) ? list.length : 0), 0);
  const cliReady = CLI_TOOLS.filter(t => cliList.find(s => s.tool === t.id)?.available).map(t => t.label);
  const unavailableMembers = prefs.councilMembers.filter(m => {
    if (!keySet.has(m.provider)) return true;
    const loaded = modelsMap[m.provider];
    const wasLoaded = Boolean(loadedProviders[m.provider]) || (Array.isArray(loaded) && loaded.length > 0);
    return wasLoaded && (!Array.isArray(loaded) || !loaded.includes(m.model));
  });
  return { connectedProviders, totalModels, cliReady, unavailableMembers };
}

/**
 * Verplaatst onbereikbare Council-leden (geen sleutel op dit apparaat of verdwenen model) veilig naar de reservebank
 * in plaats van ze te wissen, zodat niets verloren gaat bij synchronisatie tussen PC, laptop en gsm.
 */
export function pruneUnavailableCouncilMembers(data, runtime) {
  const prefs = ensureCouncilPrefs(data);
  const { unavailableMembers } = summarizeConnectionHealth(data, runtime);
  if (!unavailableMembers.length) return { moved: [], kept: prefs.councilMembers.length };
  const badKeys = new Set(unavailableMembers.map(m => `${m.provider}|${m.model}`));
  const benchKeys = new Set(prefs.bench.map(m => `${m.provider}|${m.model}`));
  const moved = [];
  prefs.councilMembers = prefs.councilMembers.filter(m => {
    const k = `${m.provider}|${m.model}`;
    if (!badKeys.has(k)) return true;
    moved.push(m);
    if (!benchKeys.has(k)) {
      benchKeys.add(k);
      prefs.bench.push({ provider: m.provider, model: m.model });
    }
    return false;
  });
  return { moved, kept: prefs.councilMembers.length };
}

const statusPill = (ok, yes, no) => `<span class="pill conn-${ok ? "ok" : "off"}">${ok ? "✓ " + yes : "○ " + no}</span>`;

function resultBlock(esc, result) {
  if (!result) return "";
  return `<div class="conn-result ${result.ok ? "ok" : "err"}"><small>${result.ok ? "Antwoord" : "Fout"}${result.ms ? " · " + (result.ms / 1000).toFixed(1) + " s" : ""}</small><p>${esc(result.text)}</p></div>`;
}

export function connectionsView(data, runtime, esc) {
  const prefs = ensureConnectionPrefs(data);
  if (!runtime.loaded) return `<div class="panel">Verbindingen worden gecontroleerd…</div>`;
  const stars = recommendedSet(runtime.models);
  const health = summarizeConnectionHealth(data, runtime);
  const batchBusy = !!runtime.busy.batchAll;
  const hasAnyKey = CLOUD_PROVIDERS.some(p => !p.local && runtime.providers.find(s => s.id === p.id)?.has_key);
  const cloud = CLOUD_PROVIDERS.filter(p => !p.local).map(p => {
    const status = runtime.providers.find(s => s.id === p.id);
    const hasKey = !!status?.has_key, models = runtime.models[p.id] || [], busy = runtime.busy[p.id] || batchBusy;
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
  const cliNote = health.cliReady.length >= 2
    ? `Zelfwerk & automatische overdracht klaar: ${health.cliReady.join(" ↔ ")}`
    : health.cliReady.length === 1
      ? `Zelfwerk actief via ${health.cliReady[0]} (voeg de andere CLI toe voor automatische overdracht bij usage-limiet)`
      : "Geen zelfwerk-CLI gevonden op deze pc (Claude Code of Gemini CLI nodig voor zelfontwikkeling)";
  return `<div class="intro"><div><h2>AI-verbindingen</h2><p>Koppel gratis AI's aan The Council. Er wordt alleen iets verstuurd als jij op Test klikt.</p></div><div class="conn-row"><button class="primary" id="conn-test-all" ${batchBusy || !hasAnyKey ? "disabled" : ""}>${batchBusy ? "Alle AI's testen…" : "⚡ Laad & test alle verbonden AI's"}</button><button id="conn-refresh" ${batchBusy ? "disabled" : ""}>Opnieuw controleren</button></div></div>${runtime.loadError ? `<div class="conn-result err"><small>Controle onvolledig</small><p>${esc(runtime.loadError)}. Klik op Opnieuw controleren. Je bewaarde sleutels staan in Windows Referentiebeheer en blijven bewaard.</p></div>` : ""}
${runtime.batchSummary ? resultBlock(esc, runtime.batchSummary) : ""}
<div class="panel"><b>Status & Privacy</b><p>${health.connectedProviders} verbonden aanbieder(s) · ${health.totalModels} geladen bruikbare modellen · ${esc(cliNote)}.</p><small>Wat je naar een cloud-AI stuurt, gaat naar die aanbieder. Sleutels worden alleen op dit apparaat bewaard (Windows Referentiebeheer / keystore), niet in de database, sync of logboeken.</small></div>
${aiUpdatesView(runtime.aiUpdates, esc)}
${recommendView(data, runtime, esc)}
${membersView(data, runtime, esc, health)}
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

function membersView(data, runtime, esc, health = summarizeConnectionHealth(data, runtime)) {
  const prefs = ensureCouncilPrefs(data);
  const keyOk = id => !!runtime.providers.find(s => s.id === id)?.has_key;
  const claudeFound = !!runtime.cli.find(s => s.tool === "claude")?.available;
  const blocs = SEAT_ORDER.map(bloc => {
    const list = prefs.councilMembers.filter(m => classifyModel(m.model) === bloc);
    if (bloc === "Amerika's" && claudeFound && prefs.claudeRole !== "uit") list.push({ claude: true, chairOnly: prefs.claudeRole === "eindantwoord" });
    return `<article class="cov-card"><div class="conn-head"><b>${esc(bloc)}</b><span class="pill ${list.length ? "conn-ok" : "conn-off"}">${list.length} / 5</span></div>${list.length ? `<ul>${list.map(m => m.claude ? `<li>Claude (premium) <small>· ${m.chairOnly ? "voorzitter" : "lid + voorzitter"}</small></li>` : `<li>${esc(m.model)} <small>· ${esc(m.provider)}${keyOk(m.provider) ? "" : " · geen sleutel!"}</small> <button class="link-btn" data-remove-member="${esc(m.provider)}|${esc(m.model)}" title="Uit de raad halen">✕</button></li>`).join("")}</ul>` : `<p>Nog geen lid.</p>`}</article>`;
  }).join("");
  const unknown = prefs.councilMembers.filter(m => classifyModel(m.model) === "Onbekend");
  const unavailableBanner = health.unavailableMembers.length
    ? `<div class="conn-row" style="margin:6px 0"><small>${health.unavailableMembers.length} lid/leden hebben op dit apparaat geen sleutel of zijn verdwenen uit een aanbiederlijst.</small><button id="conn-prune-dead">🧹 Verplaats onbereikbare leden naar reservebank</button></div>`
    : "";
  return `<h3 class="conn-section">Jouw raad (${prefs.councilMembers.length} gratis ${prefs.councilMembers.length === 1 ? "lid" : "leden"}, max ${MAX_MEMBERS})</h3>
<p class="cov-note">Deze leden beantwoorden je vragen in Chat (modus Council-ronde). Kies per aanbieder een model en klik op ＋ Aan raad.${unknown.length ? ` Onbekende herkomst: ${unknown.map(m => esc(m.model)).join(", ")}.` : ""}</p>
${unavailableBanner}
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

const AI_VERSION_RE = /^[0-9][0-9A-Za-z.+-]{0,39}$/;

/** Maakt een AI-toolstatus uit de Rust-laag veilig voor weergave; onbekende velden worden niet geraden. */
export function normalizeAiTool(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = String(raw.id || "").trim();
  const label = String(raw.label || "").trim();
  if (!/^[a-z0-9-]{1,40}$/.test(id) || !label) return null;
  const version = value => typeof value === "string" && AI_VERSION_RE.test(value) ? value : null;
  return {
    id,
    label,
    current: version(raw.current),
    latest: version(raw.latest),
    state: ["outdated", "current", "unknown"].includes(raw.state) ? raw.state : "unknown",
    source: typeof raw.source === "string" ? raw.source.slice(0, 40) : "",
    can_update: raw.can_update === true,
    note: typeof raw.note === "string" ? raw.note.slice(0, 300) : "",
    error: "",
    updatedTo: null,
  };
}

export function aiUpdatesSummary(ai) {
  if (!ai || !ai.loaded) return "AI-programma's worden gecontroleerd…";
  if (ai.checking) return "Controleren op nieuwe versies…";
  if (ai.busy) {
    const done = ai.progress?.done ?? 0, total = ai.progress?.total ?? 0;
    const running = (ai.items || []).find(item => item.id === ai.running);
    return `Bijwerken… ${done}/${total || "?"}${running ? " · " + running.label : ""}`;
  }
  if (ai.error) return "Controleren mislukt.";
  const items = Array.isArray(ai.items) ? ai.items : [];
  const outdated = items.filter(item => item.state === "outdated").length;
  const base = !items.length
    ? "Geen bekende AI-programma's op deze pc gevonden."
    : outdated
      ? `${outdated} van ${items.length} AI-programma('s) kan bijgewerkt worden.`
      : `Alle ${items.length} gevonden AI-programma's zijn bij.`;
  return ai.summary ? `${base} ${ai.summary}` : base;
}

export function aiUpdatesView(ai, esc) {
  const state = ai || {};
  const items = Array.isArray(state.items) ? state.items : [];
  const outdated = items.filter(item => item.state === "outdated");
  const busy = !!state.busy, checking = !!state.checking;
  const running = items.find(item => item.id === state.running);
  const total = state.progress?.total || 0, done = state.progress?.done || 0;
  const overall = total ? Math.min(100, Math.round(((done + (running ? 0.5 : 0)) / total) * 100)) : 0;
  const rows = items.map(item => {
    const isRunning = state.running === item.id;
    const showBar = item.state === "outdated" || !!item.updatedTo;
    const pct = item.state === "outdated" ? (isRunning ? 50 : item.updatedTo ? 100 : 0) : 100;
    const pill = item.state === "outdated"
      ? `<span class="pill conn-off">bij te werken</span>`
      : item.state === "current"
        ? `<span class="pill conn-ok">✓ nieuwste</span>`
        : `<span class="pill">versie onbekend</span>`;
    const versions = `${item.current ? "v" + esc(item.current) : "huidige versie onbekend"} → ${item.latest ? "v" + esc(item.latest) : "nieuwste versie onbekend"}`;
    const note = item.error
      ? `<div class="conn-result err"><small>${esc(item.error)}</small></div>`
      : item.note ? `<small>${esc(item.note)}</small>` : "";
    const disabled = busy || checking || item.state !== "outdated" || !item.can_update;
    return `<div class="conn-card ai-upd-row" style="gap:6px;padding:12px">
      <div class="conn-head"><b>${esc(item.label)}</b>${pill}</div>
      <small>${versions}${item.source ? " · " + esc(item.source) : ""}${item.updatedTo ? " · bijgewerkt naar v" + esc(item.updatedTo) : ""}</small>
      ${showBar ? `<div class="progress-track" style="height:9px"><i style="width:${pct}%"></i></div>` : ""}
      ${note}
      <div class="conn-row"><button data-ai-upd="${esc(item.id)}" ${disabled ? "disabled" : ""}>${isRunning ? "Bezig…" : "Bijwerken"}</button></div>
    </div>`;
  }).join("");
  const headerPill = !state.loaded
    ? "…"
    : outdated.length
      ? `${outdated.length} update${outdated.length === 1 ? "" : "s"} beschikbaar`
      : "alles bij";
  return `<div class="panel" id="ai-upd-card">
    <div class="paneltitle"><h3>🤖 AI-programma's bijwerken</h3><span class="pill ${outdated.length ? "conn-off" : "conn-ok"}">${headerPill}</span></div>
    <p>Eén klik werkt de AI-programma's op deze pc bij: npm-pakketten via <code>npm install -g …@latest</code> en Claude Code/Codex via hun eigen updatecommando. Alleen officiële updates, geen sleutels en geen betaalde diensten. Dit wijzigt je globale installatie, niet alleen The Council.</p>
    <div class="conn-row"><button class="primary" id="ai-upd-all" ${busy || checking || !outdated.length ? "disabled" : ""}>${busy ? "Bijwerken…" : "Alles bijwerken"}</button><button id="ai-upd-check" ${busy || checking ? "disabled" : ""}>${checking ? "Controleren…" : "Opnieuw controleren"}</button><small>${esc(aiUpdatesSummary(state))}</small></div>
    ${state.error ? `<div class="conn-result err"><p>${esc(state.error)}</p></div>` : ""}
    ${busy && total ? `<div class="progress-track" style="height:11px;margin-top:8px"><i style="width:${overall}%"></i></div>` : ""}
    ${items.length ? `<div style="display:grid;gap:8px;margin-top:10px">${rows}</div>` : `<p><small>${state.loaded ? "Geen bekend AI-programma gevonden. Installeer bijvoorbeeld Claude Code, Codex of Gemini CLI." : "Bezig met zoeken…"}</small></p>`}
  </div>`;
}

/** Vraagt de Rust-kant welke bekende AI-programma's op deze pc staan en wat hun nieuwste versie is. */
export async function refreshAiTools(runtime, invoke, ms = 30000) {
  const ai = runtime.aiUpdates;
  if (ai.busy || ai.checking) return ai.items;
  ai.checking = true;
  ai.error = "";
  ai.summary = "";
  try {
    const raw = await withTimeout(Promise.resolve().then(() => invoke("ai_tools_status")), ms, "AI-programma's controleren");
    ai.items = (Array.isArray(raw) ? raw : []).map(normalizeAiTool).filter(Boolean);
    ai.loaded = true;
    ai.checkedAt = Date.now();
  } catch (e) {
    ai.error = errText(e);
    ai.loaded = true;
  } finally {
    ai.checking = false;
  }
  return ai.items;
}

/** Verwerkt een update-antwoord: alleen een echt teruggelezen versie geldt als resultaat. */
export function applyAiUpdateResult(item, result) {
  const to = typeof result?.to === "string" && AI_VERSION_RE.test(result.to) ? result.to : "";
  if (to) item.current = to;
  item.updatedTo = to || null;
  if (!to) {
    item.state = "unknown";
    item.note = "Bijgewerkt, maar de nieuwe versie kon niet worden gelezen.";
  } else if (!item.latest) {
    item.state = "unknown";
  } else {
    item.state = to === item.latest ? "current" : "outdated";
  }
  return item;
}

function aiUpdateLogText(item, result) {
  const from = typeof result?.from === "string" && AI_VERSION_RE.test(result.from) ? ` van ${result.from}` : "";
  const to = typeof result?.to === "string" && AI_VERSION_RE.test(result.to) ? ` naar ${result.to}` : "";
  return `AI-programma bijgewerkt: ${item.label}${from}${to}`;
}

/** Werkt één AI-programma bij via het vaste id (nooit een commando uit de UI). */
export async function updateOneAiTool({ runtime, invoke, addLog, rerender, id }) {
  const ai = runtime.aiUpdates;
  if (ai.busy) return { ok: false, error: "Er loopt al een update." };
  const item = ai.items.find(entry => entry.id === id);
  if (!item || !item.can_update) return { ok: false, error: "Dit AI-programma kan niet automatisch bijgewerkt worden." };
  ai.busy = true;
  ai.running = id;
  ai.error = "";
  item.error = "";
  ai.progress = { done: 0, total: 1 };
  rerender?.();
  try {
    const result = await invoke("ai_tool_update", { toolId: id });
    applyAiUpdateResult(item, result);
    addLog?.(aiUpdateLogText(item, result));
    ai.progress = { done: 1, total: 1 };
    return { ok: true, item, result };
  } catch (e) {
    item.error = errText(e);
    addLog?.(`AI-programma bijwerken mislukt: ${item.label}`);
    return { ok: false, error: item.error };
  } finally {
    ai.running = "";
    ai.busy = false;
    rerender?.();
  }
}

/** "Alles bijwerken": werkt elk bij te werken AI-programma na elkaar bij (npm-globale installaties niet parallel). */
export async function updateAllAiTools({ runtime, invoke, addLog, rerender }) {
  const ai = runtime.aiUpdates;
  if (ai.busy || ai.checking) return { ok: 0, failed: 0 };
  const targets = ai.items.filter(item => item.state === "outdated" && item.can_update);
  if (!targets.length) return { ok: 0, failed: 0 };
  ai.busy = true;
  ai.error = "";
  ai.running = "";
  ai.summary = "";
  ai.progress = { done: 0, total: targets.length };
  let ok = 0, failed = 0;
  for (const item of targets) {
    ai.running = item.id;
    item.error = "";
    rerender?.();
    try {
      const result = await invoke("ai_tool_update", { toolId: item.id });
      applyAiUpdateResult(item, result);
      ok++;
      addLog?.(aiUpdateLogText(item, result));
    } catch (e) {
      item.error = errText(e);
      failed++;
      addLog?.(`AI-programma bijwerken mislukt: ${item.label}`);
    }
    ai.progress = { done: ok + failed, total: targets.length };
    rerender?.();
  }
  ai.running = "";
  ai.busy = false;
  ai.summary = failed ? `${ok} bijgewerkt, ${failed} mislukt.` : `${ok} AI-programma('s) bijgewerkt.`;
  rerender?.();
  return { ok, failed };
}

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
  } catch {
    runtime.ollamaRunning = false;
    // Geen oude modellen of "gekoppeld"-status laten staan als Ollama niet bereikbaar is.
    runtime.models ??= {};
    runtime.models.ollama = [];
    runtime.providers = (runtime.providers || []).filter(p => p.id !== "ollama");
  }
  runtime.loaded = true;
}

/** Laadt modellen en voert de gezondheidstest uit voor elke geselecteerde cloud-aanbieder met een bewaarde sleutel. */
export async function testAllConnectedProviders({ getData, runtime, invoke, save, addLog, rerender }) {
  const targets = CLOUD_PROVIDERS.filter(p => !p.local && runtime.providers.find(s => s.id === p.id)?.has_key);
  if (!targets.length) {
    runtime.batchSummary = { ok: false, text: "Geen enkele cloud-aanbieder heeft op dit apparaat een bewaarde sleutel." };
    rerender?.();
    return { total: 0, ok: 0, failed: 0 };
  }
  runtime.loadedProviders ??= {};
  let ok = 0, failed = 0, totalMs = 0;
  const startedAll = performance.now();
  for (const p of targets) {
    const id = p.id;
    const started = performance.now();
    try {
      const listed = await invoke("cloud_list_models", { provider: id });
      const models = filterProviderModels(id, listed);
      runtime.models[id] = models;
      runtime.loadedProviders[id] = true;
      const entry = ensureConnectionPrefs(getData())[id];
      entry.model = pickDefaultModel(id, models, entry.model);
      if (!entry.model) {
        failed++;
        runtime.results[id] = { ok: false, text: "Geen bruikbare modellen gevonden.", ms: performance.now() - started };
      } else {
        const text = await invoke("cloud_chat", { provider: id, model: entry.model, messages: [{ role: "user", content: TEST_PROMPT }] });
        const ms = performance.now() - started;
        totalMs += ms;
        ok++;
        runtime.results[id] = { ok: true, text, ms };
      }
    } catch (e) {
      failed++;
      runtime.results[id] = { ok: false, text: errText(e), ms: performance.now() - started };
    }
    rerender?.();
  }
  save?.();
  const avgSec = ok ? ((totalMs / ok) / 1000).toFixed(1) : "0.0";
  runtime.batchSummary = {
    ok: failed === 0,
    ms: performance.now() - startedAll,
    text: failed === 0
      ? `${ok}/${targets.length} verbonden AI's geladen en getest · gemiddeld ${avgSec} s.`
      : `${ok}/${targets.length} aanbieders geslaagd, ${failed} met fout (zie kaarten hieronder).`,
  };
  addLog?.(`Batch-verbindingstest: ${ok}/${targets.length} geslaagd`);
  rerender?.();
  return { total: targets.length, ok, failed };
}

export function bindConnections({ getData, runtime, invoke, save, addLog, rerender }) {
  // main.js may replace its `data` object (cross-window sync, restore), so always read it fresh.
  const $ = sel => document.querySelector(sel);
  const all = sel => document.querySelectorAll(sel);
  if (!runtime.loaded) { refreshConnections(runtime, invoke).then(rerender); return; }
  const aiUpdates = runtime.aiUpdates;
  if (!aiUpdates.loaded && !aiUpdates.checking && !aiUpdates.busy) {
    refreshAiTools(runtime, invoke).then(() => rerender?.());
  }
  const prefsNow = () => ensureConnectionPrefs(getData());
  const run = async (busyKey, task) => {
    if (runtime.busy[busyKey]) return;
    runtime.busy[busyKey] = true; rerender();
    try { await task(); } finally { runtime.busy[busyKey] = false; rerender(); }
  };
  const refresh = $("#conn-refresh");
  if (refresh) refresh.onclick = () => { runtime.loaded = false; rerender(); };

  const testAllBtn = $("#conn-test-all");
  if (testAllBtn) testAllBtn.onclick = () => {
    const targets = CLOUD_PROVIDERS.filter(p => !p.local && runtime.providers.find(s => s.id === p.id)?.has_key);
    if (!targets.length) return;
    const names = targets.map(p => p.label).join(", ");
    if (typeof confirm !== "function" || !confirm(`Modellen laden en 1 korte testvraag sturen naar: ${names}?\n\nControleer zelf dat je gekoppelde accounts op een gratis plan staan (OpenRouter gebruikt alleen ':free').`)) return;
    run("batchAll", () => testAllConnectedProviders({ getData, runtime, invoke, save, addLog, rerender }));
  };

  const pruneBtn = $("#conn-prune-dead");
  if (pruneBtn) pruneBtn.onclick = () => {
    const res = pruneUnavailableCouncilMembers(getData(), runtime);
    if (res.moved.length) {
      runtime.batchSummary = {
        ok: true,
        text: `${res.moved.length} onbereikbaar/onbereikbare lid/leden veilig naar de reservebank verplaatst (${res.kept} actief in raad).`,
      };
      addLog(`Onbereikbare leden naar reservebank: ${res.moved.map(m => m.model).join(", ")}`);
      save();
    }
    rerender();
  };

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
        if (runtime.loadedProviders) delete runtime.loadedProviders[id];
        await refreshConnections(runtime, invoke);
      } catch (e) { runtime.results[id] = { ok: false, text: errText(e) }; }
    });
  });

  all("[data-models]").forEach(b => b.onclick = () => {
    const id = b.dataset.models;
    run(id, async () => {
      try {
        const all = await invoke("cloud_list_models", { provider: id });
        const models = filterProviderModels(id, all);
        runtime.models[id] = models;
        runtime.loadedProviders ??= {};
        runtime.loadedProviders[id] = true;
        const entry = prefsNow()[id];
        entry.model = pickDefaultModel(id, models, entry.model);
        save();
        runtime.results[id] = models.length
          ? { ok: true, text: `${models.length} bruikbare modellen gevonden${all.length > models.length ? ` (${all.length - models.length} test-, lichte of speciale versies verborgen)` : ""}. ★ = aanbevolen.` }
          : { ok: false, text: "Geen bruikbare modellen gevonden." };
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
        runtime.results[id] = { ok: true, text, ms: performance.now() - started };
        addLog("Verbinding getest: " + id + " · " + model);
      } catch (e) { runtime.results[id] = { ok: false, text: errText(e), ms: performance.now() - started }; }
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

  const aiAll = $("#ai-upd-all");
  if (aiAll) aiAll.onclick = () => { updateAllAiTools({ runtime, invoke, addLog, rerender }); };
  const aiCheck = $("#ai-upd-check");
  if (aiCheck) aiCheck.onclick = () => { refreshAiTools(runtime, invoke).then(() => rerender?.()); };
  all("[data-ai-upd]").forEach(b => b.onclick = () => {
    updateOneAiTool({ runtime, invoke, addLog, rerender, id: b.dataset.aiUpd });
  });
}
