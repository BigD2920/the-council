// AI-observatorium (Kandidaten-pagina), kleine versie 2026-12-14 door Claude.
// - "Scan naar AI's" leest de modellijsten van je gratis sleutels; je hoeft niets zelf in te voeren.
// - Elk gevonden model wordt aan een modelfamilie gekoppeld (land, vlag, regio, plus- en minpunten, specialiteiten).
// - Toont hoeveel leden je per regio (5) en specialisten per taak (3) nog nodig hebt.
// Plus- en minpunten zijn een startlijst op basis van algemeen bekende eigenschappen, NIET gemeten.
// The Council kan deze lijst later zelf bijwerken (roadmap fase 8).

import { CLOUD_PROVIDERS, isUsefulModel, refreshConnections, classifyModel } from "./connections.js";
import { ensureCouncilPrefs, addMember, MAX_MEMBERS } from "./council-round.js";

export const OBS_UPDATED = "2026-12-14";
export const REGION_TARGET = 5;
export const SPECIALIST_TARGET = 3;
export const REGIONS = ["Europa", "Azië", "Amerika's", "Andere regio's"];

export const SPECIALTIES = [
  { id: "denken", label: "Moeilijke vragen", icon: "🧠", built: true },
  { id: "snel", label: "Snel bulkwerk", icon: "⚡", built: true },
  { id: "code", label: "Programmeren", icon: "💻", built: true },
  { id: "scherm", label: "Beelden / scherm", icon: "🖥️", built: false },
  { id: "spraak", label: "Spraak", icon: "🎙️", built: false },
];

const F = (id, name, maker, country, flag, region, match, tasks, plus, minus) => ({ id, name, maker, country, flag, region, match, tasks, plus, minus });

