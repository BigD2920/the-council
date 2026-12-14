// AI-verbindingen (stap 1): gratis cloud-AI's met eigen sleutel en programma's op de pc.
// Sleutels gaan rechtstreeks naar Windows Referentiebeheer via Rust en komen nooit in `data`.

export const CLOUD_PROVIDERS = [
  { id: "groq", label: "Groq", keyUrl: "console.groq.com/keys",
    hint: "Gratis account, geen kredietkaart. Snelle open modellen (Llama, Qwen, …).",
    preferred: ["llama-3.3-70b-versatile", "qwen/qwen3-32b"] },
  { id: "gemini", label: "Google Gemini (AI Studio)", keyUrl: "aistudio.google.com/apikey",
    hint: "Gratis sleutel met een Google-account. Gebruik een project zónder facturering, dan kan het niets kosten.",
    preferred: ["gemini-2.5-flash", "models/gemini-2.5-flash", "gemini-2.0-flash", "models/gemini-2.0-flash"] },
  { id: "openrouter", label: "OpenRouter (alleen gratis modellen)", keyUrl: "openrouter.ai/keys",
    hint: "Eén sleutel voor veel gratis modellen, ook uit Azië (DeepSeek, Qwen). De app laat alleen modellen met ':free' toe.",
    preferred: ["deepseek/deepseek-chat-v3-0324:free", "deepseek/deepseek-r1:free", "qwen/qwen3-235b-a22b:free"] },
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
  ["Europa", ["mistral", "mixtral", "codestral", "devstral", "magistral", "ministral", "pixtral", "apertus", "eurollm", "teuken", "aleph-alpha"]],
  ["Azië", ["qwen", "qwq", "deepseek", "kimi", "moonshot", "glm", "zhipu", "z-ai", "minimax", "baichuan", "internlm", "hunyuan", "tencent", "ernie", "baidu", "sarvam", "exaone", "stepfun"]],
  ["Andere regio's", ["falcon", "tiiuae", "yandex", "gigachat", "jais"]],
  ["Amerika's", ["llama", "meta", "gemini", "gemma", "claude", "anthropic", "gpt", "openai", "nemotron", "nvidia", "phi-", "microsoft", "cohere", "command-", "granite", "ibm", "hermes", "nous", "olmo", "allenai", "arcee"]],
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
  return { loaded: false, providers: [], cli: [], models: {}, results: {}, busy: {} };
}

const statusPill = (ok, yes, no) => `<span class="pill conn-${ok ? "ok" : "off"}">${ok ? "✓ " + yes : "○ " + no}</span>`;

function resultBlock(esc, result) {
  if (!result) return "";
  return `<div class="conn-result ${result.ok ? "ok" : "err"}"><small>${result.ok ? "Antwoord" : "Fout"}${result.ms ? " · " + (result.ms / 1000).toFixed(1) + " s" : ""}</small><p>${esc(result.text)}</p></div>`;
}

