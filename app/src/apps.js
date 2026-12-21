// Apps-tab & Multi-AI App Studio: overzicht van de apps van de eigenaar, een apart
// ONTWIKKELTEAM (8 rollen × 3 specialisten) én een samenwerkende Multi-AI App Bouwer
// waarbij 3 AI's samen ontwerpen (Architect/UX), bouwen (Bouwer), elkaars code op fouten
// controleren (Tester/Beveiliger) en een live werkende, downloadbare app opleveren.
import { CLOUD_PROVIDERS, isValidModelName, classifyModel, refreshConnections } from "./connections.js";
import { ensureCouncilPrefs } from "./council-round.js";
import { makeAsk } from "./council-chat.js";
import { familyOf, scoreOf } from "./observatory.js";
import { entryId, entryLabel, isVisionModel } from "./specialist-teams.js";
import { addTask } from "./selfwork-ui.js";
import { jargonText } from "./jargon.js";
import { parseRepoUrl, linkProjectToRepo } from "./repo-link.js";

export const DEV_TEAM_SIZE = 3;
const MAX_BUILDS_PER_APP = 6;
const MAX_HTML_CHARS = 120_000;

export const DEV_ROLES = [
  { id: "dev-research", label: "Onderzoeker", icon: "🔎", scoreKey: "denken", tasks: ["denken", "snel"],
    description: "Zoekt uit wat gebruikers nodig hebben, bekijkt concurrenten, technologieën en best practices, en onderbouwt keuzes met bronnen." },
  { id: "dev-product", label: "Productontwerper", icon: "🧭", scoreKey: "denken", tasks: ["denken"],
    description: "Vertaalt je wensen naar duidelijke eisen, prioriteiten en een stappenplan (wat eerst, wat later)." },
  { id: "dev-architect", label: "Architect", icon: "🏛️", scoreKey: "denken", tasks: ["denken", "code"],
    description: "Kiest structuur, opslag, koppelingen en schaalbaarheid; bewaakt onderhoudbaarheid en hergebruik." },
  { id: "dev-ux", label: "UX/UI-ontwerper", icon: "🎨", scoreKey: "beeld", tasks: ["scherm", "denken"],
    description: "Ontwerpt schermen en flows voor pc, tablet en gsm; let op leesbaarheid, toegankelijkheid en de studio-UI-standaard." },
  { id: "dev-engineer", label: "Bouwer", icon: "💻", scoreKey: "code", tasks: ["code"],
    description: "Schrijft en verbetert de code, klein en stap voor stap, met uitleg." },
  { id: "dev-qa", label: "Tester", icon: "🧪", scoreKey: "code", tasks: ["code", "denken"],
    description: "Bedenkt tests en randgevallen, zoekt bugs en controleert dat niets bestaands stukgaat." },
  { id: "dev-security", label: "Beveiliging & privacy", icon: "🛡️", scoreKey: "denken", tasks: ["denken", "code"],
    description: "Controleert sleutels, persoonsgegevens, vertrouwelijke werkinfo, rechten en kosten (altijd gratis)." },
  { id: "dev-docs", label: "Documentatie & release", icon: "📚", scoreKey: "nl", tasks: ["snel", "denken"],
    description: "Houdt README, changelog, versies en herstelpunten bij en schrijft heldere uitleg in het Nederlands." },
];

// Startlijst uit de studio-registry (14-12-2026). Werkinformatie staat niet in deze code.
export const STUDIO_REPO = "https://github.com/BigD2920/ai-software-studio";
// Alle apps van de eigenaar staan samen in die privé-repo (één map per app). Deze publieke code bevat
// alleen de mapnaam; de inhoud wordt pas in de app gelezen met de GitHub-aanmelding van de eigenaar.
export const DEFAULT_APPS = [
  { id: "studybuddy", name: "StudyBuddy", status: "Ontwikkeling", url: "https://claude.ai/artifact/CULoaf1MQCbCFkGRZft9Bq", repo: STUDIO_REPO, folder: "apps/studybuddy",
    description: "Studie-app voor Graduaat programmeren (C# en Webtech), met podcasts en slides." },
  { id: "teampulse", name: "TeamPulse", status: "Actief", url: "", repo: STUDIO_REPO, folder: "apps/teampulse", confidential: true,
    description: "Werk-app (vertrouwelijk). Werkdocumenten alleen in je eigen privé-repo's; met integriteit behandelen." },
  { id: "projectplanner", name: "Webshop Projectplanner", status: "Actief", url: "https://claude.ai/artifact/Y38hmSbUB8eC1CA4iyoB7o", repo: STUDIO_REPO, folder: "apps/webshop-projectplanner",
    description: "Planner voor het webshopproject." },
  { id: "sneakpeak", name: "SneakPeak", status: "Testfase", url: "https://claude.ai/artifact/Gtc1JjZ6at4BtxrG5uUeJa", repo: STUDIO_REPO, folder: "apps/sneakpeak",
    description: "Lessen opnemen met de gsm als camera (vroeger LesRecorder)." },
  { id: "jobhunter", name: "JobHunter", status: "Actief", url: "https://claude.ai/artifact/LVNi9MxebFh3FJvPqWKxfj", repo: STUDIO_REPO, folder: "apps/jobhunter",
    description: "Sollicitatietool: vacatures scannen, cv's en brieven." },
  { id: "launcher", name: "Studio-launcher", status: "Actief", url: "https://claude.ai/artifact/3PMWrs3N8aLKxn8ZVPj7Un", repo: STUDIO_REPO, folder: "launcher",
    description: "Centrale startknop voor al je apps." },
];