export const FAMILIES = [
  F("gemini", "Gemini", "Google", "Verenigde Staten", "🇺🇸", "Amerika's", /gemini/, ["denken", "snel", "scherm", "spraak"],
    ["Begrijpt tekst, beelden en lange documenten", "Ruime gratis limiet via AI Studio"],
    ["Pro-modellen zitten vaak niet in de gratis sleutel", "Gratis invoer mag Google gebruiken om producten te verbeteren"]),
  F("gemma", "Gemma", "Google", "Verenigde Staten", "🇺🇸", "Amerika's", /gemma/, ["snel"],
    ["Open model, licht en snel"], ["Minder sterk dan Gemini"]),
  F("claude", "Claude", "Anthropic", "Verenigde Staten", "🇺🇸", "Amerika's", /claude|anthropic/, ["denken", "code", "scherm"],
    ["Sterk in redeneren, schrijven en code", "Werkt met tools en bestanden (Claude Code)"], ["Gebruikt je abonnements-usage: spaarzaam inzetten"]),
  F("openai", "GPT (open modellen)", "OpenAI", "Verenigde Staten", "🇺🇸", "Amerika's", /gpt|openai/, ["denken", "code"],
    ["gpt-oss: open model dat goed redeneert"], ["Gratis alleen de open modellen"]),
  F("llama", "Llama", "Meta", "Verenigde Staten", "🇺🇸", "Amerika's", /llama|meta-/, ["snel", "scherm"],
    ["Zeer snel op Groq", "Veel gratis varianten"], ["Minder sterk in moeilijke redeneringen"]),
  F("nemotron", "Nemotron", "NVIDIA", "Verenigde Staten", "🇺🇸", "Amerika's", /nemotron|nvidia/, ["denken"],
    ["Getraind om behulpzaam en nauwkeurig te antwoorden"], ["Minder bekend, weinig gratis aanbod"]),
  F("phi", "Phi", "Microsoft", "Verenigde Staten", "🇺🇸", "Amerika's", /phi-|microsoft/, ["snel"],
    ["Klein en snel"], ["Beperkte kennis door kleine omvang"]),
  F("command", "Command", "Cohere", "Canada", "🇨🇦", "Amerika's", /cohere|command-/, ["snel"],
    ["Gericht op bedrijfsgebruik en meertaligheid"], ["Weinig gratis aanbod"]),
  F("granite", "Granite", "IBM", "Verenigde Staten", "🇺🇸", "Amerika's", /granite|ibm/, ["snel", "code"],
    ["Open en bedrijfsgericht"], ["Minder sterk dan de topmodellen"]),
  F("hermes", "Hermes", "Nous Research", "Verenigde Staten", "🇺🇸", "Amerika's", /hermes|nous/, ["snel"],
    ["Open, volgt instructies goed"], ["Gebaseerd op andere modellen, geen eigen top"]),
  F("olmo", "OLMo", "Ai2", "Verenigde Staten", "🇺🇸", "Amerika's", /olmo|allenai/, ["snel"],
    ["Volledig open (ook de trainingsdata)"], ["Minder sterk dan de topmodellen"]),
  F("mistral", "Mistral", "Mistral AI", "Frankrijk", "🇫🇷", "Europa", /mistral|mixtral|codestral|devstral|magistral|ministral|pixtral/, ["snel", "code", "scherm"],
    ["Europees bedrijf (EU-privacyregels)", "Sterk in Europese talen; Devstral/Codestral voor code"], ["Grootste modellen zelden gratis"]),
  F("apertus", "Apertus", "Swiss AI Initiative", "Zwitserland", "🇨🇭", "Europa", /apertus/, ["snel"],
    ["Volledig open, veel talen"], ["Nieuw en nog weinig getest"]),
  F("eurollm", "EuroLLM", "Europees consortium", "Portugal", "🇵🇹", "Europa", /eurollm/, ["snel"],
    ["Gemaakt voor alle EU-talen"], ["Klein, weinig gratis aanbod"]),
  F("teuken", "Teuken", "OpenGPT-X", "Duitsland", "🇩🇪", "Europa", /teuken/, ["snel"],
    ["Europese talen"], ["Weinig gratis aanbod"]),
  F("aleph", "Luminous / Pharia", "Aleph Alpha", "Duitsland", "🇩🇪", "Europa", /aleph-alpha|pharia/, ["snel"],
    ["Duits, bedrijfsgericht"], ["Weinig gratis aanbod"]),
  F("qwen", "Qwen", "Alibaba", "China", "🇨🇳", "Azië", /qwen|qwq/, ["denken", "snel", "code", "scherm"],
    ["Zeer sterk in code en wiskunde", "Veel gratis varianten"], ["Chinees bedrijf: geen gevoelige gegevens sturen"]),
  F("deepseek", "DeepSeek", "DeepSeek", "China", "🇨🇳", "Azië", /deepseek/, ["denken", "code"],
    ["Sterk in redeneren (R1)"], ["Redeneren is traag", "Chinees bedrijf: geen gevoelige gegevens sturen"]),
  F("kimi", "Kimi", "Moonshot AI", "China", "🇨🇳", "Azië", /kimi|moonshot/, ["code", "snel"],
    ["Sterk in code en taken met tools"], ["Chinees bedrijf: geen gevoelige gegevens sturen"]),
  F("glm", "GLM", "Zhipu AI", "China", "🇨🇳", "Azië", /glm|zhipu|z-ai/, ["code", "denken"],
    ["Goed in code en redeneren"], ["Chinees bedrijf: geen gevoelige gegevens sturen"]),
  F("minimax", "MiniMax", "MiniMax", "China", "🇨🇳", "Azië", /minimax/, ["denken"],
    ["Kan zeer lange teksten aan"], ["Chinees bedrijf: geen gevoelige gegevens sturen"]),
  F("hunyuan", "Hunyuan", "Tencent", "China", "🇨🇳", "Azië", /hunyuan|tencent/, ["snel"], ["Groot Chinees model"], ["Weinig gratis aanbod"]),
  F("ernie", "ERNIE", "Baidu", "China", "🇨🇳", "Azië", /ernie|baidu/, ["snel"], ["Groot Chinees model"], ["Weinig gratis aanbod"]),
  F("step", "Step", "StepFun", "China", "🇨🇳", "Azië", /stepfun/, ["snel"], ["Chinees model"], ["Weinig bekend"]),
  F("internlm", "InternLM", "Shanghai AI Lab", "China", "🇨🇳", "Azië", /internlm/, ["snel"], ["Open model"], ["Weinig gratis aanbod"]),
  F("baichuan", "Baichuan", "Baichuan", "China", "🇨🇳", "Azië", /baichuan/, ["snel"], ["Chinees model"], ["Weinig gratis aanbod"]),
  F("sarvam", "Sarvam", "Sarvam AI", "India", "🇮🇳", "Azië", /sarvam/, ["snel"], ["Sterk in Indiase talen"], ["Weinig gratis aanbod"]),
  F("exaone", "EXAONE", "LG AI Research", "Zuid-Korea", "🇰🇷", "Azië", /exaone/, ["denken"], ["Koreaans/Engels, goed in redeneren"], ["Weinig gratis aanbod"]),
  F("falcon", "Falcon", "TII", "Verenigde Arabische Emiraten", "🇦🇪", "Andere regio's", /falcon|tiiuae/, ["snel"],
    ["Open model uit het Midden-Oosten"], ["Minder sterk dan de topmodellen", "Weinig gratis aanbod"]),
  F("jais", "Jais", "Inception / G42", "Verenigde Arabische Emiraten", "🇦🇪", "Andere regio's", /jais/, ["snel"],
    ["Sterk in Arabisch"], ["Weinig gratis aanbod"]),
  F("yandex", "YandexGPT", "Yandex", "Rusland", "🇷🇺", "Andere regio's", /yandex/, ["snel"],
    ["Sterk in Russisch"], ["Russisch bedrijf: geen gevoelige gegevens sturen", "Geen gratis sleutel gevonden"]),
  F("gigachat", "GigaChat", "Sber", "Rusland", "🇷🇺", "Andere regio's", /gigachat/, ["snel"],
    ["Sterk in Russisch"], ["Russisch bedrijf: geen gevoelige gegevens sturen", "Geen gratis sleutel gevonden"]),
];