export function connectionsView(data, runtime, esc) {
  const prefs = ensureConnectionPrefs(data);
  if (!runtime.loaded) return `<div class="panel">Verbindingen worden gecontroleerd…</div>`;
  const cloud = CLOUD_PROVIDERS.map(p => {
    const status = runtime.providers.find(s => s.id === p.id);
    const hasKey = !!status?.has_key, models = runtime.models[p.id] || [], busy = runtime.busy[p.id];
    return `<article class="conn-card"><div class="conn-head"><h3>${esc(p.label)}</h3>${statusPill(hasKey, "sleutel bewaard", "geen sleutel")}</div>
<p>${esc(p.hint)}</p><small>Sleutel aanmaken: <code>${esc(p.keyUrl)}</code></small>
<div class="conn-row"><input type="password" autocomplete="off" spellcheck="false" id="key-${p.id}" placeholder="${hasKey ? "Nieuwe sleutel plakken om te vervangen" : "Plak hier je API-sleutel"}"><button data-key-save="${p.id}" ${busy ? "disabled" : ""}>Bewaren</button>${hasKey ? `<button class="reject" data-key-delete="${p.id}" ${busy ? "disabled" : ""}>Verwijderen</button>` : ""}</div>
${hasKey ? `<div class="conn-row"><button data-models="${p.id}" ${busy ? "disabled" : ""}>${models.length ? "Modellen vernieuwen" : "Modellen laden"}</button><select data-model-select="${p.id}" ${models.length ? "" : "disabled"}>${models.length ? models.map(m => `<option value="${esc(m)}" ${prefs[p.id].model === m ? "selected" : ""}>${esc(m)}</option>`).join("") : `<option>${prefs[p.id].model ? esc(prefs[p.id].model) : "Nog geen modellen geladen"}</option>`}</select><button class="primary" data-cloud-test="${p.id}" ${busy || !prefs[p.id].model ? "disabled" : ""}>${busy ? "Bezig…" : "Test"}</button></div>` : ""}
${resultBlock(esc, runtime.results[p.id])}</article>`;
  }).join("");
  const cli = CLI_TOOLS.map(t => {
    const found = !!runtime.cli.find(s => s.tool === t.id)?.available, busy = runtime.busy["cli-" + t.id];
    return `<article class="conn-card"><div class="conn-head"><h3>${esc(t.label)}</h3>${statusPill(found, "gevonden", "niet gevonden")}</div>
<p>Gebruikt ${esc(t.account)}. ${esc(t.note)}</p>${found ? "" : `<small>${esc(t.install)}</small>`}
<div class="conn-row"><button class="primary" data-cli-test="${t.id}" ${busy || !found ? "disabled" : ""}>${busy ? "Bezig… (kan tot 4 min duren)" : "Test"}</button></div>
${resultBlock(esc, runtime.results["cli-" + t.id])}</article>`;
  }).join("");
  return `<div class="intro"><div><h2>AI-verbindingen</h2><p>Koppel gratis AI's aan The Council. Er wordt alleen iets verstuurd als jij op Test klikt.</p></div><button id="conn-refresh">Opnieuw controleren</button></div>
<div class="panel"><b>Privacy</b><p>Wat je naar een cloud-AI stuurt, gaat naar die aanbieder. Sleutels worden bewaard in Windows Referentiebeheer, niet in de app-database, back-ups of logboeken.</p></div>
${coverageView(runtime, esc)}
<h3 class="conn-section">Gratis cloud-AI's</h3><div class="conn-grid">${cloud}</div>
<h3 class="conn-section">Programma's op deze pc</h3><div class="conn-grid">${cli}</div>`;
}

function coverageView(runtime, esc) {
  const cov = blocCoverage(runtime);
  const cards = SEAT_ORDER.map(bloc => {
    const items = cov[bloc], n = items.length;
    return `<article class="cov-card"><div class="conn-head"><b>${esc(bloc)}</b><span class="pill ${n >= 5 ? "conn-ok" : "conn-off"}">${n} / 5 nodig</span></div>${n ? `<ul>${items.slice(0, 8).map(i => `<li>${esc(i.model)} <small>· ${esc(i.source)}</small></li>`).join("")}${n > 8 ? `<li><small>+ ${n - 8} meer</small></li>` : ""}</ul>` : `<p>Nog geen model beschikbaar.</p>`}</article>`;
  }).join("");
  const unknown = cov["Onbekend"].length;
  return `<h3 class="conn-section">Wat je verbindingen per regio leveren (5 / 5 / 5 / 5)</h3><p class="cov-note">Telt alleen modellen uit geladen lijsten (klik per aanbieder op Modellen laden) en gevonden programma's. Zetels toewijzen gebeurt in een volgende stap; je huidige zetelverdeling verandert hier niet.${unknown ? ` ${unknown} model(len) met onbekende herkomst worden niet meegeteld.` : ""}</p><div class="cov-grid">${cards}</div>`;
}

const errText = error => String(error?.message ?? error ?? "Onbekende fout");

export async function refreshConnections(runtime, invoke) {
  const [providers, cli] = await Promise.allSettled([invoke("provider_list"), invoke("cli_status")]);
  runtime.providers = providers.status === "fulfilled" ? providers.value : [];
  runtime.cli = cli.status === "fulfilled" ? cli.value : [];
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
        const models = await invoke("cloud_list_models", { provider: id });
        runtime.models[id] = models;
        const entry = prefsNow()[id];
        entry.model = pickDefaultModel(id, models, entry.model);
        save();
        runtime.results[id] = models.length
          ? { ok: true, text: models.length + " modellen gevonden." }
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
        runtime.results[id] = { ok: true, text, ms: performance.now() - started };
        addLog("Verbinding getest: " + id + " · " + model);
      } catch (e) { runtime.results[id] = { ok: false, text: errText(e), ms: performance.now() - started }; }
    });
  });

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