const STATUSES = ["Idee", "Ontwikkeling", "Testfase", "Actief", "Gepauzeerd", "Gearchiveerd"];
const safeFolder = f => {
  const v = String(f || "").trim();
  return v && v.length <= 200 && /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(v) && !v.split("/").some(x => x === "." || x === "..") ? v : "";
};
const safeUrl = u => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || "").trim()) ? String(u).trim() : "");

// Lichtgewicht runtime-status voor de interactieve AI App Studio (niet opgeslagen in SQLite).
const studioState = {
  activeAppId: "",
  prompt: "",
  busy: false,
  progress: "",
  error: "",
  notice: "",
  showCode: false,
  selectedVersion: 0,
};

function validEntry(item) {
  if (!item || typeof item !== "object") return false;
  if (item.kind === "cli") return item.tool === "claude";
  return CLOUD_PROVIDERS.some(p => p.id === item.provider) && isValidModelName(item.provider, item.model);
}

function sanitizeBuild(b, fallbackVersion = 1) {
  if (!b || typeof b !== "object" || typeof b.html !== "string" || !b.html.trim()) return null;
  return {
    version: Math.max(1, Number(b.version) || fallbackVersion),
    at: String(b.at || ""),
    prompt: String(b.prompt || "").slice(0, 2000),
    html: String(b.html).slice(0, MAX_HTML_CHARS),
    architecture: String(b.architecture || "").slice(0, 6000),
    qaNotes: String(b.qaNotes || "").slice(0, 6000),
    contributors: Array.isArray(b.contributors) ? b.contributors.map(String).slice(0, 6) : [],
  };
}

export function ensureApps(data) {
  if (!Array.isArray(data.apps)) data.apps = DEFAULT_APPS.map(a => ({ ...a }));
  // Bestaande installaties: ontbrekende standaard-apps toevoegen en lege repo/map aanvullen
  // (eigen links en statussen van de eigenaar blijven staan). Eenmalig per lijstversie.
  if ((data.appsCatalogVersion || 0) < 2) {
    for (const def of DEFAULT_APPS) {
      const cur = data.apps.find(a => a && a.id === def.id);
      if (!cur) data.apps.push({ ...def });
      else { if (!cur.repo) cur.repo = def.repo; if (!cur.folder) cur.folder = def.folder; }
    }
    data.appsCatalogVersion = 2;
  }
  data.apps = data.apps.filter(a => a && typeof a === "object" && a.id && a.name).map(a => ({
    id: String(a.id), name: String(a.name).slice(0, 80), description: String(a.description || "").slice(0, 500),
    status: STATUSES.includes(a.status) ? a.status : "Idee", url: safeUrl(a.url), repo: safeUrl(a.repo),
    folder: safeFolder(a.folder), confidential: a.confidential === true, projectId: a.projectId || "",
    builds: Array.isArray(a.builds) ? a.builds.map((b, i) => sanitizeBuild(b, i + 1)).filter(Boolean).slice(0, MAX_BUILDS_PER_APP) : [],
  }));
  data.devTeam ??= {};
  for (const role of DEV_ROLES) {
    const seen = new Set();
    data.devTeam[role.id] = (Array.isArray(data.devTeam[role.id]) ? data.devTeam[role.id] : [])
      .filter(i => validEntry(i) && !seen.has(entryId(i)) && seen.add(entryId(i)))
      .slice(0, DEV_TEAM_SIZE)
      .map(i => i.kind === "cli" ? { kind: "cli", tool: "claude", label: "Claude (premium)", bloc: "Amerika's" } : { kind: "cloud", provider: i.provider, model: i.model, bloc: classifyModel(i.model) });
  }
  return data.apps;
}

/** Vult het ontwikkelteam: per rol de 3 best passende modellen, liefst uit verschillende families. Claude blijft leider (voorzitter), niet in een rol, om usage te sparen. */
export function autoFillDevTeam(data, runtime = null) {
  ensureApps(data);
  const prefs = ensureCouncilPrefs(data);
  const pool = [], seen = new Set();
  const push = i => { if (validEntry(i) && !seen.has(entryId(i))) { seen.add(entryId(i)); pool.push(i); } };
  for (const m of [...prefs.councilMembers, ...prefs.bench]) push({ kind: "cloud", provider: m.provider, model: m.model });
  for (const p of CLOUD_PROVIDERS) {
    if (runtime?.providers?.length && !runtime.providers.find(x => x.id === p.id)?.has_key) continue;
    for (const model of runtime?.models?.[p.id] || []) push({ kind: "cloud", provider: p.id, model });
  }
  const rank = (role, i) => {
    const f = familyOf(i.model);
    const base = f ? scoreOf(f.id, role.scoreKey) * 0.6 + scoreOf(f.id) * 0.4 : 40;
    return base + (f && role.tasks.some(t => f.tasks.includes(t)) ? 12 : 0) + (role.id === "dev-ux" && isVisionModel(i.model) ? 15 : 0);
  };
  const summary = {};
  for (const role of DEV_ROLES) {
    const sorted = [...pool].sort((a, b) => rank(role, b) - rank(role, a));
    const picked = [], fams = new Set();
    for (const i of sorted) { if (picked.length >= DEV_TEAM_SIZE) break; const fid = familyOf(i.model)?.id || i.model; if (!fams.has(fid)) { picked.push(i); fams.add(fid); } }
    for (const i of sorted) { if (picked.length >= DEV_TEAM_SIZE) break; if (!picked.includes(i)) picked.push(i); }
    data.devTeam[role.id] = picked.map(i => ({ kind: "cloud", provider: i.provider, model: i.model, bloc: classifyModel(i.model) }));
    summary[role.id] = picked.length;
  }
  return summary;
}

