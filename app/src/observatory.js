// AI-observatorium (Kandidaten-pagina), kleine versie 2026-12-14 door Claude.
// - "Scan naar AI's" leest de modellijsten van je gratis sleutels; je hoeft niets zelf in te voeren.
// - Elk gevonden model wordt aan een modelfamilie gekoppeld (land, vlag, regio, plus- en minpunten, specialiteiten).
// - Toont hoeveel leden je per regio (5) en specialisten per taak (3) nog nodig hebt.
// Plus- en minpunten zijn een startlijst op basis van algemeen bekende eigenschappen, NIET gemeten.
// The Council kan deze lijst later zelf bijwerken (roadmap fase 8).

import { CLOUD_PROVIDERS, isUsefulModel, refreshConnections, classifyModel } from "./connections.js";
import { ensureCouncilPrefs, addMember, benchMember, unbenchMember, memberKey, MAX_MEMBERS, MAX_BENCH, PER_ROUND_OPTIONS } from "./council-round.js";
import { SPECIALIST_ROLES, ensureSpecialistTeams, assignToRole, autoFillSpecialistTeams, entryId, SPECIALIST_TEAM_SIZE, TEAM_SIZES } from "./specialist-teams.js";

export const OBS_UPDATED = "2026-12-14";
export const REGION_TARGET = 5;
export const SPECIALIST_TARGET = 3;
export const REGIONS = ["Europa", "Azië", "Amerika's", "Andere regio's"];

export const SPECIALTIES = [
  { id: "denken", label: "Moeilijke vragen", icon: "🧠", built: true },
  { id: "snel", label: "Snel bulkwerk", icon: "⚡", built: true },
  { id: "code", label: "Programmeren", icon: "💻", built: true },
  { id: "scherm", label: "Beelden / scherm", icon: "🖥️", built: true },
  { id: "spraak", label: "Spraak", icon: "🎙️", built: true },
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
  // Uitbreiding 2026-12-15 (eigenaar: "alle mogelijke AI's in de lijst", ook Japans en Russisch).
  F("tpro", "T-Pro", "T-Bank", "Rusland", "🇷🇺", "Andere regio's", /t-pro|t-lite|tbank/, ["denken"], ["Russisch, open gewichten (Qwen-basis)"], ["Russisch bedrijf: geen gevoelige gegevens sturen", "Alleen lokaal"]),
  F("elyza", "ELYZA", "ELYZA", "Japan", "🇯🇵", "Azië", /elyza/, ["snel"], ["Sterk in Japans", "Lokaal te downloaden (8B)"], ["Klein model, zwakker in Nederlands"]),
  F("swallow", "Swallow", "Institute of Science Tokyo", "Japan", "🇯🇵", "Azië", /swallow/, ["snel"], ["Japans, open gewichten"], ["Alleen lokaal", "Zwakker in Nederlands"]),
  F("plamo", "PLaMo", "Preferred Networks", "Japan", "🇯🇵", "Azië", /plamo/, ["snel"], ["Japans bedrijf, open kleine modellen"], ["Alleen lokaal", "Zwakker in Nederlands"]),
  F("llmjp", "LLM-jp", "NII", "Japan", "🇯🇵", "Azië", /llm-jp/, ["snel"], ["Japans onderzoeksmodel, open"], ["Alleen lokaal"]),
  F("hyperclova", "HyperCLOVA X", "Naver", "Zuid-Korea", "🇰🇷", "Azië", /hyperclova|clova/, ["snel"], ["Koreaans, kleine open SEED-modellen"], ["Alleen lokaal"]),
  F("solar", "Solar", "Upstage", "Zuid-Korea", "🇰🇷", "Azië", /solar/, ["snel"], ["Goed voor zijn grootte"], ["Weinig gratis aanbod"]),
  F("kanana", "Kanana", "Kakao", "Zuid-Korea", "🇰🇷", "Azië", /kanana/, ["snel"], ["Koreaans, open"], ["Alleen lokaal"]),
  F("sealion", "SEA-LION", "AI Singapore", "Singapore", "🇸🇬", "Azië", /sea-?lion/, ["snel"], ["Zuidoost-Aziatische talen"], ["Alleen lokaal"]),
  F("typhoon", "Typhoon", "SCB 10X", "Thailand", "🇹🇭", "Azië", /typhoon/, ["snel"], ["Thais"], ["Alleen lokaal"]),
  F("allam", "ALLaM", "SDAIA", "Saoedi-Arabië", "🇸🇦", "Andere regio's", /allam/, ["snel"], ["Arabisch"], ["Weinig gratis aanbod"]),
  F("poro", "Poro / Viking", "Silo AI / AMD", "Finland", "🇫🇮", "Europa", /poro|viking/, ["snel"], ["Noordse talen, Europees"], ["Alleen lokaal", "Ouder"]),
  F("bielik", "Bielik", "SpeakLeash", "Polen", "🇵🇱", "Europa", /bielik/, ["snel"], ["Pools, Europees open model"], ["Alleen lokaal"]),
  F("salamandra", "Salamandra", "Barcelona Supercomputing Center", "Spanje", "🇪🇸", "Europa", /salamandra/, ["snel"], ["35 Europese talen"], ["Alleen lokaal", "Zwakker dan topmodellen"]),
  F("grok", "Grok", "xAI", "Verenigde Staten", "🇺🇸", "Amerika's", /grok/, ["denken"], ["Sterk in redeneren"], ["Zelden gratis"]),
  // Uitbreiding Latijns-Amerika en Japan (eigenaar 2026-12-15: betere wereldwijde dekking).
  F("sabia", "Sabiá", "Maritaca AI", "Brazilië", "🇧🇷", "Amerika's", /sabia|maritaca/, ["snel", "denken"],
    ["Zuid-Amerikaans model, sterk in Portugees en Latijns-Amerikaanse context", "Ontwikkeld in Brazilië"],
    ["Zelden gratis via internationale gateways", "Minder sterk in Nederlands"]),
  F("latamgpt", "Latam-GPT", "CENIA", "Chili", "🇨🇱", "Amerika's", /latam-?gpt|cenia/, ["snel"],
    ["Open Latijns-Amerikaans initiatief (Spaans & Portugees)", "Regionale vertegenwoordiging Zuid-Amerika"],
    ["Nog in ontwikkeling / beperkt gratis aanbod", "Minder sterk in Nederlands"]),
  F("rakuten", "Rakuten AI", "Rakuten", "Japan", "🇯🇵", "Azië", /rakutenai|rakuten-ai/, ["snel", "denken"],
    ["Japans open-weight model (Rakuten AI 2.0 / 3.0)", "Sterk in Japans en Engels"],
    ["Beperkt gratis cloud-aanbod", "Minder sterk in Nederlands"]),
];

// Lokaal te downloaden via Ollama (Ollama-bibliotheek of hf.co GGUF). Namen gecontroleerd op 2026-12-15 waar
// aangegeven; bibliotheek-tags kunnen veranderen. Downloaden gebeurt in de app (ollama_pull).
export const LOCAL_PICKS = {
  qwen: "qwen3:8b", deepseek: "deepseek-r1:8b", llama: "llama3.1:8b", gemma: "gemma3:4b", mistral: "mistral:7b",
  phi: "phi4-mini", granite: "granite3.3:8b", falcon: "falcon3:7b", exaone: "exaone3.5:7.8b", glm: "glm4:9b",
  olmo: "olmo2:7b", command: "command-r7b", hermes: "hermes3:8b", internlm: "internlm2:7b", openai: "gpt-oss:20b",
  // Europese open-weight GGUF-modellen (gratis en privé via Ollama, 6 Europese landen):
  eurollm: "hf.co/bartowski/EuroLLM-9B-Instruct-GGUF:Q4_K_M",
  apertus: "hf.co/unsloth/Apertus-8B-Instruct-2509-GGUF:UD-Q4_K_XL",
  bielik: "hf.co/speakleash/Bielik-11B-v3.1-Instruct-GGUF:Q4_K_M",
  salamandra: "hf.co/tensorblock/salamandra-7b-instruct-GGUF:Q4_K_M",
  teuken: "hf.co/mradermacher/Teuken-7B-instruct-commercial-v0.4-GGUF:Q4_K_M",
  yandex: "hf.co/yandex/YandexGPT-5-Lite-8B-instruct-GGUF",
  gigachat: "hf.co/ai-sage/GigaChat-20B-A3B-instruct-GGUF",
  elyza: "hf.co/elyza/Llama-3-ELYZA-JP-8B-GGUF",
};

/**
 * Gecureerde Europese lokale modelbibliotheek (Issue #31): uitsluitend echt in Europa ontwikkelde
 * open-weight modellen (géén Amerikaanse/Chinese modellen die enkel in de EU worden gehost).
 */