const GENERIC = new Set(["llama", "openai"]);

// Vereenvoudigde vlaggen als SVG: Windows toont vlag-emoji niet (alleen letters).
const COUNTRY_CODE = { "Verenigde Staten": "US", "Canada": "CA", "Frankrijk": "FR", "Zwitserland": "CH", "Portugal": "PT", "Duitsland": "DE", "China": "CN", "India": "IN", "Zuid-Korea": "KR", "Verenigde Arabische Emiraten": "AE", "Rusland": "RU" };
const h3 = (a, b, c) => `<rect width="30" height="7" fill="${a}"/><rect y="7" width="30" height="6" fill="${b}"/><rect y="13" width="30" height="7" fill="${c}"/>`;
const v3 = (a, b, c) => `<rect width="10" height="20" fill="${a}"/><rect x="10" width="10" height="20" fill="${b}"/><rect x="20" width="10" height="20" fill="${c}"/>`;
const FLAG_SVG = {
  US: `<rect width="30" height="20" fill="#fff"/>${[0, 2, 4, 6, 8, 10, 12].map(i => `<rect y="${i * 20 / 13}" width="30" height="${20 / 13}" fill="#b22234"/>`).join("")}<rect width="13" height="${7 * 20 / 13}" fill="#3c3b6e"/>`,
  CA: `<rect width="30" height="20" fill="#fff"/><rect width="7.5" height="20" fill="#d52b1e"/><rect x="22.5" width="7.5" height="20" fill="#d52b1e"/><path d="M15 4l2 4 2-1-1 5 2-1-1 3h-3v3h-1v-3h-3l-1-3 2 1-1-5 2 1z" fill="#d52b1e"/>`,
  FR: v3("#0055a4", "#fff", "#ef4135"),
  DE: h3("#000", "#dd0000", "#ffce00"),
  RU: h3("#fff", "#0039a6", "#d52b1e"),
  IN: h3("#ff9933", "#fff", "#138808") + `<circle cx="15" cy="10" r="2.4" fill="none" stroke="#000080" stroke-width=".8"/>`,
  CH: `<rect width="30" height="20" fill="#d52b1e"/><rect x="13" y="4" width="4" height="12" fill="#fff"/><rect x="9" y="8" width="12" height="4" fill="#fff"/>`,
  CN: `<rect width="30" height="20" fill="#de2910"/><path d="M6 3l1.2 3.6H11L8 8.8l1.1 3.6L6 10.2 2.9 12.4 4 8.8 1 6.6h3.8z" fill="#ffde00"/>`,
  PT: `<rect width="30" height="20" fill="#da291c"/><rect width="12" height="20" fill="#046a38"/><circle cx="12" cy="10" r="4" fill="#ffe900"/>`,
  KR: `<rect width="30" height="20" fill="#fff"/><path d="M11 10a4 4 0 0 1 8 0z" fill="#cd2e3a"/><path d="M11 10a4 4 0 0 0 8 0z" fill="#0047a0"/>`,
  AE: h3("#00732f", "#fff", "#000") + `<rect width="8" height="20" fill="#ff0000"/>`,
};
export function flagHtml(country) {
  const code = COUNTRY_CODE[country];
  const svg = FLAG_SVG[code];
  return svg ? `<svg class="obs-flag" viewBox="0 0 30 20" role="img" aria-label="Vlag ${country}"><title>${country}</title>${svg}</svg>` : `<span class="obs-flag">🏳️</span>`;
}