/** Haalt een werkend HTML-document uit een AI-antwoord (met of zonder ```html codeblok). */
export function extractHtmlDocument(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  const fenced = text.match(/```(?:html|htm)?\s*\r?\n([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;
  const docStart = candidate.search(/<!doctype\s+html|<html[\s>]/i);
  if (docStart >= 0) {
    const slice = candidate.slice(docStart);
    const endIdx = slice.search(/<\/html>/i);
    return (endIdx >= 0 ? slice.slice(0, endIdx + 7) : slice).trim();
  }
  if (/<(body|main|div|section|script|style)[\s>]/i.test(candidate)) {
    return `<!DOCTYPE html>\n<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body>\n${candidate}\n</body></html>`;
  }
  return "";
}

/**
 * Kiest 3 samenwerkende AI-specialisten (Architect/UX, Bouwer, Tester/Beveiliger) uit het Ontwikkelteam,
 * met automatische fallback naar de actieve Council-leden zodat samen bouwen altijd werkt.
 */
export function selectAppBuildTeam(data, runtime = null) {
  ensureApps(data);
  const prefs = ensureCouncilPrefs(data);
  const hasKeyMap = runtime?.providers?.length
    ? Object.fromEntries(runtime.providers.map(p => [p.id, !!p.has_key]))
    : null;
  const claudeAvail = !!runtime?.cli?.find?.(c => c.tool === "claude")?.available;
  const isUsable = m => {
    if (!m) return false;
    if (m.kind === "cli") return claudeAvail;
    if (!hasKeyMap) return true;
    return !!hasKeyMap[m.provider];
  };

  const candidates = [
    ...(data.devTeam["dev-architect"] || []),
    ...(data.devTeam["dev-engineer"] || []),
    ...(data.devTeam["dev-qa"] || []),
    ...(data.devTeam["dev-ux"] || []),
    ...(data.devTeam["dev-security"] || []),
    ...prefs.councilMembers.map(m => ({ kind: "cloud", provider: m.provider, model: m.model })),
    ...prefs.bench.map(m => ({ kind: "cloud", provider: m.provider, model: m.model })),
  ].filter(isUsable);

  const unique = [];
  const seen = new Set();
  for (const c of candidates) {
    const k = entryId(c);
    if (!seen.has(k)) { seen.add(k); unique.push(c); }
  }
  if (!unique.length && claudeAvail) unique.push({ kind: "cli", tool: "claude" });
  if (!unique.length && data.preferences?.localModel) {
    unique.push({ kind: "cloud", provider: "ollama", model: data.preferences.localModel });
  }
  if (!unique.length) return { architect: null, builder: null, qa: null, all: [] };

  // Probeer 3 verschillende modellen (liefst verschillende families) te verdelen over de 3 bouwrollen.
  const pickDistinct = (preferredList, used) => {
    for (const m of preferredList) {
      if (isUsable(m) && !used.has(entryId(m))) { used.add(entryId(m)); return m; }
    }
    for (const m of unique) {
      if (!used.has(entryId(m))) { used.add(entryId(m)); return m; }
    }
    return unique[0];
  };
  const used = new Set();
  const architect = pickDistinct([...(data.devTeam["dev-architect"] || []), ...(data.devTeam["dev-ux"] || [])], used);
  const builder = pickDistinct(data.devTeam["dev-engineer"] || [], used);
  const qa = pickDistinct([...(data.devTeam["dev-qa"] || []), ...(data.devTeam["dev-security"] || [])], used);
  return { architect, builder, qa, all: unique.slice(0, 3) };
}

/**
 * Laat het 3-AI ontwikkelteam samen een werkende, self-contained web-app ontwerpen, bouwen,
 * op fouten/veiligheid controleren en verbeteren (v1, v2, ...).
 */
export async function buildAppWithTeam({ data, appId, instruction, runtime = null, invoke, onProgress = () => {} }) {
  const apps = ensureApps(data);
  const app = apps.find(a => a.id === appId);
  if (!app) throw new Error("App niet gevonden.");
  const reqText = String(instruction || "").trim() || `Bouw een eerste volledige, bruikbare versie van ${app.name}: ${app.description || "handige persoonlijke web-app"}.`;

  if (runtime && !runtime.loaded && invoke) {
    try { await refreshConnections(runtime, invoke); } catch { /* ga door met bekende leden */ }
  }
  const team = selectAppBuildTeam(data, runtime);
  if (!team.builder) {
    throw new Error("Geen verbonden AI-modellen gevonden voor het ontwikkelteam. Voeg eerst een gratis API-sleutel toe bij AI-verbindingen of selecteer een lokaal Ollama-model.");
  }

  const ask = makeAsk(invoke);
  const prevBuild = app.builds[0] || null;
  const contributors = [];
  const markContributor = (roleLabel, member) => {
    if (!member) return;
    const tag = `${roleLabel}: ${entryLabel(member)}`;
    if (!contributors.includes(tag)) contributors.push(tag);
  };

  // Fase 1: Architect & UX-ontwerp
  onProgress(`1/4 🏛️ Architect (${entryLabel(team.architect)}) maakt ontwerp & functies…`);
  let architecture = "";
  try {
    architecture = await ask(team.architect, [
      { role: "system", content: "Je bent de Architect & UX-ontwerper van The Council. Schrijf een beknopt, concreet Nederlands bouwplan (max 250 woorden): schermindeling, belangrijkste knoppen, lokale opslag (localStorage) en mobiel + desktop UX. Altijd €0, geen betaalde API's, geen geheimen." },
      { role: "user", content: `App: ${app.name}\nBeschrijving: ${app.description}\n${prevBuild ? `Huidige versie: v${prevBuild.version} (bouw voort op het bestaande ontwerp).` : "Eerste versie (v1)."}\nOpdracht van eigenaar:\n${reqText}` },
    ]);
    markContributor("Architect/UX", team.architect);
  } catch (e) {
    architecture = `Architect-stap overgeslagen (${String(e?.message ?? e)}). Direct door naar Bouwer.`;
  }

  // Fase 2: Bouwer schrijft volledige werkende single-file HTML/CSS/JS app
  onProgress(`2/4 💻 Bouwer (${entryLabel(team.builder)}) schrijft werkende app-code…`);
  const builderSystem =
    "Je bent de Hoofdbouwer van The Council App Studio. Lever ÉÉN volledig zelfstandig, direct werkend HTML5-bestand (inclusief ingebedde <style> en <script>) zonder externe CDN-afhankelijkheden of API-sleutels. Gebruik een strak modern donker thema, 100% Nederlandse UI, responsieve layout voor pc én gsm, localStorage voor eigen gegevens, en zorg dat elke knop echt werkt. Geef je uitvoer in één ```html ... ``` codeblok.";
  const builderUser = [
    `App: ${app.name} — ${app.description}`,
    `Opdracht: ${reqText}`,
    architecture ? `Architectuur & UX-plan:\n${architecture}` : "",
    prevBuild ? `Bestaande werkende code (v${prevBuild.version}) om op voort te bouwen (gooi goede functies niet weg):\n\`\`\`html\n${prevBuild.html.slice(0, 24_000)}\n\`\`\`` : "",
  ].filter(Boolean).join("\n\n");

  const draftRaw = await ask(team.builder, [
    { role: "system", content: builderSystem },
    { role: "user", content: builderUser },
  ]);
  markContributor("Bouwer", team.builder);
  let html = extractHtmlDocument(draftRaw);
  if (!html) {
    throw new Error("De Bouwer-AI leverde geen geldig HTML-document op. Probeer opnieuw of kies een ander model in het Ontwikkelteam.");
  }

  // Fase 3: Tester & Beveiliger controleert de code op bugs, kapotte handlers en XSS
  onProgress(`3/4 🧪 Tester & Beveiliger (${entryLabel(team.qa)}) controleert code op fouten…`);
  let qaNotes = "";
  try {
    qaNotes = await ask(team.qa, [
      { role: "system", content: "Je bent de QA-Tester & Beveiliger van The Council. Controleer deze HTML/CSS/JS-app kritisch op: 1) JS-syntax- of runtimefouten, 2) niet-werkende knoppen/formulieren, 3) mobiele layout-bugs, 4) XSS / onveilige innerHTML. Geef een korte, concrete lijst met max 6 concrete fixpunten in het Nederlands, of zeg 'GEEN KRITIEKE BUGS'." },
      { role: "user", content: `Opdracht: ${reqText}\n\nGegenereerde app-code:\n\`\`\`html\n${html.slice(0, 28_000)}\n\`\`\`` },
    ]);
    markContributor("Tester/Beveiliger", team.qa);
  } catch (e) {
    qaNotes = `QA-controle niet bereikbaar (${String(e?.message ?? e)}).`;
  }

  // Fase 4: Verbeterde eindversie als QA echte verbeterpunten vond
  const hasRealFixes = qaNotes && !/geen kritieke bugs/i.test(qaNotes) && !qaNotes.startsWith("QA-controle niet bereikbaar");
  if (hasRealFixes) {
    onProgress(`4/4 ✨ Bouwer (${entryLabel(team.builder)}) verwerkt alle QA-verbeteringen…`);
    try {
      const fixedRaw = await ask(team.builder, [
        { role: "system", content: builderSystem },
        { role: "user", content: `Verwerk onderstaande QA- en beveiligingsbevindingen in de app en lever het verbeterde, volledige HTML-bestand terug in één \`\`\`html ... \`\`\` blok.\n\nQA-bevindingen:\n${qaNotes}\n\nHuidige code:\n\`\`\`html\n${html.slice(0, 28_000)}\n\`\`\`` },
      ]);
      const improvedHtml = extractHtmlDocument(fixedRaw);
      if (improvedHtml) html = improvedHtml;
    } catch {
      // Behoud de werkende bouwversie uit stap 2 als de revisieronde een rate-limit raakt.
    }
  }

  const nextVersion = (prevBuild?.version || 0) + 1;
  const build = sanitizeBuild({
    version: nextVersion,
    at: new Date().toLocaleString("nl-BE"),
    prompt: reqText,
    html,
    architecture,
    qaNotes,
    contributors,
  }, nextVersion);

  const liveApp = data.apps.find(a => a.id === appId) || app;
  liveApp.builds = Array.isArray(liveApp.builds) ? liveApp.builds : [];
  liveApp.builds.unshift(build);
  if (liveApp.builds.length > MAX_BUILDS_PER_APP) liveApp.builds.length = MAX_BUILDS_PER_APP;
  if (liveApp.status === "Idee") liveApp.status = "Ontwikkeling";
  return { build, app: liveApp, contributors, qaNotes };
}