export const EUROPEAN_LOCAL_CATALOG = [
  {
    id: "mistral-7b",
    familyId: "mistral",
    name: "Mistral 7B Instruct",
    developer: "Mistral AI",
    country: "Frankrijk",
    originType: "Eigen Europees basismodel",
    paramsB: 7,
    languages: "NL, EN, FR, DE, ES, IT",
    license: "Apache 2.0",
    capabilities: ["snel", "code"],
    quantization: "Q4_K_M (Ollama standaard)",
    pullTag: "mistral:7b",
    downloadable: true,
    diskGb: 4.1,
    minRamGb: 8,
    sourceUrl: "https://ollama.com/library/mistral",
    checkedAt: "2026-12-15",
  },
  {
    id: "apertus-8b",
    familyId: "apertus",
    name: "Apertus 8B Instruct (2509)",
    developer: "Swiss AI Initiative (ETH Zürich / EPFL)",
    country: "Zwitserland",
    originType: "Eigen Europees basismodel (volledig open data)",
    paramsB: 8,
    languages: "1000+ talen incl. NL/DE/FR/EN",
    license: "Apache 2.0",
    capabilities: ["snel", "denken"],
    quantization: "UD-Q4_K_XL (GGUF)",
    pullTag: "hf.co/unsloth/Apertus-8B-Instruct-2509-GGUF:UD-Q4_K_XL",
    downloadable: true,
    diskGb: 5.2,
    minRamGb: 8,
    sourceUrl: "https://huggingface.co/unsloth/Apertus-8B-Instruct-2509-GGUF",
    checkedAt: "2026-12-15",
  },
  {
    id: "eurollm-9b",
    familyId: "eurollm",
    name: "EuroLLM 9B Instruct",
    developer: "EuroLLM Consortium (Unbabel / IST / EU)",
    country: "Portugal",
    originType: "Eigen Europees basismodel",
    paramsB: 9,
    languages: "Alle 24 officiële EU-talen incl. Nederlands",
    license: "Apache 2.0",
    capabilities: ["snel", "denken"],
    quantization: "Q4_K_M (GGUF)",
    pullTag: "hf.co/bartowski/EuroLLM-9B-Instruct-GGUF:Q4_K_M",
    downloadable: true,
    diskGb: 5.6,
    minRamGb: 12,
    sourceUrl: "https://huggingface.co/bartowski/EuroLLM-9B-Instruct-GGUF",
    checkedAt: "2026-12-15",
  },
  {
    id: "salamandra-7b",
    familyId: "salamandra",
    name: "Salamandra 7B Instruct",
    developer: "Barcelona Supercomputing Center (ALIA)",
    country: "Spanje",
    originType: "Eigen Europees basismodel",
    paramsB: 7,
    languages: "35 Europese talen incl. NL, ES, CA, FR",
    license: "Apache 2.0",
    capabilities: ["snel"],
    quantization: "Q4_K_M (GGUF)",
    pullTag: "hf.co/tensorblock/salamandra-7b-instruct-GGUF:Q4_K_M",
    downloadable: true,
    diskGb: 4.7,
    minRamGb: 8,
    sourceUrl: "https://huggingface.co/tensorblock/salamandra-7b-instruct-GGUF",
    checkedAt: "2026-12-15",
  },
  {
    id: "bielik-11b",
    familyId: "bielik",
    name: "Bielik 11B v3.1 Instruct",
    developer: "SpeakLeash / ACK Cyfronet AGH",
    country: "Polen",
    originType: "Europees (gebaseerd op Mistral-architectuur)",
    paramsB: 11,
    languages: "Pools + Europese talen",
    license: "Apache 2.0",
    capabilities: ["snel", "denken"],
    quantization: "Q4_K_M (GGUF)",
    pullTag: "hf.co/speakleash/Bielik-11B-v3.1-Instruct-GGUF:Q4_K_M",
    downloadable: true,
    diskGb: 6.8,
    minRamGb: 16,
    sourceUrl: "https://huggingface.co/speakleash/Bielik-11B-v3.1-Instruct-GGUF",
    checkedAt: "2026-12-15",
  },
  {
    id: "teuken-7b",
    familyId: "teuken",
    name: "Teuken 7B Instruct v0.4",
    developer: "OpenGPT-X (Fraunhofer / Forschungszentrum Jülich)",
    country: "Duitsland",
    originType: "Eigen Europees basismodel",
    paramsB: 7,
    languages: "24 EU-talen incl. DE, NL, EN, FR",
    license: "Apache 2.0",
    capabilities: ["snel"],
    quantization: "Q4_K_M (GGUF)",
    pullTag: "hf.co/mradermacher/Teuken-7B-instruct-commercial-v0.4-GGUF:Q4_K_M",
    downloadable: true,
    diskGb: 4.5,
    minRamGb: 8,
    sourceUrl: "https://huggingface.co/mradermacher/Teuken-7B-instruct-commercial-v0.4-GGUF",
    checkedAt: "2026-12-15",
  },
  {
    id: "poro-34b",
    familyId: "poro",
    name: "Poro 34B (Noords)",
    developer: "Silo AI / TurkuNLP",
    country: "Finland",
    originType: "Eigen Europees basismodel",
    paramsB: 34,
    languages: "Fins, Zweeds, Noors, Engels, code",
    license: "Apache 2.0",
    capabilities: ["denken", "code"],
    quantization: "Geen geverifieerde lichte Ollama-tag",
    pullTag: "",
    downloadable: false,
    unavailableReason: "34B vereist 24+ GB RAM/VRAM; nog geen licht Q4 Ollama-pullpad geverifieerd.",
    diskGb: 20.5,
    minRamGb: 24,
    sourceUrl: "https://huggingface.co/LumiOpen/Poro-34B-chat",
    checkedAt: "2026-12-15",
  },
];

/** Controleert eerlijk of een catalogusmodel echt in Ollama's geïnstalleerde modellijst voorkomt. */
export function isLocalModelInstalled(entry, installedModels = []) {
  if (!entry || !Array.isArray(installedModels) || !installedModels.length) return false;
  const tag = String(entry.pullTag || "").toLowerCase();
  const baseTag = tag.split(":")[0];
  const fam = String(entry.familyId || "").toLowerCase();
  return installedModels.some(raw => {
    const m = String(raw || "").toLowerCase();
    if (tag && (m === tag || m.startsWith(baseTag))) return true;
    return fam && m.includes(fam);
  });
}

/** Hardware-advies op basis van beschikbaar geheugen (best-effort; veronderstelt nooit dat elke pc alles draait). */
export function assessHardwareFit(entry, deviceRamGb = null) {
  const ram = Number(deviceRamGb) || Number(globalThis.navigator?.deviceMemory) || 0;
  if (!entry) return { tier: "unknown", label: "Onbekend" };
  if (!ram) {
    return { tier: "check", label: `~${entry.diskGb} GB schijf · aanbevolen ${entry.minRamGb}+ GB RAM` };
  }
  // navigator.deviceMemory wordt door browsers vaak op 8 GB gecapped; toon eerlijk onderscheid.
  if (entry.minRamGb <= ram) {
    return { tier: "good", label: `✓ Past op deze pc (~${entry.diskGb} GB schijf, min ${entry.minRamGb} GB RAM)` };
  }
  return { tier: "heavy", label: `⚠️ Zwaar (~${entry.diskGb} GB schijf · vereist ${entry.minRamGb}+ GB RAM)` };
}

/** Filtert en sorteert de Europese lokale modelbibliotheek op zoekterm, land, max grootte en capaciteit. */
export function filterEuropeanCatalog({ query = "", country = "", maxDiskGb = 0, capability = "", onlyDownloadable = false } = {}) {
  const q = String(query || "").trim().toLowerCase();
  return EUROPEAN_LOCAL_CATALOG.filter(e =>
    (!country || e.country === country) &&
    (!maxDiskGb || e.diskGb <= Number(maxDiskGb)) &&
    (!capability || e.capabilities.includes(capability)) &&
    (!onlyDownloadable || e.downloadable) &&
    (!q || [e.name, e.developer, e.country, e.languages, e.license, e.originType].join(" ").toLowerCase().includes(q))
  );
}