export function familyOf(modelId) {
  const id = String(modelId ?? "").toLowerCase();
  // Algemene namen (llama, gpt) laatst: "deepseek-r1-distill-llama" is DeepSeek, "nvidia/llama-nemotron" is Nemotron.
  return FAMILIES.find(f => !GENERIC.has(f.id) && f.match.test(id)) || FAMILIES.find(f => GENERIC.has(f.id) && f.match.test(id)) || null;
}

export const regionOf = modelId => familyOf(modelId)?.region || classifyModel(modelId);

export function ensureObservatory(data) {
  data.observatory ??= {};
  const o = data.observatory;
  if (!o.models || typeof o.models !== "object") o.models = {};
  for (const k of Object.keys(o.models)) if (!Array.isArray(o.models[k])) delete o.models[k];
  o.filters ??= {};
  o.filters.region ??= ""; o.filters.country ??= ""; o.filters.task ??= ""; o.filters.query ??= "";
  o.filters.onlyAvailable ??= false;
  return o;
}

/** Leest de modellijst van elke provider met sleutel. Geeft een korte samenvatting terug. */
export async function scanModels(data, runtime, invoke) {
  const o = ensureObservatory(data);
  await refreshConnections(runtime, invoke);
  const errors = [];
  let total = 0;
  for (const p of runtime.providers.filter(p => p.has_key)) {
    try {
      const models = (await invoke("cloud_list_models", { provider: p.id })).filter(isUsefulModel);
      o.models[p.id] = models;
      runtime.models[p.id] = models;
      total += models.length;
    } catch (e) { errors.push(`${p.label || p.id}: ${String(e?.message ?? e)}`); }
  }
  o.claude = !!runtime.cli.find(s => s.tool === "claude")?.available;
  o.scannedAt = new Date().toISOString();
  const keys = runtime.providers.filter(p => p.has_key).length;
  return { total, errors, keys };
}

/** Per familie: welke modellen je gratis kunt gebruiken (provider + model). */
export function availability(o) {
  const map = Object.fromEntries(FAMILIES.map(f => [f.id, []]));
  let unknown = 0;
  for (const [provider, models] of Object.entries(o.models || {})) {
    for (const model of models) {
      const f = familyOf(model);
      if (f) map[f.id].push({ provider, model }); else unknown++;
    }
  }
  if (o.claude) map.claude.unshift({ cli: "claude", model: "Claude via je abonnement" });
  return { map, unknown };
}

/** Huidige raad: leden per regio en per specialiteit, en hoeveel er nog nodig zijn. */
export function councilNeeds(data, claudeAvailable = true) {
  const prefs = ensureCouncilPrefs(data);
  const members = prefs.councilMembers.map(m => ({ ...m, family: familyOf(m.model) }));
  if (claudeAvailable && prefs.claudeRole !== "uit") members.push({ provider: "cli", model: "Claude", family: FAMILIES.find(f => f.id === "claude") });
  const regions = REGIONS.map(r => {
    const have = members.filter(m => (m.family?.region || classifyModel(m.model)) === r).length;
    return { region: r, have, need: Math.max(0, REGION_TARGET - have) };
  });
  const specialists = SPECIALTIES.map(s => {
    const who = members.filter(m => m.family?.tasks.includes(s.id));
    return { ...s, have: who.length, need: Math.max(0, SPECIALIST_TARGET - who.length), who: who.map(m => m.model) };
  });
  return { regions, specialists, memberCount: prefs.councilMembers.length, max: MAX_MEMBERS };
}