export function appInstructions(app) {
  return [
    `Dit project is de app "${app.name}" (${app.status}). ${app.description}`,
    app.url ? `App: ${app.url}` : "", app.repo ? `Repo: ${app.repo}${app.folder ? ` (map ${app.folder})` : ""}` : "",
    app.repo ? "Werk je aan de code? Lees eerst AGENTS.md in die repo en de README van de map. Zo blijft de app werken op de toestellen waar hij geïnstalleerd is." : "",
    "Werkwijze: het ontwikkelteam van The Council werkt per rol (onderzoeker, productontwerper, architect, UX/UI, bouwer, tester, beveiliging, documentatie), 3 specialisten per rol die elkaars werk controleren. Claude is de leider en schrijft het eindantwoord.",
    "Regels: eerst begrijpen, dan plannen, dan bouwen en testen. Bestaande apps nooit van nul herbouwen zonder akkoord. Altijd gratis. Nederlandse interface. Nooit sleutels of wachtwoorden in code.",
    app.confidential ? "VERTROUWELIJK: werkinformatie met integriteit behandelen; alleen bewaren in de eigen privé-repo's van de eigenaar; niets publiek delen." : "",
  ].filter(Boolean).join("\n");
}

/** Zorgt voor een eigen project per app en maakt het actief. Geeft het project terug. */
export function openAppProject(data, appId) {
  const app = ensureApps(data).find(a => a.id === appId);
  if (!app) return null;
  data.projects ??= [];
  let project = data.projects.find(p => p.id === app.projectId);
  if (!project) {
    project = { id: "app-" + app.id, name: "App: " + app.name, description: app.description, instructions: appInstructions(app), status: "Actief", progress: 0, phase: "Ontwikkeling", steps: ["Onderzoek", "Plan", "Ontwerp", "Bouwen", "Testen", "Documenteren", "Release"], createdAt: new Date().toISOString(), appId: app.id };
    const gh = parseRepoUrl(app.repo);
    if (gh) { project.repo = `${gh.owner}/${gh.repo}`; project.repoFolder = app.folder || ""; }
    if (!data.projects.some(p => p.id === project.id)) data.projects.push(project); else project = data.projects.find(p => p.id === project.id);
    app.projectId = project.id;
  }
  // Ouder project zonder koppeling: alsnog de repo en map van de app invullen.
  const gh = parseRepoUrl(app.repo);
  if (gh && !project.repo) { project.repo = `${gh.owner}/${gh.repo}`; project.repoFolder = app.folder || ""; }
  data.activeProjectId = project.id;
  const prefs = ensureCouncilPrefs(data);
  if (!DEV_ROLES.some(r => r.id === prefs.chatTeam)) prefs.chatTeam = "dev-product";
  return project;
}