// Scores 1-10: schatting door Claude op 2026-12-14 op basis van algemeen bekende eigenschappen, NIET gemeten.
// [denken, code, snel, nederlands, beelden, tools/integraties] + belangrijkste functies/integraties.
export const SCORE_KEYS = [
  { id: "denken", label: "Denken", weight: 2 }, { id: "code", label: "Code", weight: 1 }, { id: "snel", label: "Snelheid", weight: 1 },
  { id: "nl", label: "Nederlands", weight: 1 }, { id: "beeld", label: "Beelden", weight: 1 }, { id: "tools", label: "Tools/plugins", weight: 1 },
];
const S = (d, c, sn, nl, b, t, features) => ({ scores: { denken: d, code: c, snel: sn, nl, beeld: b, tools: t }, features });
export const SCORES = {
  gemini: S(9, 8, 9, 8, 9, 8, "Live spraak, beelden en video, Google Zoeken, zeer lange context"),
  gemma: S(5, 5, 8, 6, 6, 3, "Open model, draait ook lokaal"),
  claude: S(10, 10, 6, 9, 8, 10, "Claude Code, MCP-plugins, skills, projecten, bestanden"),
  openai: S(8, 7, 8, 6, 2, 7, "Tool-aanroepen, instelbaar redeneren"),
  llama: S(6, 6, 9, 6, 6, 5, "Llama 4 begrijpt beelden; draait ook lokaal"),
  nemotron: S(7, 6, 6, 5, 3, 5, "Afgeleid van Llama, getraind op nauwkeurigheid"),
  phi: S(5, 5, 8, 4, 4, 3, "Klein, draait lokaal"),
  command: S(6, 5, 7, 7, 2, 7, "Zoeken in documenten (RAG) en tools"),
  granite: S(5, 6, 7, 5, 4, 6, "Bedrijfsgericht, open licentie"),
  hermes: S(6, 5, 7, 5, 2, 6, "Volgt instructies en tool-formaten goed"),
  olmo: S(5, 4, 7, 4, 2, 3, "Volledig open onderzoeksmodel"),
  mistral: S(7, 8, 8, 8, 7, 7, "Devstral/Codestral voor code, Pixtral voor beelden"),
  apertus: S(5, 4, 6, 7, 1, 2, "Volledig open, meer dan 1000 talen"),
  eurollm: S(4, 3, 7, 7, 1, 2, "Alle officiële EU-talen"),
  teuken: S(4, 3, 6, 6, 1, 2, "Europese talen"),
  aleph: S(5, 3, 5, 6, 2, 4, "Bedrijfsgericht, Duits"),
  qwen: S(8, 9, 8, 7, 8, 8, "Qwen-Coder voor code, Qwen-VL voor beelden"),
  deepseek: S(9, 8, 5, 7, 2, 6, "R1 met zichtbaar redeneren"),
  kimi: S(8, 9, 7, 6, 5, 9, "Sterk in taken met tools (agent)"),
  glm: S(8, 8, 7, 6, 6, 8, "Agent- en codetaken"),
  minimax: S(7, 7, 6, 5, 4, 7, "Zeer lange context"),
  hunyuan: S(6, 5, 6, 4, 6, 4, "Chinees, ook beelden"),
  ernie: S(6, 5, 6, 4, 6, 4, "Chinees, ook beelden"),
  step: S(6, 5, 6, 4, 6, 4, "Chinees, ook beelden"),
  internlm: S(5, 5, 6, 4, 6, 3, "Open onderzoeksmodel"),
  baichuan: S(5, 4, 6, 4, 2, 3, "Chinees"),
  sarvam: S(5, 4, 6, 3, 2, 3, "Indiase talen"),
  exaone: S(7, 6, 6, 4, 2, 4, "Koreaans/Engels redeneren"),
  falcon: S(5, 4, 7, 5, 2, 3, "Open model"),
  jais: S(4, 3, 6, 3, 1, 2, "Arabisch"),
  yandex: S(5, 4, 6, 4, 2, 3, "Russisch"),
  gigachat: S(5, 4, 6, 4, 4, 3, "Russisch, ook beelden"),
  tpro: S(6, 5, 6, 4, 1, 3, "Russisch, lokaal"),
  elyza: S(4, 3, 7, 3, 1, 2, "Japans, lokaal"),
  swallow: S(5, 4, 6, 3, 1, 2, "Japans, lokaal"),
  plamo: S(4, 3, 7, 2, 1, 2, "Japans, lokaal"),
  llmjp: S(4, 3, 6, 2, 1, 2, "Japans, lokaal"),
  hyperclova: S(4, 3, 7, 3, 3, 2, "Koreaans, lokaal"),
  solar: S(5, 4, 7, 4, 1, 3, "Compact, Koreaans/Engels"),
  kanana: S(4, 3, 7, 3, 1, 2, "Koreaans, lokaal"),
  sealion: S(4, 3, 7, 3, 1, 2, "Zuidoost-Aziatische talen"),
  typhoon: S(4, 3, 7, 3, 2, 2, "Thais"),
  allam: S(4, 3, 6, 3, 1, 2, "Arabisch"),
  poro: S(3, 3, 6, 4, 1, 2, "Noordse talen"),
  bielik: S(4, 3, 7, 4, 1, 2, "Pools"),
  salamandra: S(3, 2, 7, 5, 1, 2, "Europese talen"),
  grok: S(9, 8, 7, 7, 7, 7, "Zoeken op X, beelden"),
  sabia: S(6, 5, 7, 4, 2, 4, "Brazilië, Portugees/Engels"),
  latamgpt: S(5, 4, 7, 3, 1, 3, "Chili / Latijns-Amerika, Spaans/Portugees"),
  rakuten: S(6, 5, 7, 3, 2, 4, "Japan, open-weight instruct/MoE"),
};

// Hoe zeker is de schatting? hoog = veel publieke vergelijkingen, laag = weinig of geen.
const HIGH = new Set(["gemini", "claude", "openai", "llama", "qwen", "deepseek", "mistral", "gemma", "grok"]);
const LOW = new Set(["elyza", "swallow", "plamo", "llmjp", "hyperclova", "kanana", "sealion", "typhoon", "allam", "poro", "bielik", "salamandra", "teuken", "eurollm", "apertus", "aleph", "baichuan", "step", "ernie", "hunyuan", "jais", "sarvam", "yandex", "gigachat", "tpro", "sabia", "latamgpt", "rakuten"]);
export const confidenceOf = id => HIGH.has(id) ? "hoog" : LOW.has(id) ? "laag" : "middel";

/** Totaalscore 0-100 (denken telt dubbel) of één categorie x10. */
export function scoreOf(familyId, key = "totaal") {
  const s = SCORES[familyId]?.scores;
  if (!s) return 0;
  if (key !== "totaal") return (s[key] ?? 0) * 10;
  const w = SCORE_KEYS.reduce((n, k) => n + k.weight, 0);
  return Math.round(SCORE_KEYS.reduce((n, k) => n + k.weight * s[k.id], 0) / w * 10);
}

const GENERIC = new Set(["llama", "openai"]);

// Vereenvoudigde vlaggen als SVG: Windows toont vlag-emoji niet (alleen letters).
const COUNTRY_CODE = { "Japan": "JP", "Singapore": "SG", "Thailand": "TH", "Saoedi-Arabië": "SA", "Finland": "FI", "Polen": "PL", "Spanje": "ES", "Verenigde Staten": "US", "Canada": "CA", "Brazilië": "BR", "Chili": "CL", "Frankrijk": "FR", "Zwitserland": "CH", "Portugal": "PT", "Duitsland": "DE", "China": "CN", "India": "IN", "Zuid-Korea": "KR", "Verenigde Arabische Emiraten": "AE", "Rusland": "RU" };
const h3 = (a, b, c) => `<rect width="30" height="7" fill="${a}"/><rect y="7" width="30" height="6" fill="${b}"/><rect y="13" width="30" height="7" fill="${c}"/>`;
const v3 = (a, b, c) => `<rect width="10" height="20" fill="${a}"/><rect x="10" width="10" height="20" fill="${b}"/><rect x="20" width="10" height="20" fill="${c}"/>`;
const FLAG_SVG = {
  US: `<rect width="30" height="20" fill="#fff"/>${[0, 2, 4, 6, 8, 10, 12].map(i => `<rect y="${i * 20 / 13}" width="30" height="${20 / 13}" fill="#b22234"/>`).join("")}<rect width="13" height="${7 * 20 / 13}" fill="#3c3b6e"/>`,
  CA: `<rect width="30" height="20" fill="#fff"/><rect width="7.5" height="20" fill="#d52b1e"/><rect x="22.5" width="7.5" height="20" fill="#d52b1e"/><path d="M15 4l2 4 2-1-1 5 2-1-1 3h-3v3h-1v-3h-3l-1-3 2 1-1-5 2 1z" fill="#d52b1e"/>`,
  BR: `<rect width="30" height="20" fill="#009c3b"/><polygon points="15,2 28,10 15,18 2,10" fill="#ffdf00"/><circle cx="15" cy="10" r="4" fill="#002776"/>`,
  CL: `<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#d52b1e"/><rect width="10" height="10" fill="#0039a6"/><circle cx="5" cy="5" r="2" fill="#fff"/>`,
  FR: v3("#0055a4", "#fff", "#ef4135"),
  DE: h3("#000", "#dd0000", "#ffce00"),
  RU: h3("#fff", "#0039a6", "#d52b1e"),
  IN: h3("#ff9933", "#fff", "#138808") + `<circle cx="15" cy="10" r="2.4" fill="none" stroke="#000080" stroke-width=".8"/>`,
  CH: `<rect width="30" height="20" fill="#d52b1e"/><rect x="13" y="4" width="4" height="12" fill="#fff"/><rect x="9" y="8" width="12" height="4" fill="#fff"/>`,
  CN: `<rect width="30" height="20" fill="#de2910"/><path d="M6 3l1.2 3.6H11L8 8.8l1.1 3.6L6 10.2 2.9 12.4 4 8.8 1 6.6h3.8z" fill="#ffde00"/>`,
  PT: `<rect width="30" height="20" fill="#da291c"/><rect width="12" height="20" fill="#046a38"/><circle cx="12" cy="10" r="4" fill="#ffe900"/>`,
  KR: `<rect width="30" height="20" fill="#fff"/><path d="M11 10a4 4 0 0 1 8 0z" fill="#cd2e3a"/><path d="M11 10a4 4 0 0 0 8 0z" fill="#0047a0"/>`,
  AE: h3("#00732f", "#fff", "#000") + `<rect width="8" height="20" fill="#ff0000"/>`,
  JP: `<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#bc002d"/>`,
  SG: `<rect width="30" height="10" fill="#ef3340"/><rect y="10" width="30" height="10" fill="#fff"/><circle cx="7" cy="5" r="3" fill="#fff"/><circle cx="8.2" cy="5" r="3" fill="#ef3340"/>`,
  TH: `<rect width="30" height="20" fill="#a51931"/><rect y="3.3" width="30" height="13.4" fill="#f4f5f8"/><rect y="6.7" width="30" height="6.6" fill="#2d2a4a"/>`,
  SA: `<rect width="30" height="20" fill="#006c35"/><rect x="8" y="12" width="14" height="1.2" fill="#fff"/>`,
  FI: `<rect width="30" height="20" fill="#fff"/><rect x="8" width="5" height="20" fill="#003580"/><rect y="7.5" width="30" height="5" fill="#003580"/>`,
  PL: `<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#dc143c"/>`,
  ES: `<rect width="30" height="20" fill="#aa151b"/><rect y="5" width="30" height="10" fill="#f1bf00"/>`,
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
  o.filters.sort ??= "totaal"; o.filters.minScore = Number(o.filters.minScore) || 0;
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
      const models = p.id === "ollama"
        ? (runtime.models.ollama || [])
        : (await invoke("cloud_list_models", { provider: p.id })).filter(isUsefulModel);
      o.models[p.id] = models;
      runtime.models[p.id] = models;
      total += models.length;
    } catch (e) { errors.push(`${p.label || p.id}: ${String(e?.message ?? e)}`); }
  }
  o.claude = !!runtime.cli.find(s => s.tool === "claude")?.available;
  o.scannedAt = new Date().toISOString();
  o.needsRescan = false;
  const keys = runtime.providers.filter(p => p.has_key).length;
  return { total, errors, keys };
}