export function filterFamilies(o, avail) {
  const f = o.filters;
  const q = f.query.trim().toLowerCase();
  return FAMILIES.filter(x =>
    (!f.region || x.region === f.region) &&
    (!f.country || x.country === f.country) &&
    (!f.task || x.tasks.includes(f.task)) &&
    (!f.onlyAvailable || avail.map[x.id].length) &&
    (!q || [x.name, x.maker, x.country, x.region, ...avail.map[x.id].map(a => a.model)].join(" ").toLowerCase().includes(q))
  ).sort((a, b) => (avail.map[b.id].length ? 1 : 0) - (avail.map[a.id].length ? 1 : 0));
}

const providerLabel = id => CLOUD_PROVIDERS.find(p => p.id === id)?.label.split(" (")[0] || id;

function familyCard(f, list, prefs, esc) {
  const inCouncil = prefs.councilMembers.filter(m => familyOf(m.model)?.id === f.id);
  const cloud = list.filter(a => a.provider);
  const tasks = f.tasks.map(t => SPECIALTIES.find(s => s.id === t)).map(s => `<span class="obs-chip">${s.icon} ${esc(s.label)}</span>`).join("");
  const add = cloud.length
    ? `<div class="obs-add"><select data-obs-model="${f.id}">${cloud.map(a => `<option value="${esc(a.provider + "|" + a.model)}">${esc(a.model)} · ${esc(providerLabel(a.provider))}</option>`).join("")}</select><button class="primary" data-obs-add="${f.id}">＋ Aan raad</button></div>`
    : list.length ? `<small class="obs-ok">✓ Beschikbaar via je Claude-abonnement</small>` : `<small class="obs-muted">Niet gevonden met je gratis sleutels.</small>`;
  return `<article class="obs-card ${list.length ? "" : "off"}"><div class="obs-head">${flagHtml(f.country)}<div><b>${esc(f.name)}</b><small>${esc(f.maker)} · ${esc(f.country)} · ${esc(f.region)}</small></div>${list.length ? `<span class="pill conn-ok">${list.length} beschikbaar</span>` : ""}${inCouncil.length ? `<span class="pill obs-in">In je raad: ${inCouncil.length}</span>` : ""}</div><div class="obs-tasks">${tasks}</div><ul class="obs-pm">${f.plus.map(p => `<li class="plus">＋ ${esc(p)}</li>`).join("")}${f.minus.map(p => `<li class="minus">－ ${esc(p)}</li>`).join("")}</ul>${add}</article>`;
}