export function addApp(data, name, description) {
  const n = String(name || "").trim();
  if (!n) return "Geef een naam.";
  ensureApps(data);
  const base = n.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "app";
  let id = base, k = 2;
  while (data.apps.some(a => a.id === id)) id = `${base}-${k++}`;
  data.apps.push({ id, name: n.slice(0, 80), description: String(description || "").trim().slice(0, 500), status: "Idee", url: "", repo: "", folder: "", confidential: false, projectId: "", builds: [] });
  return id;
}

export const APP_STUDIO_TEMPLATES = [
  { id: "pomodoro", label: "⏱️ Studie & Focus Timer", prompt: "Bouw een donkere, mobielvriendelijke Pomodoro-studietimer met takenlijst, aanpasbare blokken (25/5 min), dagteller, geluidssignaal (Web Audio) en automatische opslag in localStorage." },
  { id: "budget", label: "💰 Budget & Sparen", prompt: "Bouw een overzichtelijke persoonlijke budget- en spaartracker in het Nederlands met inkomsten, vaste kosten, spaarpercentage, een duidelijke canvas-grafiek, zoekfilter en CSV-export." },
  { id: "flashcards", label: "🧠 Flashcards & Overhoren", prompt: "Bouw een interactieve flashcards- en overhoorapp met eigen vakken/decks, kaartjes omdraaien, 'Wist ik / Nog oefenen'-knoppen, scorevoortgang en localStorage-opslag." },
  { id: "kanban", label: "✅ Project & Habit Board", prompt: "Bouw een strak Kanban-takenbord (Te doen / Bezig / Klaar) met prioriteitslabels, zoekbalk, dagelijkse gewoontetracker en lokale opslag." },
];

/** Herstelt een oudere buildversie als nieuwe topversie zonder de versiegeschiedenis te verliezen. */
export function restoreBuildVersion(data, appId, version) {
  const apps = ensureApps(data);
  const app = apps.find(a => a.id === appId);
  if (!app || !Array.isArray(app.builds) || !app.builds.length) return null;
  const target = app.builds.find(b => b.version === Number(version));
  if (!target) return null;
  const latestVersion = Math.max(...app.builds.map(b => Number(b.version) || 0));
  const restored = sanitizeBuild({
    ...target,
    version: latestVersion + 1,
    at: new Date().toLocaleString("nl-BE"),
    prompt: `Hersteld vanaf v${target.version}${target.prompt ? ` (${target.prompt})` : ""}`,
  }, latestVersion + 1);
  app.builds.unshift(restored);
  if (app.builds.length > MAX_BUILDS_PER_APP) app.builds.length = MAX_BUILDS_PER_APP;
  return restored;
}