/** Per familie: welke modellen je gratis kunt gebruiken (provider + model). */
export function availability(o, prefs = null, runtime = null) {
  const map = Object.fromEntries(FAMILIES.map(f => [f.id, []]));
  let unknown = 0;
  for (const [provider, models] of Object.entries(o.models || {})) {
    for (const model of models) {
      const f = familyOf(model);
      if (f) map[f.id].push({ provider, model }); else unknown++;
    }
  }
  // Ook zonder scan: modellen die al in je raad of op de bank zitten zijn gekoppeld (owner bug 2026-12-14).
  for (const m of [...(prefs?.councilMembers || []), ...(prefs?.bench || [])]) {
    const f = m?.provider && m?.model ? familyOf(m.model) : null;
    if (f && !map[f.id].some(a => a.provider === m.provider && a.model === m.model)) map[f.id].push({ provider: m.provider, model: m.model });
  }
  const claudeCli = o.claude || !!runtime?.cli?.find?.(c => c.tool === "claude" && c.available);
  if (claudeCli) map.claude.unshift({ cli: "claude", model: "Claude via je abonnement" });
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

/**
 * Stelt de raad automatisch samen uit de gescande modellen: per regio de 5 best scorende
 * (eerst één model per familie), zodat 5/5/5/5 gerespecteerd wordt. Lege zetels blijven leeg als
 * een regio geen gratis modellen heeft. Alle andere bruikbare modellen gaan naar de bank.
 */
export function autoArrange(data) {
  const o = ensureObservatory(data);
  const prefs = ensureCouncilPrefs(data);
  const { map } = availability(o, prefs);
  const ranked = fam => map[fam.id].filter(a => a.provider)
    .sort((a, b) => (/-latest$/.test(b.model) ? 1 : 0) - (/-latest$/.test(a.model) ? 1 : 0));
  const council = [], missing = {};
  for (const region of REGIONS) {
    const fams = FAMILIES.filter(f => f.region === region).sort((a, b) => scoreOf(b.id) - scoreOf(a.id));
    const lists = fams.map(ranked);
    const picks = [];
    for (let round = 0; picks.length < REGION_TARGET && lists.some(l => l.length > round); round++)
      for (const l of lists) if (l[round] && picks.length < REGION_TARGET) picks.push(l[round]);
    council.push(...picks);
    if (picks.length < REGION_TARGET) missing[region] = REGION_TARGET - picks.length;
  }
  const inCouncil = new Set(council.map(memberKey));
  const bench = FAMILIES.slice().sort((a, b) => scoreOf(b.id) - scoreOf(a.id)).flatMap(ranked).filter(a => !inCouncil.has(memberKey(a))).slice(0, MAX_BENCH);
  prefs.councilMembers = council.slice(0, MAX_MEMBERS).map(a => ({ provider: a.provider, model: a.model }));
  prefs.bench = bench.map(a => ({ provider: a.provider, model: a.model }));
  o.arrangedAt = new Date().toISOString();
  return { council: prefs.councilMembers.length, bench: prefs.bench.length, missing };
}

export const arrangeSummary = r => `Raad automatisch samengesteld: ${r.council} leden, ${r.bench} op de bank.${Object.keys(r.missing).length ? " Geen gratis modellen genoeg voor: " + Object.entries(r.missing).map(([k, v]) => `${k} (${v} leeg)`).join(", ") + "." : ""}`;

const REGION_RECRUIT_TIPS = {
  "Europa": "Voeg een gratis Mistral-sleutel toe (AI-verbindingen) of klik hieronder op ⬇ Download in de Europese Lokale Modelbibliotheek (Ollama).",
  "Azië": "Voeg een gratis Groq- of OpenRouter-sleutel toe (AI-verbindingen) voor Qwen, DeepSeek, Kimi en GLM.",
  "Amerika's": "Voeg een gratis Google AI Studio (Gemini)- of Groq-sleutel toe (AI-verbindingen) voor Gemini, Llama en open GPT-modellen.",
  "Andere regio's": "Download gratis Falcon (VAE) of Yandex/T-Pro lokaal via Ollama, of scan OpenRouter voor extra regio-modellen.",
};

/**
 * 1-klik complete Council-rekrutering:
 * - vult max 20 zetels volgens de vaste 5/5/5/5-verdeling (+ reservebank)
 * - vult direct alle Top-3 specialistenteams (Voicechat, Scherm delen, Coderen, Strategie, Onderzoek, Documenten)
 * - geeft per ontbrekende regio één concrete vervolgstap terug.
 */
export function recruitCompleteCouncil(data, runtime = null) {
  const arranged = autoArrange(data);
  const teamCounts = autoFillSpecialistTeams(data, { runtime });
  const teamsFilled = SPECIALIST_ROLES.filter(r => (teamCounts[r.id] || 0) >= SPECIALIST_TARGET).length;
  const totalRoleSlots = SPECIALIST_ROLES.reduce((n, r) => n + (teamCounts[r.id] || 0), 0);
  const regionTips = Object.entries(arranged.missing)
    .filter(([, need]) => need > 0)
    .map(([region, need]) => ({
      region,
      need,
      tip: REGION_RECRUIT_TIPS[region] || "Voeg een gratis sleutel toe bij AI-verbindingen en klik opnieuw op Scannen.",
    }));
  const summary = `Complete rekrutering klaar: ${arranged.council}/${MAX_MEMBERS} raadsleden (5/5/5/5), ${arranged.bench} op de bank, ${teamsFilled}/${SPECIALIST_ROLES.length} volledige Top-${SPECIALIST_TEAM_SIZE} teams (${totalRoleSlots} rolplekken gevuld).${regionTips.length ? " Nog open: " + regionTips.map(t => `${t.region} (${t.need})`).join(", ") + "." : ""}`;
  return {
    ...arranged,
    teamCounts,
    teamsFilled,
    totalRoleSlots,
    regionTips,
    summary,
  };
}

/** Zelfregeling: als "zelf regelen" aan staat, één keer per dag scannen en de raad opnieuw samenstellen. */
export async function maybeAutoManage({ data, runtime, invoke, save, addLog, force = false }) {
  const prefs = ensureCouncilPrefs(data);
  const o = ensureObservatory(data);
  if (!prefs.autoManage || runtime.busy.obsScan) return null;
  if (!force && o.scannedAt && Date.now() - Date.parse(o.scannedAt) < 24 * 3600e3) return null;
  runtime.busy.obsScan = true;
  try {
    const r = await scanModels(data, runtime, invoke);
    if (!r.keys || !r.total) return null;
    const a = autoArrange(data);
    const text = `Dagelijkse zelfregeling: ${r.total} modellen gescand. ${arrangeSummary(a)}`;
    addLog(text); save();
    return text;
  } catch (e) { addLog("Zelfregeling mislukt: " + String(e?.message ?? e)); return null; }
  finally { runtime.busy.obsScan = false; }
}

export function filterFamilies(o, avail) {
  const f = o.filters;
  const q = f.query.trim().toLowerCase();
  return FAMILIES.filter(x =>
    (!f.region || x.region === f.region) &&
    (!f.country || x.country === f.country) &&
    (!f.task || x.tasks.includes(f.task)) &&
    (!f.onlyAvailable || avail.map[x.id].length) &&
    scoreOf(x.id, f.sort || "totaal") >= (f.minScore || 0) &&
    (!q || [x.name, x.maker, x.country, x.region, ...avail.map[x.id].map(a => a.model)].join(" ").toLowerCase().includes(q))
  ).sort((a, b) => scoreOf(b.id, f.sort || "totaal") - scoreOf(a.id, f.sort || "totaal") || scoreOf(b.id) - scoreOf(a.id));
}

// Waar haal je een familie gratis? (owner 2026-12-14: "ik wil het hier ook kunnen downloaden")
const GET_LINKS = {
  gemini: "https://aistudio.google.com/apikey",
  groq: "https://console.groq.com/keys",
  openrouter: "https://openrouter.ai/models?max_price=0",
  claude: "https://code.claude.com/docs/en/setup",
};
const VIA_GROQ = new Set(["llama", "openai", "qwen", "kimi", "deepseek"]);
const VIA_GEMINI = new Set(["gemini", "gemma"]);
const LOCAL_OLLAMA = new Set(["gemma", "llama", "qwen", "mistral", "deepseek", "phi", "granite", "olmo", "falcon", "exaone", "glm", "internlm", "hermes", "command", "nemotron", "openai", "eurollm", "apertus", "bielik", "salamandra", "teuken", "yandex", "gigachat", "elyza"]);

export function getRoutes(familyId, familyName) {
  if (familyId === "claude") return [{ label: "Installeer Claude Code (je abonnement)", url: GET_LINKS.claude }];
  const r = [];
  if (VIA_GEMINI.has(familyId)) r.push({ label: "Gratis sleutel bij Google AI Studio", url: GET_LINKS.gemini });
  if (VIA_GROQ.has(familyId)) r.push({ label: "Gratis sleutel bij Groq", url: GET_LINKS.groq });
  if (["qwen", "llama", "openai"].includes(familyId)) r.push({ label: "Gratis sleutel bij Cerebras", url: "https://cloud.cerebras.ai" });
  if (familyId === "mistral") r.push({ label: "Gratis Experiment-plan bij Mistral", url: "https://console.mistral.ai/api-keys" });
  if (["deepseek", "mistral", "llama", "phi", "command", "openai"].includes(familyId)) r.push({ label: "Gratis via GitHub Models", url: "https://github.com/marketplace/models" });
  if (familyId !== "gemini") r.push({ label: "Gratis modellen op OpenRouter", url: `${GET_LINKS.openrouter}&q=${encodeURIComponent(familyName)}` });
  if (LOCAL_OLLAMA.has(familyId)) r.push({ label: "Lokaal downloaden met Ollama", url: `https://ollama.com/search?q=${encodeURIComponent(familyName.split(" ")[0])}` });
  return r;
}

function localPull(f, list, runtime, esc) {
  const tag = LOCAL_PICKS[f.id];
  if (!tag) return "";
  const have = list.some(a => a.provider === "ollama");
  const busy = runtime.busy?.["pull-" + f.id];
  const res = runtime.results?.["pull-" + f.id];
  return `<div class="obs-pull">${have ? `<small class="obs-ok">✓ Lokaal gedownload</small>` : `<button data-obs-pull="${esc(f.id)}" ${busy ? "disabled" : ""}>${busy ? "⏳ Downloaden… (kan lang duren)" : "⬇ Lokaal downloaden (gratis, privé)"}</button><small class="obs-muted">${esc(tag)} via Ollama${runtime.ollamaRunning === false ? ' · Ollama niet gevonden: <a href="https://ollama.com/download" target="_blank" rel="noopener noreferrer">installeer Ollama ↗</a>' : ""}</small>`}${res ? `<small class="${res.ok ? "obs-ok" : "obs-err"}">${esc(res.text)}</small>` : ""}</div>`;
}

function howToGet(f, esc) {
  const links = getRoutes(f.id, f.name).map(x => `<a class="obs-get-link" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">⬇ ${esc(x.label)} ↗</a>`).join("");
  return `<div class="obs-get"><small class="obs-muted">Nog niet gekoppeld. Zo krijg je ${esc(f.name)} gratis:</small><div class="obs-get-links">${links}</div><small class="obs-muted">Sleutel gemaakt? Plak hem in <button class="link-btn" data-page="AI-verbindingen">AI-verbindingen</button> en klik hierboven op Scannen. Een lokaal model vind je bij Instellingen → Lokale AI.</small></div>`;
}

const providerLabel = id => CLOUD_PROVIDERS.find(p => p.id === id)?.label.split(" (")[0] || id;

function familyCard(f, list, prefs, teams, esc, runtime = {}) {
  const inCouncil = prefs.councilMembers.filter(m => familyOf(m.model)?.id === f.id);
  const onBench = prefs.bench.filter(m => familyOf(m.model)?.id === f.id).length;
  const cloud = list.filter(a => a.provider);
  const isClaude = f.id === "claude" && list.some(a => a.cli === "claude");
  const familyRoles = SPECIALIST_ROLES.filter(r =>
    (teams[r.id] || []).some(m => (m.kind === "cli" ? f.id === "claude" : familyOf(m.model)?.id === f.id))
  );
  const roleBadges = familyRoles.map(r => `<span class="pill obs-role">${r.icon} ${esc(r.label)}</span>`).join("");
  const roleAssign = (cloud.length || isClaude)
    ? `<div class="obs-role-assign"><select data-obs-role="${f.id}" aria-label="Rol voor ${esc(f.name)}">${SPECIALIST_ROLES.map(r => `<option value="${esc(r.id)}" title="${esc(r.description)}">${r.icon} Top-${SPECIALIST_TEAM_SIZE} ${esc(r.label)} (${(teams[r.id] || []).length}/${SPECIALIST_TEAM_SIZE})</option>`).join("")}</select><button data-obs-assign-role="${f.id}">＋ Geef rol</button><details class="obs-role-help"><summary>Waarvoor dient een rol?</summary><p>Een rol is een vast team voor één soort taak. Kies je in Chat dat team (bv. 💻 Programmeren), of deel je je scherm of praat je via Voice, dan antwoorden alleen die specialisten. 🥇 geeft het eerste antwoord, 🥈 zoekt fouten, 🥉 verbetert en controleert; extra leden controleren mee.</p><ul>${SPECIALIST_ROLES.map(r => `<li>${r.icon} <b>${esc(r.label)}</b>: ${esc(r.description)}</li>`).join("")}</ul></details></div>`
    : "";
  const tasks = f.tasks.map(t => SPECIALTIES.find(s => s.id === t)).map(s => `<span class="obs-chip">${s.icon} ${esc(s.label)}</span>`).join("");
  const add = cloud.length
    ? `<div class="obs-add"><select data-obs-model="${f.id}">${cloud.map(a => `<option value="${esc(a.provider + "|" + a.model)}">${esc(a.model)} · ${esc(providerLabel(a.provider))}</option>`).join("")}</select><button class="primary" data-obs-add="${f.id}">＋ Aan raad</button><button data-obs-bench="${f.id}">Op de bank</button></div>${roleAssign}`
    : list.length ? `<small class="obs-ok">✓ Beschikbaar via je Claude-abonnement</small>${roleAssign}` : howToGet(f, esc);
  const total = scoreOf(f.id);
  const tone = total >= 75 ? "hi" : total >= 55 ? "mid" : "lo";
  const bars = SCORE_KEYS.map(k => { const v = SCORES[f.id]?.scores[k.id] ?? 0; return `<div class="obs-bar" title="${esc(k.label)}: ${v}/10"><small>${esc(k.label)}</small><i><b style="width:${v * 10}%"></b></i><span>${v}</span></div>`; }).join("");
  return `<article class="obs-card ${list.length ? "" : "off"}"><div class="obs-head">${flagHtml(f.country)}<div><b>${esc(f.name)}</b><small>${esc(f.maker)} · ${esc(f.country)} · ${esc(f.region)}</small></div><span class="obs-score ${tone}" title="Totaalscore: schatting, vertrouwen ${confidenceOf(f.id)}">${total}<small class="obs-conf conf-${confidenceOf(f.id)}">${confidenceOf(f.id) === "hoog" ? "zeker" : confidenceOf(f.id) === "laag" ? "onzeker" : "schatting"}</small></span></div><div class="obs-tags">${list.length ? `<span class="pill conn-ok">${list.length} beschikbaar</span>` : `<span class="pill">niet gratis gevonden</span>`}${inCouncil.length ? `<span class="pill obs-in">In je raad: ${inCouncil.length}</span>` : ""}${onBench ? `<span class="pill">Op de bank: ${onBench}</span>` : ""}${roleBadges}</div><div class="obs-bars">${bars}</div><details class="obs-more"><summary>Meer info</summary><div class="obs-tasks">${tasks}</div><p class="obs-feat"><b>Functies & integraties:</b> ${esc(SCORES[f.id]?.features || "")}</p><ul class="obs-pm">${f.plus.map(p => `<li class="plus">＋ ${esc(p)}</li>`).join("")}${f.minus.map(p => `<li class="minus">－ ${esc(p)}</li>`).join("")}</ul></details>${add}${localPull(f, list, runtime, esc)}</article>`;
}

function rosterLists(prefs, esc) {
  const now = Date.now();
  const row = (m, inCouncil) => {
    const h = prefs.health[memberKey(m)];
    const rest = h?.until > now ? `<small class="obs-rest" title="${esc(h.last || "")}">rust tot ${new Date(h.until).toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" })}</small>` : "";
    const f = familyOf(m.model);
    return `<li>${f ? flagHtml(f.country) : ""}<span>${esc(m.model)} <small>${esc(providerLabel(m.provider))}</small></span>${rest}<button data-obs-${inCouncil ? "tobench" : "tocouncil"}="${esc(memberKey(m))}">${inCouncil ? "↓ bank" : "↑ raad"}</button></li>`;
  };
  return `<details class="obs-roster"><summary>Bekijk raad (${prefs.councilMembers.length}) en bank (${prefs.bench.length})</summary><div class="obs-roster-cols"><div><h4>Raad</h4><ul>${prefs.councilMembers.map(m => row(m, true)).join("") || "<li class=\"obs-muted\">Nog leeg</li>"}</ul></div><div><h4>Bank</h4><ul>${prefs.bench.map(m => row(m, false)).join("") || "<li class=\"obs-muted\">Nog leeg</li>"}</ul></div></div></details>`;
}

export function europeanCatalogPanel(data, runtime, esc) {
  const o = ensureObservatory(data);
  const f = (o.euFilters ??= { query: "", country: "", maxDiskGb: 0, onlyDownloadable: false });
  const installed = runtime?.models?.ollama || o.models?.ollama || [];
  const entries = filterEuropeanCatalog(f);
  const euCountries = [...new Set(EUROPEAN_LOCAL_CATALOG.map(e => e.country))].sort();
  const opt = (v, label, cur) => `<option value="${esc(v)}" ${String(cur) === String(v) ? "selected" : ""}>${esc(label)}</option>`;
  const installedCount = EUROPEAN_LOCAL_CATALOG.filter(e => isLocalModelInstalled(e, installed)).length;
  const rows = entries.map(e => {
    const have = isLocalModelInstalled(e, installed);
    const fit = assessHardwareFit(e);
    const busy = runtime?.busy?.["eu-pull-" + e.id];
    const res = runtime?.results?.["eu-pull-" + e.id];
    const action = have
      ? `<span class="pill conn-ok">✓ Geïnstalleerd in Ollama</span>`
      : e.downloadable
        ? `<button class="primary" data-eu-pull="${esc(e.id)}" ${busy ? "disabled" : ""}>${busy ? "⏳ Downloaden via Ollama…" : `⬇ Download (${e.diskGb} GB, €0)`}</button>`
        : `<span class="pill">Niet direct via Ollama</span>`;
    return `<article class="obs-card" style="padding:12px">
      <div class="obs-head">${flagHtml(e.country)}<div><b>${esc(e.name)}</b><small>${esc(e.developer)} · ${esc(e.country)} · ${e.paramsB}B · ${esc(e.license)}</small></div></div>
      <small class="obs-muted" style="display:block;margin:6px 0 4px"><b>Herkomst:</b> ${esc(e.originType)} · <b>Talen:</b> ${esc(e.languages)}</small>
      <small class="obs-muted" style="display:block;margin-bottom:6px"><b>Hardware:</b> ${esc(fit.label)} · <b>Quant:</b> ${esc(e.quantization)} · gecontroleerd ${esc(e.checkedAt)}</small>
      ${e.unavailableReason ? `<small class="obs-err" style="display:block;margin-bottom:6px">${esc(e.unavailableReason)}</small>` : ""}
      <div class="backup-actions" style="margin-top:6px">${action}<a class="obs-get-link" href="${esc(e.sourceUrl)}" target="_blank" rel="noopener noreferrer">Bron &amp; licentie ↗</a></div>
      ${res ? `<small class="${res.ok ? "obs-ok" : "obs-err"}" style="display:block;margin-top:6px">${esc(res.text)}</small>` : ""}
    </article>`;
  }).join("");
  return `<details class="panel" id="eu-library-panel"><summary><b>🇪🇺 Europese Lokale Modelbibliotheek (1-klik download via Ollama · €0)</b> <span class="pill ${installedCount ? "conn-ok" : ""}">${installedCount}/${EUROPEAN_LOCAL_CATALOG.filter(e => e.downloadable).length} lokaal geïnstalleerd · ${EUROPEAN_LOCAL_CATALOG.length} Europese modellen</span></summary>
  <p class="obs-sub" style="margin-top:8px">Alleen modellen die <b>echt in Europa ontwikkeld</b> zijn (dus geen VS/CN-modellen die enkel in Europa draaien). Downloads starten uitsluitend op jouw klik via Ollama en tasten je bestaande modellen of actieve chat niet aan.</p>
  <div class="obs-filters" style="margin:8px 0">
    <input id="eu-lib-q" class="search" placeholder="Zoek Europees model, land of taal…" value="${esc(f.query || "")}">
    <select id="eu-lib-country">${opt("", "Alle EU-landen", f.country || "")}${euCountries.map(c => opt(c, c, f.country || "")).join("")}</select>
    <select id="eu-lib-size">${opt("0", "Elke grootte", f.maxDiskGb || 0)}${opt("5", "≤ 5 GB (licht)", f.maxDiskGb || 0)}${opt("7", "≤ 7 GB (middel)", f.maxDiskGb || 0)}</select>
    <label class="obs-check"><input type="checkbox" id="eu-lib-dl" ${f.onlyDownloadable ? "checked" : ""}> Alleen 1-klik downloadbaar</label>
  </div>
  ${runtime?.ollamaRunning === false ? `<small class="obs-err" style="display:block;margin-bottom:8px">Ollama draait niet op deze pc. <a href="https://ollama.com/download" target="_blank" rel="noopener noreferrer">Installeer of start Ollama ↗</a> om lokaal te downloaden.</small>` : ""}
  <div class="obs-grid">${rows || `<p class="obs-muted">Geen Europese modellen met deze filters.</p>`}</div>
  </details>`;
}

export function observatoryView(data, runtime, esc) {
  const o = ensureObservatory(data);
  const prefs = ensureCouncilPrefs(data);
  const teams = ensureSpecialistTeams(data);
  const avail = availability(o, prefs, runtime);
  const needs = councilNeeds(data, o.claude ?? true);
  const families = filterFamilies(o, avail);
  const countries = [...new Set(FAMILIES.map(f => f.country))].sort();
  const opt = (v, label, cur) => `<option value="${esc(v)}" ${cur === v ? "selected" : ""}>${esc(label)}</option>`;
  const scanned = o.scannedAt ? `Laatste scan: ${new Date(o.scannedAt).toLocaleString("nl-BE")} · ${Object.values(o.models).reduce((n, l) => n + l.length, 0)} modellen${avail.unknown ? ` (${avail.unknown} zonder bekende familie)` : ""}` : "Nog niet gescand.";
  const regionRow = needs.regions.map(r => `<div class="obs-need ${r.need ? "todo" : "done"}"><b>${esc(r.region)}</b><span>${r.have}/${REGION_TARGET}</span><small>${r.need ? `nog ${r.need} nodig` : "✓ volledig"}</small></div>`).join("");
  const specRow = needs.specialists.map(s => `<div class="obs-need ${s.need ? "todo" : "done"}"><b>${s.icon} ${esc(s.label)}</b><span>${s.have}/${SPECIALIST_TARGET}</span><small>${s.need ? `nog ${s.need} specialist${s.need > 1 ? "en" : ""} nodig` : "✓ volledig"}${s.built ? "" : " · functie komt later"}</small></div>`).join("");
  const euNeed = needs.regions.find(r => r.region === "Europa");
  const euGuide = euNeed && euNeed.need > 0
    ? `<div class="panel"><h3>🇪🇺 Meer Europese leden toevoegen (${euNeed.have}/${REGION_TARGET} in je raad — nog ${euNeed.need} vrij)</h3><p class="obs-sub">Groq en Gemini hebben geen Europese modellen, en OpenRouter gratis vaak maar 1 Mistral. Zo vul je gratis (€0) alle ${REGION_TARGET} Europese zetels én je reservebank (tot ${MAX_BENCH} modellen):</p><ol class="obs-sub"><li><b>Mistral gratis Experiment-plan (meteen 5+ EU-modellen):</b> maak gratis een sleutel op <a href="https://console.mistral.ai/api-keys" target="_blank" rel="noopener noreferrer">console.mistral.ai/api-keys ↗</a> en plak hem bij <button class="link-btn" data-page="AI-verbindingen">AI-verbindingen</button>. Daarmee krijg je meteen <i>Mistral Large, Small, Codestral, Devstral, Pixtral en Magistral</i>.</li><li><b>GitHub Models (gratis met GitHub-account):</b> maak een token (<i>Models: Read</i>) bij <button class="link-btn" data-page="AI-verbindingen">AI-verbindingen</button> voor extra Mistral-modellen.</li><li><b>6 Europese landen lokaal via Ollama (€0, privé op eigen pc):</b> open hieronder de <b>🇪🇺 Europese Lokale Modelbibliotheek</b> en klik direct op <b>⬇ Download</b> bij <i>Mistral (🇫🇷), EuroLLM (🇵🇹), Apertus (🇨🇭), Bielik (🇵🇱), Salamandra (🇪🇸)</i> of <i>Teuken (🇩🇪)</i>.</li></ol><div class="obs-auto"><button class="primary" id="obs-filter-eu">🇪🇺 Toon alle Europese AI's (6 met 1-klik download)</button><button data-page="AI-verbindingen">🔑 Naar AI-verbindingen (Mistral / GitHub)</button></div></div>`
    : "";
  const regionIcons = { "Europa": "🇪🇺", "Azië": "🌏", "Amerika's": "🌎", "Andere regio's": "🌍" };
  const quickRegions = `<div class="obs-auto" style="margin:8px 0;gap:6px;flex-wrap:wrap" aria-label="Snelfilters op regio">
    <button class="${!o.filters.region ? "primary" : ""}" data-obs-quick-region="">🌐 Alle (${FAMILIES.length})</button>
    ${needs.regions.map(r => `<button class="${o.filters.region === r.region ? "primary" : ""}" data-obs-quick-region="${esc(r.region)}">${regionIcons[r.region] || "🌍"} ${esc(r.region)} (${r.have}/${REGION_TARGET})</button>`).join("")}
    <button class="${o.filters.onlyAvailable ? "primary" : ""}" id="obs-quick-avail">${o.filters.onlyAvailable ? "✓ Alleen direct rekruteerbaar" : "⚡ Toon direct rekruteerbaar"}</button>
  </div>`;
  const recruitTipsBox = Array.isArray(runtime?.recruitTips) && runtime.recruitTips.length
    ? `<div class="panel" style="margin-top:8px"><b>🎯 Nog sneller naar 20/20 leden:</b><ul class="obs-sub" style="margin:6px 0 0">${runtime.recruitTips.map(t => `<li><b>${esc(t.region)}</b> (nog ${t.need} vrij): ${esc(t.tip)}</li>`).join("")}</ul></div>`
    : "";
  const canRecruit = Boolean(Object.keys(o.models).length || prefs.councilMembers.length || prefs.bench.length || runtime?.providers?.some?.(p => p.has_key));
  return `<div class="obs">
  <div class="intro"><div><h2>AI-observatorium</h2><p>Scan je gratis sleutels: The Council zoekt zelf welke AI's je kunt gebruiken, met land, sterktes en zwaktes. Klik op <b>⚡ Rekruteer complete Council</b> om direct 5/5/5/5 én alle Top-3 teams te vullen, of klik per AI op <b>＋ Aan raad</b>.</p></div><button class="primary obs-scan" id="obs-scan" ${runtime.busy.obsScan ? "disabled" : ""}>${runtime.busy.obsScan ? "Scannen…" : "🔍 Scan naar AI's"}</button></div>
  ${runtime.results.obsScan ? `<div class="conn-result ${runtime.results.obsScan.ok ? "ok" : "err"}"><p>${esc(runtime.results.obsScan.text)}</p></div>` : ""}
  ${recruitTipsBox}
  <div class="panel"><h3>Wat je raad nog nodig heeft</h3><p class="obs-sub">Per regio ${REGION_TARGET} leden en per taak minstens ${SPECIALIST_TARGET} samenwerkende specialisten die elkaar controleren op fouten. Claude telt mee als voorzitter.</p>
  <div class="obs-auto"><button class="primary" id="obs-recruit-all" ${canRecruit && !runtime.busy.obsScan ? "" : "disabled title=\"Voeg eerst een sleutel toe of scan\""}>⚡ Rekruteer complete Council (5/5/5/5 + Top-${SPECIALIST_TEAM_SIZE})</button><button id="obs-arrange" ${Object.keys(o.models).length || prefs.councilMembers.length || prefs.bench.length ? "" : "disabled title=\"Scan eerst\""}>✨ Stel mijn raad automatisch samen</button><button id="obs-autofill-teams" ${Object.keys(o.models).length || prefs.councilMembers.length ? "" : "disabled title=\"Scan eerst\""}>🤝 Vul alle topteams automatisch</button><label class="obs-check">Teamgrootte per rol <select id="obs-teamsize">${TEAM_SIZES.map(n => `<option value="${n}" ${SPECIALIST_TEAM_SIZE === n ? "selected" : ""}>Top ${n}</option>`).join("")}</select></label><label class="obs-check"><input type="checkbox" id="obs-automanage" ${prefs.autoManage ? "checked" : ""}> Laat The Council de raad zelf regelen (dagelijks scannen en opnieuw samenstellen)</label><label class="obs-check">Per vraag antwoorden <select id="obs-perround">${PER_ROUND_OPTIONS.map(n => `<option value="${n}" ${prefs.perRound === n ? "selected" : ""}>${n === MAX_MEMBERS ? `${n} (volledige Council)` : n}</option>`).join("")}</select> leden</label></div>
  <p class="obs-sub">Raad: <b>${prefs.councilMembers.length}/${MAX_MEMBERS}</b> · Bank: <b>${prefs.bench.length}/${MAX_BENCH}</b> · Elke vraag kiest om de beurt ${prefs.perRound} leden uit de raad, verdeeld over de regio's. Een lid dat zijn limiet haalt rust even en iemand van de bank valt in. Een model dat niet meer werkt gaat vanzelf naar de bank.</p>
  ${rosterLists(prefs, esc)}<div class="obs-needs">${regionRow}</div><div class="obs-needs">${specRow}</div></div>
  ${euGuide}
  ${europeanCatalogPanel(data, runtime, esc)}
  ${quickRegions}
  <div class="obs-filters"><input id="obs-q" class="search" placeholder="Zoek model, maker of land…" value="${esc(o.filters.query)}"><select id="obs-region">${opt("", "Alle regio's", o.filters.region)}${REGIONS.map(r => opt(r, r, o.filters.region)).join("")}</select><select id="obs-country">${opt("", "Alle landen", o.filters.country)}${countries.map(c => opt(c, c, o.filters.country)).join("")}</select><select id="obs-task">${opt("", "Alle taken", o.filters.task)}${SPECIALTIES.map(s => opt(s.id, s.icon + " " + s.label, o.filters.task)).join("")}</select><select id="obs-sort">${opt("totaal", "Sorteer: totaalscore", o.filters.sort)}${SCORE_KEYS.map(k => opt(k.id, "Sorteer: " + k.label, o.filters.sort)).join("")}</select><select id="obs-min">${[0, 50, 60, 70, 80].map(v => opt(String(v), v ? "Min. score " + v : "Elke score", String(o.filters.minScore))).join("")}</select><label class="obs-check"><input type="checkbox" id="obs-avail" ${o.filters.onlyAvailable ? "checked" : ""}> Alleen beschikbaar</label></div>
  <small class="obs-muted">${esc(scanned)} · Scores en plus/minpunten: schatting van ${OBS_UPDATED} op basis van algemeen bekende eigenschappen, nog niet gemeten door The Council. Bij elke score staat hoe zeker die is (zeker / schatting / onzeker). Echte metingen doe je met de Live benchmarksuite bovenaan deze pagina.</small>
  <div class="obs-grid">${families.map(f => familyCard(f, avail.map[f.id], prefs, teams, esc, runtime)).join("") || `<p class="obs-muted">Geen AI's met deze filters.</p>`}</div>
</div>`;
}

export function bindObservatory({ getData, runtime, invoke, save, addLog, rerender }) {
  const $ = s => document.querySelector(s);
  const o = () => ensureObservatory(getData());
  if (runtime && !runtime.loaded && !runtime.loadingForObs) {
    runtime.loadingForObs = true;
    refreshConnections(runtime, invoke).then(rerender).finally(() => { runtime.loadingForObs = false; });
  }
  const setEuFilter = (key, value) => {
    const f = (o().euFilters ??= { query: "", country: "", maxDiskGb: 0, onlyDownloadable: false });
    f[key] = value; save(); rerender();
    const panel = document.querySelector("#eu-library-panel"); if (panel) panel.open = true;
  };
  const euQ = $("#eu-lib-q");
  if (euQ) euQ.oninput = () => {
    const pos = euQ.selectionStart;
    setEuFilter("query", euQ.value);
    const again = $("#eu-lib-q"); if (again) { again.focus(); again.setSelectionRange(pos, pos); }
  };
  const euCountry = $("#eu-lib-country"); if (euCountry) euCountry.onchange = () => setEuFilter("country", euCountry.value);
  const euSize = $("#eu-lib-size"); if (euSize) euSize.onchange = () => setEuFilter("maxDiskGb", Number(euSize.value) || 0);
  const euDl = $("#eu-lib-dl"); if (euDl) euDl.onchange = () => setEuFilter("onlyDownloadable", euDl.checked);

  document.querySelectorAll("[data-eu-pull]").forEach(b => b.onclick = async () => {
    const entry = EUROPEAN_LOCAL_CATALOG.find(e => e.id === b.dataset.euPull);
    if (!entry || !entry.downloadable || !entry.pullTag || runtime.busy["eu-pull-" + entry.id]) return;
    runtime.busy["eu-pull-" + entry.id] = true;
    runtime.results["eu-pull-" + entry.id] = null;
    rerender();
    try {
      await invoke("ollama_pull", { model: entry.pullTag });
      runtime.loaded = false;
      await refreshConnections(runtime, invoke);
      const confirmed = isLocalModelInstalled(entry, runtime.models?.ollama || []);
      if (confirmed) {
        runtime.results["eu-pull-" + entry.id] = { ok: true, text: `✓ ${entry.name} geverifieerd in Ollama. Je kunt hem nu toevoegen aan je raad.` };
        addLog(`Europees lokaal model gedownload & bevestigd: ${entry.name} (${entry.pullTag})`);
        o().needsRescan = true; runtime.autoScanTried = false; save();
      } else {
        runtime.results["eu-pull-" + entry.id] = { ok: false, text: "Ollama meldde klaar, maar het model verscheen nog niet in de lokale modellijst. Klik op 'Scan naar AI's' of probeer opnieuw." };
      }
    } catch (e) {
      runtime.results["eu-pull-" + entry.id] = { ok: false, text: "Download mislukt: " + String(e?.message ?? e) };
    }
    runtime.busy["eu-pull-" + entry.id] = false;
    rerender();
    const panel = document.querySelector("#eu-library-panel"); if (panel) panel.open = true;
  });

  document.querySelectorAll("[data-obs-pull]").forEach(b => b.onclick = async () => {
    const id = b.dataset.obsPull, tag = LOCAL_PICKS[id];
    if (!tag || runtime.busy["pull-" + id]) return;
    runtime.busy["pull-" + id] = true; runtime.results["pull-" + id] = null; rerender();
    try {
      await invoke("ollama_pull", { model: tag });
      runtime.results["pull-" + id] = { ok: true, text: "Gedownload. Het model staat nu bij je beschikbare AI's." };
      addLog(`Lokaal model gedownload: ${tag}`);
      runtime.loaded = false; await refreshConnections(runtime, invoke);
      o().needsRescan = true; runtime.autoScanTried = false; save();
    } catch (e) { runtime.results["pull-" + id] = { ok: false, text: String(e?.message ?? e) }; }
    runtime.busy["pull-" + id] = false; rerender();
  });
  const ts = $("#obs-teamsize");
  if (ts) ts.onchange = () => { getData().specialistTeamSize = Number(ts.value); ensureSpecialistTeams(getData()); addLog(`Teamgrootte per rol: Top ${ts.value}`); save(); rerender(); };
  const scan = $("#obs-scan");
  // Automatisch alle modellen laden: bij nooit gescand, na een nieuwe sleutel, of ouder dan 24 u (eigenaar 2026-12-14).
  const stale = !o().scannedAt || o().needsRescan || Date.now() - Date.parse(o().scannedAt) > 24 * 3600e3;
  if (scan && runtime?.loaded && stale && !runtime.busy.obsScan && !runtime.autoScanTried && runtime.providers.some(p => p.has_key)) {
    runtime.autoScanTried = true;
    setTimeout(() => scan.click(), 0);
  }
  if (scan) scan.onclick = async () => {
    runtime.busy.obsScan = true; runtime.results.obsScan = null; rerender();
    try {
      const r = await scanModels(getData(), runtime, invoke);
      runtime.results.obsScan = r.keys
        ? { ok: !r.errors.length, text: `${r.total} bruikbare modellen gevonden via ${r.keys} sleutel(s).${r.errors.length ? " Fouten: " + r.errors.join("; ") : ""}` }
        : { ok: false, text: "Geen gratis sleutels gevonden. Voeg er eerst een toe bij AI-verbindingen." };
      addLog(`AI-scan: ${r.total} modellen`);
      // Zelf regelen aan: nieuwe modellen meteen in raad, bank en topteams verwerken.
      if (r.total && ensureCouncilPrefs(getData()).autoManage) {
        const a = recruitCompleteCouncil(getData(), runtime);
        runtime.recruitTips = a.regionTips;
        runtime.results.obsScan.text += " " + a.summary;
      }
      save();
    } catch (e) { runtime.results.obsScan = { ok: false, text: String(e?.message ?? e) }; }
    runtime.busy.obsScan = false; rerender();
  };
  const setFilter = (key, value) => { o().filters[key] = value; save(); rerender(); };
  document.querySelectorAll("[data-obs-quick-region]").forEach(b => b.onclick = () => {
    o().filters.region = b.dataset.obsQuickRegion || "";
    o().filters.country = "";
    save(); rerender();
  });
  const quickAvail = $("#obs-quick-avail");
  if (quickAvail) quickAvail.onclick = () => setFilter("onlyAvailable", !o().filters.onlyAvailable);
  const filterEu = $("#obs-filter-eu");
  if (filterEu) filterEu.onclick = () => {
    const f = o().filters;
    f.region = "Europa"; f.country = ""; f.task = ""; f.query = ""; f.onlyAvailable = false; f.minScore = 0;
    save(); rerender();
  };
  const q = $("#obs-q");
  if (q) q.oninput = () => {
    o().filters.query = q.value; save();
    const pos = q.selectionStart; rerender();
    const again = $("#obs-q"); if (again) { again.focus(); again.setSelectionRange(pos, pos); }
  };
  for (const [sel, key] of [["#obs-region", "region"], ["#obs-country", "country"], ["#obs-task", "task"], ["#obs-sort", "sort"], ["#obs-min", "minScore"]]) {
    const el = $(sel); if (el) el.onchange = () => setFilter(key, key === "minScore" ? Number(el.value) : el.value);
  }
  const av = $("#obs-avail"); if (av) av.onchange = () => setFilter("onlyAvailable", av.checked);
  const recruitAll = $("#obs-recruit-all");
  if (recruitAll) recruitAll.onclick = async () => {
    if (runtime.busy.obsScan) return;
    if (!Object.keys(o().models).length && runtime?.providers?.some?.(p => p.has_key)) {
      runtime.busy.obsScan = true; runtime.results.obsScan = null; rerender();
      try {
        await scanModels(getData(), runtime, invoke);
      } catch (e) {
        runtime.results.obsScan = { ok: false, text: "Scannen mislukt: " + String(e?.message ?? e) };
        runtime.busy.obsScan = false; rerender();
        return;
      }
      runtime.busy.obsScan = false;
    }
    const r = recruitCompleteCouncil(getData(), runtime);
    runtime.recruitTips = r.regionTips;
    runtime.results.obsScan = { ok: true, text: r.summary };
    addLog(r.summary); save(); rerender();
  };
  const arrange = $("#obs-arrange");
  if (arrange) arrange.onclick = () => {
    const prefs = ensureCouncilPrefs(getData());
    if (prefs.councilMembers.length && typeof globalThis.confirm === "function" && !globalThis.confirm("Je huidige raad en bank worden opnieuw samengesteld op basis van de scores. Doorgaan?")) return;
    const text = arrangeSummary(autoArrange(getData()));
    autoFillSpecialistTeams(getData(), { runtime });
    runtime.results.obsScan = { ok: true, text: text + " Alle specialistenteams zijn ook bijgewerkt." };
    addLog(text); save(); rerender();
  };
  const autoTeams = $("#obs-autofill-teams");
  if (autoTeams) autoTeams.onclick = () => {
    const summary = autoFillSpecialistTeams(getData(), { runtime });
    const text = `Top-${SPECIALIST_TEAM_SIZE} specialistenteams gevuld: ` + SPECIALIST_ROLES.map(r => `${r.icon} ${r.label} ${summary[r.id]}/${SPECIALIST_TEAM_SIZE}`).join(" · ");
    runtime.results.obsScan = { ok: true, text };
    addLog(text); save(); rerender();
  };
  const am = $("#obs-automanage");
  if (am) am.onchange = async () => {
    ensureCouncilPrefs(getData()).autoManage = am.checked; save();
    addLog(am.checked ? "Zelfregeling van de raad aangezet" : "Zelfregeling van de raad uitgezet");
    if (am.checked) { rerender(); const t = await maybeAutoManage({ data: getData(), runtime, invoke, save, addLog, force: true }); if (t) runtime.results.obsScan = { ok: true, text: t }; }
    rerender();
  };
  const pr = $("#obs-perround");
  if (pr) pr.onchange = () => { ensureCouncilPrefs(getData()).perRound = Number(pr.value); save(); rerender(); };
  const move = (attr, fn) => document.querySelectorAll(`[${attr}]`).forEach(b => b.onclick = () => {
    const [provider, ...rest] = b.getAttribute(attr).split("|");
    const err = fn(getData(), provider, rest.join("|"));
    runtime.results.obsScan = err ? { ok: false, text: err } : null;
    save(); rerender();
    const d = document.querySelector(".obs-roster"); if (d) d.open = true;
  });
  move("data-obs-tobench", benchMember);
  move("data-obs-tocouncil", unbenchMember);
  document.querySelectorAll("[data-obs-bench]").forEach(b => b.onclick = () => {
    const sel = document.querySelector(`[data-obs-model="${b.dataset.obsBench}"]`);
    if (!sel?.value) return;
    const [provider, ...rest] = sel.value.split("|");
    const err = benchMember(getData(), provider, rest.join("|"));
    runtime.results.obsScan = err ? { ok: false, text: err } : { ok: true, text: `${rest.join("|")} zit nu op de bank.` };
    save(); rerender();
  });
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
  document.querySelectorAll("[data-obs-assign-role]").forEach(b => b.onclick = () => {
    const famId = b.dataset.obsAssignRole;
    const roleSel = document.querySelector(`[data-obs-role="${famId}"]`);
    const roleId = roleSel?.value;
    if (!roleId) return;
    const modelSel = document.querySelector(`[data-obs-model="${famId}"]`);
    let item;
    if (modelSel?.value) {
      const [provider, ...rest] = modelSel.value.split("|");
      item = { kind: "cloud", provider, model: rest.join("|") };
    } else if (famId === "claude") {
      item = { kind: "cli", tool: "claude" };
    } else return;
    const err = assignToRole(getData(), roleId, item);
    const role = SPECIALIST_ROLES.find(r => r.id === roleId);
    const label = item.kind === "cli" ? "Claude (premium)" : item.model;
    runtime.results.obsScan = err
      ? { ok: false, text: err }
      : { ok: true, text: `${label} toegewezen aan ${role?.icon || ""} Top-${SPECIALIST_TEAM_SIZE} ${role?.label || roleId} (${(ensureSpecialistTeams(getData())[roleId] || []).length}/${SPECIALIST_TEAM_SIZE}).` };
    if (!err) addLog(`Specialist toegewezen: ${label} → ${role?.label || roleId}`);
    save(); rerender();
  });
}