export function observatoryView(data, runtime, esc) {
  const o = ensureObservatory(data);
  const prefs = ensureCouncilPrefs(data);
  const avail = availability(o);
  const needs = councilNeeds(data, o.claude ?? true);
  const families = filterFamilies(o, avail);
  const countries = [...new Set(FAMILIES.map(f => f.country))].sort();
  const opt = (v, label, cur) => `<option value="${esc(v)}" ${cur === v ? "selected" : ""}>${esc(label)}</option>`;
  const scanned = o.scannedAt ? `Laatste scan: ${new Date(o.scannedAt).toLocaleString("nl-BE")} · ${Object.values(o.models).reduce((n, l) => n + l.length, 0)} modellen${avail.unknown ? ` (${avail.unknown} zonder bekende familie)` : ""}` : "Nog niet gescand.";
  const regionRow = needs.regions.map(r => `<div class="obs-need ${r.need ? "todo" : "done"}"><b>${esc(r.region)}</b><span>${r.have}/${REGION_TARGET}</span><small>${r.need ? `nog ${r.need} nodig` : "✓ volledig"}</small></div>`).join("");
  const specRow = needs.specialists.map(s => `<div class="obs-need ${s.need ? "todo" : "done"}"><b>${s.icon} ${esc(s.label)}</b><span>${s.have}/${SPECIALIST_TARGET}</span><small>${s.need ? `nog ${s.need} specialist${s.need > 1 ? "en" : ""} nodig` : "✓ volledig"}${s.built ? "" : " · functie komt later"}</small></div>`).join("");
  return `<div class="obs">
  <div class="intro"><div><h2>AI-observatorium</h2><p>Scan je gratis sleutels: The Council zoekt zelf welke AI's je kunt gebruiken, met land, sterktes en zwaktes.</p></div><button class="primary obs-scan" id="obs-scan" ${runtime.busy.obsScan ? "disabled" : ""}>${runtime.busy.obsScan ? "Scannen…" : "🔍 Scan naar AI's"}</button></div>
  ${runtime.results.obsScan ? `<div class="conn-result ${runtime.results.obsScan.ok ? "ok" : "err"}"><p>${esc(runtime.results.obsScan.text)}</p></div>` : ""}
  <div class="panel"><h3>Wat je raad nog nodig heeft</h3><p class="obs-sub">Per regio ${REGION_TARGET} leden en per taak minstens ${SPECIALIST_TARGET} specialisten. Claude telt mee als voorzitter. Een ronde gebruikt nu maximaal ${needs.max} gratis leden tegelijk (je hebt er ${needs.memberCount}).</p><div class="obs-needs">${regionRow}</div><div class="obs-needs">${specRow}</div></div>
  <div class="obs-filters"><input id="obs-q" class="search" placeholder="Zoek model, maker of land…" value="${esc(o.filters.query)}"><select id="obs-region">${opt("", "Alle regio's", o.filters.region)}${REGIONS.map(r => opt(r, r, o.filters.region)).join("")}</select><select id="obs-country">${opt("", "Alle landen", o.filters.country)}${countries.map(c => opt(c, c, o.filters.country)).join("")}</select><select id="obs-task">${opt("", "Alle taken", o.filters.task)}${SPECIALTIES.map(s => opt(s.id, s.icon + " " + s.label, o.filters.task)).join("")}</select><label class="obs-check"><input type="checkbox" id="obs-avail" ${o.filters.onlyAvailable ? "checked" : ""}> Alleen beschikbaar</label></div>
  <small class="obs-muted">${esc(scanned)} · Plus- en minpunten: startlijst van ${OBS_UPDATED}, algemeen bekend, nog niet gemeten.</small>
  <div class="obs-grid">${families.map(f => familyCard(f, avail.map[f.id], prefs, esc)).join("") || `<p class="obs-muted">Geen AI's met deze filters.</p>`}</div>
</div>`;
}

export function bindObservatory({ getData, runtime, invoke, save, addLog, rerender }) {
  const $ = s => document.querySelector(s);
  const o = () => ensureObservatory(getData());
  const scan = $("#obs-scan");
  if (scan) scan.onclick = async () => {
    runtime.busy.obsScan = true; runtime.results.obsScan = null; rerender();
    try {
      const r = await scanModels(getData(), runtime, invoke);
      runtime.results.obsScan = r.keys
        ? { ok: !r.errors.length, text: `${r.total} bruikbare modellen gevonden via ${r.keys} sleutel(s).${r.errors.length ? " Fouten: " + r.errors.join("; ") : ""}` }
        : { ok: false, text: "Geen gratis sleutels gevonden. Voeg er eerst een toe bij AI-verbindingen." };
      addLog(`AI-scan: ${r.total} modellen`);
      save();
    } catch (e) { runtime.results.obsScan = { ok: false, text: String(e?.message ?? e) }; }
    runtime.busy.obsScan = false; rerender();
  };
  const setFilter = (key, value) => { o().filters[key] = value; save(); rerender(); };
  const q = $("#obs-q");
  if (q) q.oninput = () => {
    o().filters.query = q.value; save();
    const pos = q.selectionStart; rerender();
    const again = $("#obs-q"); if (again) { again.focus(); again.setSelectionRange(pos, pos); }
  };
  for (const [sel, key] of [["#obs-region", "region"], ["#obs-country", "country"], ["#obs-task", "task"]]) {
    const el = $(sel); if (el) el.onchange = () => setFilter(key, el.value);
  }
  const av = $("#obs-avail"); if (av) av.onchange = () => setFilter("onlyAvailable", av.checked);
  document.querySelectorAll("[data-obs-add]").forEach(b => b.onclick = () => {
    const sel = document.querySelector(`[data-obs-model="${b.dataset.obsAdd}"]`);
    if (!sel?.value) return;
    const [provider, ...rest] = sel.value.split("|");
    const model = rest.join("|");
    const err = addMember(getData(), provider, model);
    runtime.results.obsScan = err ? { ok: false, text: err } : { ok: true, text: `${model} zit nu in je raad.` };
    if (!err) addLog("Raadslid toegevoegd via observatorium: " + model);
    save(); rerender();
  });
}