export function appsView(data, esc) {
  const apps = ensureApps(data);
  const teamFilled = DEV_ROLES.reduce((n, r) => n + data.devTeam[r.id].length, 0);
  if (!studioState.activeAppId || !apps.some(a => a.id === studioState.activeAppId)) {
    studioState.activeAppId = apps[0]?.id || "";
    studioState.selectedVersion = 0;
  }
  const activeApp = apps.find(a => a.id === studioState.activeAppId) || null;
  const latestBuild = activeApp?.builds?.[0] || null;
  const activeBuild = activeApp?.builds?.find(b => b.version === studioState.selectedVersion) || latestBuild;
  const viewingOlder = Boolean(activeBuild && latestBuild && activeBuild.version !== latestBuild.version);
  const buildTeam = selectAppBuildTeam(data);
  const roleCards = DEV_ROLES.map(r => `<div class="dev-role"><b>${r.icon} ${esc(r.label)} <span>${data.devTeam[r.id].length}/3</span></b><small>${esc(r.description)}</small>${data.devTeam[r.id].map(m => `<span class="pill">${esc(entryLabel(m))}</span>`).join("") || `<span class="obs-muted">nog leeg</span>`}</div>`).join("");
  const cards = apps.map(a => {
    const latest = a.builds?.[0];
    return `<article class="app-card ${a.confidential ? "conf" : ""}">
    <div class="app-head"><b>${esc(a.name)}${latest ? ` <span class="pill conn-ok">v${latest.version}</span>` : ""}</b><select data-app-status="${esc(a.id)}">${STATUSES.map(s => `<option ${a.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
    <p>${esc(a.description)}</p>${a.confidential ? `<small class="app-conf">🔒 Vertrouwelijk: alleen in je eigen privé-repo's</small>` : ""}
    <div class="app-actions"><button class="primary" data-app-studio="${esc(a.id)}">⚡ Samen bouwen (AI-team)</button><button data-app-work="${esc(a.id)}">💬 Chat</button>${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">Openen ↗</a>` : ""}${a.repo ? `<a href="${esc(a.repo + (a.folder ? "/tree/main/" + a.folder : ""))}" target="_blank" rel="noopener noreferrer">Repo ↗</a>` : ""}<button data-app-link="${esc(a.id)}">🔗 Link</button></div>
  </article>`;
  }).join("");

  const teamPills = buildTeam.builder
    ? `<div class="role-slots" style="margin:8px 0">
        <span class="pill conn-ok">🏛️ Architect/UX: <b>${esc(entryLabel(buildTeam.architect))}</b></span>
        <span class="pill conn-ok">💻 Bouwer: <b>${esc(entryLabel(buildTeam.builder))}</b></span>
        <span class="pill conn-ok">🧪 Tester/Beveiliger: <b>${esc(entryLabel(buildTeam.qa))}</b></span>
      </div>`
    : `<div class="conn-result err" style="margin:8px 0"><p>Geen AI-modellen gekoppeld. Klik op <b>✨ Vul automatisch</b> hieronder of voeg eerst een gratis API-sleutel toe bij <b>AI-verbindingen</b>.</p></div>`;

  const versionSelect = activeApp?.builds?.length > 1
    ? `<label class="obs-check">Versie: <select id="studio-version">${activeApp.builds.map(b => `<option value="${b.version}" ${activeBuild?.version === b.version ? "selected" : ""}>v${b.version} (${esc(b.at || "")})</option>`).join("")}</select></label>`
    : "";

  const templateChips = `<div class="conn-row" style="margin:6px 0;flex-wrap:wrap"><small class="obs-muted">Startsjablonen:</small>${APP_STUDIO_TEMPLATES.map(t => `<button type="button" class="link-btn" data-studio-template="${esc(t.id)}" ${studioState.busy ? "disabled" : ""}>${esc(t.label)}</button>`).join("")}</div>`;

  const previewHtml = activeBuild
    ? `<div style="margin-top:12px">
        <div class="paneltitle" style="margin-bottom:8px">
          <b>Live werkende app · ${esc(activeApp.name)} v${activeBuild.version}</b>
          <div class="backup-actions">
            ${versionSelect}
            ${viewingOlder ? `<button id="studio-restore-version" title="Maak deze eerdere versie weer de nieuwste">↩️ Herstel v${activeBuild.version} als nieuwste</button>` : ""}
            <button id="studio-download">⬇ Download .html app</button>
            <button id="studio-copy-html">📋 Kopieer HTML</button>
            <button id="studio-toggle-code">${studioState.showCode ? "👁️ Verberg code" : "</> Bekijk code"}</button>
            <button id="studio-to-selfwork" title="Zet dit als echte repo-taak (plan → PR) in Zelf verbeteren">🛠️ Naar Zelfwerk (repo-PR)</button>
          </div>
        </div>
        ${activeBuild.contributors?.length ? `<small class="obs-muted" style="display:block;margin-bottom:8px">Samen ontwikkeld door: ${esc(activeBuild.contributors.join(" · "))}</small>` : ""}
        <iframe id="studio-preview" title="Live preview van ${esc(activeApp.name)}" sandbox="allow-scripts allow-forms" srcdoc="${esc(activeBuild.html)}" style="width:100%;height:520px;border:1px solid #343e53;border-radius:12px;background:#0b0f18"></iframe>
        ${studioState.showCode ? `<details open style="margin-top:8px"><summary>HTML/CSS/JS broncode (v${activeBuild.version})</summary><pre class="sw-pre" style="max-height:360px;overflow:auto">${esc(activeBuild.html)}</pre></details>` : ""}
        ${activeBuild.qaNotes ? `<details style="margin-top:8px"><summary>🔍 QA-foutencontrole & Architectuurplan van het AI-team</summary>${activeBuild.architecture ? `<p class="obs-muted"><b>Architectuur:</b></p><pre class="sw-pre">${esc(activeBuild.architecture)}</pre>` : ""}<p class="obs-muted"><b>QA & Beveiligingscontrole:</b></p><pre class="sw-pre">${esc(activeBuild.qaNotes)}</pre></details>` : ""}
      </div>`
    : `<p class="obs-muted" style="margin-top:10px">Nog geen gebouwde versie voor <b>${esc(activeApp?.name || "deze app")}</b>. Kies hierboven een startsjabloon of typ wat de app moet kunnen en klik op <b>⚡ Bouw app met AI-team</b> — je 3 AI's ontwerpen, schrijven en controleren samen een direct werkende app!</p>`;

  return `<div class="intro"><div><h2>Mijn apps &amp; Multi-AI App Studio</h2><p>Laat je 3 samenwerkende AI-specialisten (<b>Architect/UX → Bouwer → Tester/Beveiliger</b>) hier direct complete, werkende apps voor je ontwikkelen, testen en verbeteren — én laat The Council via <b>Zelf verbeteren</b> aan zichzelf werken.</p></div><button class="primary" data-page="Zelf verbeteren">🛠️ The Council werkt aan zichzelf →</button></div>
  <section class="panel" id="ai-app-studio">
    <div class="paneltitle"><h3>⚡ Multi-AI App Studio (samen apps bouwen · €0)</h3><label class="obs-check">Actieve app: <select id="studio-app-select">${apps.map(a => `<option value="${esc(a.id)}" ${activeApp?.id === a.id ? "selected" : ""}>${esc(a.name)}${a.builds?.length ? ` (v${a.builds[0].version})` : ""}</option>`).join("")}</select></label></div>
    ${teamPills}
    ${templateChips}
    <textarea id="studio-prompt" rows="3" style="width:100%;margin-top:6px" placeholder="${latestBuild ? `Beschrijf hoe het AI-team ${activeApp?.name} v${latestBuild.version} moet verbeteren (bv. 'voeg statistieken, donkere modus en mobiele knoppen toe')…` : `Beschrijf wat het 3-AI team voor ${activeApp?.name || "je nieuwe app"} moet bouwen (bv. 'een overzichtelijke tracker met taken, timer, grafiek en lokale opslag')…`}">${esc(studioState.prompt)}</textarea>
    <div class="backup-actions" style="margin-top:8px">
      <button class="primary" id="studio-build" ${studioState.busy || !activeApp || !buildTeam.builder ? "disabled" : ""}>${studioState.busy ? "⏳ AI-team bouwt samen…" : latestBuild ? `🔄 Verbeter ${esc(activeApp.name)} (naar v${(Number(latestBuild.version) || 0) + 1})` : `⚡ Bouw ${esc(activeApp?.name || "app")} met 3 AI's`}</button>
      ${activeApp ? `<button id="studio-council-task" ${studioState.busy ? "disabled" : ""} title="${esc(jargonText("selfwork"))}">🛠️ Stuur opdracht naar The Council Zelfwerk</button>` : ""}
    </div>
    ${studioState.progress ? `<p class="council-status" style="margin-top:8px">${esc(studioState.progress)}</p>` : ""}
    ${studioState.error ? `<div class="conn-result err" style="margin-top:8px"><p>${esc(studioState.error)}</p></div>` : ""}
    ${studioState.notice ? `<div class="conn-result ok" style="margin-top:8px"><p>${esc(studioState.notice)}</p></div>` : ""}
    ${previewHtml}
  </section>
  <div class="apps-grid">${cards}</div>
  <div class="panel app-new"><h3>＋ Nieuwe app bedenken &amp; direct bouwen</h3><div class="conn-row"><input id="app-new-name" class="search" placeholder="Naam van de app"><input id="app-new-desc" class="search" placeholder="Wat moet ze doen? (kort)"><button class="primary" id="app-new-add">Aanmaken &amp; openen in Studio</button></div></div>
  <div class="panel"><div class="paneltitle"><h3>🛠️ Ontwikkelteam (${teamFilled}/${DEV_ROLES.length * 3}) · leider: Claude</h3><button class="primary" id="dev-fill">✨ Vul automatisch</button></div><p class="obs-sub">Apart van de raad. Per rol 3 specialisten: één ontwerpt/bouwt, één zoekt fouten, één verbetert en controleert. Scan eerst bij Kandidaten om meer gratis modellen te vinden.</p><div class="dev-roles">${roleCards}</div></div>`;
}

export function bindApps({ getData, runtime, invoke, save, addLog, rerender, goToChat }) {
  const $ = s => document.querySelector(s);
  const resolveInvoke = async () => invoke || (await import("@tauri-apps/api/core")).invoke;

  document.querySelectorAll("[data-app-studio]").forEach(b => b.onclick = () => {
    studioState.activeAppId = b.dataset.appStudio;
    studioState.selectedVersion = 0;
    studioState.error = "";
    studioState.notice = "";
    rerender();
    document.querySelector("#ai-app-studio")?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  });
  document.querySelectorAll("[data-app-work]").forEach(b => b.onclick = () => {
    const data = getData();
    const p = openAppProject(data, b.dataset.appWork);
    if (!p) return;
    addLog("Gestart met werken aan " + p.name); save(); goToChat();
    // README, commits en PR's van de app-map ophalen als context voor de raad (best effort,
    // met de bestaande GitHub-aanmelding; een fout komt bij Projecten te staan).
    if (p.repo && !p.repoReadmeFetchedAt) {
      linkProjectToRepo(data, p.id, "https://github.com/" + p.repo, p.repoFolder).then(() => save()).catch(() => {});
    }
  });
  document.querySelectorAll("[data-app-status]").forEach(s => s.onchange = () => {
    const a = ensureApps(getData()).find(x => x.id === s.dataset.appStatus); if (a) { a.status = s.value; save(); }
  });
  document.querySelectorAll("[data-app-link]").forEach(b => b.onclick = () => {
    const a = ensureApps(getData()).find(x => x.id === b.dataset.appLink); if (!a || typeof prompt !== "function") return;
    const url = prompt(`Link om ${a.name} te openen (https://…)`, a.url || ""); if (url === null) return;
    a.url = safeUrl(url); save(); rerender();
  });

  const appSel = $("#studio-app-select");
  if (appSel) appSel.onchange = () => {
    studioState.activeAppId = appSel.value;
    studioState.selectedVersion = 0;
    studioState.error = "";
    studioState.notice = "";
    rerender();
  };
  const verSel = $("#studio-version");
  if (verSel) verSel.onchange = () => {
    studioState.selectedVersion = Number(verSel.value) || 0;
    rerender();
  };
  const promptEl = $("#studio-prompt");
  if (promptEl) promptEl.oninput = () => { studioState.prompt = promptEl.value; };
  document.querySelectorAll("[data-studio-template]").forEach(b => b.onclick = () => {
    const tpl = APP_STUDIO_TEMPLATES.find(t => t.id === b.dataset.studioTemplate);
    if (!tpl) return;
    studioState.prompt = tpl.prompt;
    studioState.notice = `Sjabloon "${tpl.label}" ingevuld — klik op ⚡ Bouw om het 3-AI team te starten.`;
    rerender();
    $("#studio-prompt")?.focus();
  });

  const buildBtn = $("#studio-build");
  if (buildBtn) buildBtn.onclick = async () => {
    if (studioState.busy || !studioState.activeAppId) return;
    studioState.busy = true;
    studioState.error = "";
    studioState.notice = "";
    studioState.progress = "Ontwikkelteam starten…";
    rerender();
    try {
      const inv = await resolveInvoke();
      const res = await buildAppWithTeam({
        data: getData(),
        appId: studioState.activeAppId,
        instruction: studioState.prompt,
        runtime,
        invoke: inv,
        onProgress: msg => { studioState.progress = msg; rerender(); },
      });
      studioState.selectedVersion = res.build.version;
      studioState.prompt = "";
      studioState.notice = `✓ ${res.app.name} v${res.build.version} is live gebouwd en op fouten gecontroleerd door ${res.contributors.length} specialist(en)!`;
      addLog(`AI App Studio: ${res.app.name} v${res.build.version} gebouwd (${res.contributors.join(", ")})`);
      save();
    } catch (e) {
      studioState.error = String(e?.message ?? e);
    } finally {
      studioState.busy = false;
      studioState.progress = "";
      rerender();
    }
  };

  const toggleCode = $("#studio-toggle-code");
  if (toggleCode) toggleCode.onclick = () => { studioState.showCode = !studioState.showCode; rerender(); };

  const restoreBtn = $("#studio-restore-version");
  if (restoreBtn) restoreBtn.onclick = () => {
    const restored = restoreBuildVersion(getData(), studioState.activeAppId, studioState.selectedVersion);
    if (!restored) return;
    studioState.selectedVersion = restored.version;
    studioState.notice = `↩️ Versie hersteld als nieuwe topversie v${restored.version}.`;
    addLog(`AI App Studio: eerdere versie hersteld als v${restored.version}`);
    save(); rerender();
  };

  const copyBtn = $("#studio-copy-html");
  if (copyBtn) copyBtn.onclick = async () => {
    const app = ensureApps(getData()).find(a => a.id === studioState.activeAppId);
    const build = app?.builds?.find(b => b.version === studioState.selectedVersion) || app?.builds?.[0];
    if (!build?.html) return;
    if (typeof navigator?.clipboard?.writeText !== "function") {
      studioState.error = "Klembord is niet beschikbaar in deze omgeving.";
      rerender();
      return;
    }
    try {
      await navigator.clipboard.writeText(build.html);
      studioState.error = "";
      studioState.notice = `📋 HTML-code van ${app.name} v${build.version} gekopieerd naar klembord.`;
    } catch {
      studioState.error = "Kopiëren naar klembord mislukt.";
    }
    rerender();
  };

  const dlBtn = $("#studio-download");
  if (dlBtn) dlBtn.onclick = () => {
    const app = ensureApps(getData()).find(a => a.id === studioState.activeAppId);
    const build = app?.builds?.find(b => b.version === studioState.selectedVersion) || app?.builds?.[0];
    if (!app || !build) return;
    const url = URL.createObjectURL(new Blob([build.html], { type: "text/html;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${app.id}-v${build.version}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    addLog(`App geëxporteerd als HTML: ${app.name} v${build.version}`);
  };

  const sendToSelfWork = (extraSpec = "") => {
    const data = getData();
    const app = ensureApps(data).find(a => a.id === studioState.activeAppId);
    if (!app) return;
    const desc = (studioState.prompt || "").trim() || app.description || app.name;
    const task = `Bouw of verbeter functie voor "${app.name}": ${desc}${extraSpec ? "\n\n" + extraSpec : ""}`;
    addTask(data, task);
    data.selfWorkPaused = false;
    studioState.notice = `🛠️ Taak toegevoegd aan de Doorlopende takenrij van The Council voor "${app.name}". Open 'Zelf verbeteren' of 'Chat' om het plan goed te keuren.`;
    addLog(`App Studio → Zelfwerk-taak toegevoegd voor ${app.name}`);
    save(); rerender();
  };
  const toSwBtn = $("#studio-to-selfwork");
  if (toSwBtn) toSwBtn.onclick = () => {
    const app = ensureApps(getData()).find(a => a.id === studioState.activeAppId);
    const build = app?.builds?.find(b => b.version === studioState.selectedVersion) || app?.builds?.[0];
    sendToSelfWork(build?.architecture ? `Architectuurplan uit App Studio:\n${build.architecture.slice(0, 1500)}` : "");
  };
  const councilTaskBtn = $("#studio-council-task");
  if (councilTaskBtn) councilTaskBtn.onclick = () => sendToSelfWork("");

  const add = $("#app-new-add");
  if (add) add.onclick = () => {
    const id = addApp(getData(), $("#app-new-name").value, $("#app-new-desc").value);
    if (!/^[a-z0-9-]+$/.test(id)) { alert(id); return; }
    studioState.activeAppId = id;
    studioState.selectedVersion = 0;
    studioState.notice = "Nieuwe app aangemaakt! Beschrijf hierboven wat de 3 AI's moeten bouwen en klik op ⚡ Bouw.";
    addLog("Nieuwe app aangemaakt: " + id);
    save(); rerender();
  };
  const fill = $("#dev-fill");
  if (fill) fill.onclick = () => { const s = autoFillDevTeam(getData(), runtime); addLog("Ontwikkelteam gevuld: " + Object.values(s).reduce((a, b) => a + b, 0) + " plaatsen"); save(); rerender(); };
}

/** Team voor de chat: geeft { role, members } als de gekozen rol een ontwikkelrol is, anders null. */
export function devTeamFor(data, roleId) {
  const role = DEV_ROLES.find(r => r.id === roleId);
  if (!role) return null;
  ensureApps(data);
  return { role, members: data.devTeam[role.id] };
}
