// Apps-tab (kleine versie, eigenaar 2026-12-14): overzicht van de apps van de eigenaar en een apart
// ONTWIKKELTEAM (los van de raad) met 7 rollen × 3 specialisten. Claude is de leider (voorzitter).
// "Werk eraan" opent per app een eigen project in Chat; daar kies je de rol van het ontwikkelteam.
import { CLOUD_PROVIDERS, isValidModelName, classifyModel } from "./connections.js";
import { ensureCouncilPrefs, memberKey } from "./council-round.js";
import { familyOf, scoreOf } from "./observatory.js";
import { entryId, entryLabel, isVisionModel } from "./specialist-teams.js";

export const DEV_TEAM_SIZE = 3;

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
export const DEFAULT_APPS = [
  { id: "studybuddy", name: "StudyBuddy", status: "Ontwikkeling", url: "https://claude.ai/artifact/CULoaf1MQCbCFkGRZft9Bq", repo: "https://github.com/BigD2920/ai-software-studio",
    description: "Studie-app voor Graduaat programmeren (C# en Webtech), met podcasts en slides." },
  { id: "teampulse", name: "TeamPulse", status: "Actief", url: "", repo: "", confidential: true,
    description: "Werk-app (vertrouwelijk). Werkdocumenten alleen in je eigen privé-repo's; met integriteit behandelen." },
  { id: "projectplanner", name: "Webshop Projectplanner", status: "Actief", url: "https://claude.ai/artifact/Y38hmSbUB8eC1CA4iyoB7o", repo: "",
    description: "Planner voor het webshopproject." },
  { id: "sneakpeak", name: "SneakPeak", status: "Testfase", url: "https://claude.ai/artifact/Gtc1JjZ6at4BtxrG5uUeJa", repo: "https://github.com/BigD2920/ai-software-studio",
    description: "Lessen opnemen met de gsm als camera (vroeger LesRecorder)." },
  { id: "jobhunter", name: "JobHunter", status: "Actief", url: "https://claude.ai/artifact/LVNi9MxebFh3FJvPqWKxfj", repo: "https://github.com/BigD2920/ai-software-studio",
    description: "Sollicitatietool: vacatures scannen, cv's en brieven." },
  { id: "launcher", name: "Studio-launcher", status: "Actief", url: "https://claude.ai/artifact/3PMWrs3N8aLKxn8ZVPj7Un", repo: "https://github.com/BigD2920/ai-software-studio",
    description: "Centrale startknop voor al je apps." },
];

const STATUSES = ["Idee", "Ontwikkeling", "Testfase", "Actief", "Gepauzeerd", "Gearchiveerd"];
const safeUrl = u => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || "").trim()) ? String(u).trim() : "");

function validEntry(item) {
  if (!item || typeof item !== "object") return false;
  if (item.kind === "cli") return item.tool === "claude";
  return CLOUD_PROVIDERS.some(p => p.id === item.provider) && isValidModelName(item.provider, item.model);
}

export function ensureApps(data) {
  if (!Array.isArray(data.apps)) data.apps = DEFAULT_APPS.map(a => ({ ...a }));
  data.apps = data.apps.filter(a => a && typeof a === "object" && a.id && a.name).map(a => ({
    id: String(a.id), name: String(a.name).slice(0, 80), description: String(a.description || "").slice(0, 500),
    status: STATUSES.includes(a.status) ? a.status : "Idee", url: safeUrl(a.url), repo: safeUrl(a.repo),
    confidential: a.confidential === true, projectId: a.projectId || "",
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

export function appInstructions(app) {
  return [
    `Dit project is de app "${app.name}" (${app.status}). ${app.description}`,
    app.url ? `App: ${app.url}` : "", app.repo ? `Repo: ${app.repo}` : "",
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
    if (!data.projects.some(p => p.id === project.id)) data.projects.push(project); else project = data.projects.find(p => p.id === project.id);
    app.projectId = project.id;
  }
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
  data.apps.push({ id, name: n.slice(0, 80), description: String(description || "").trim().slice(0, 500), status: "Idee", url: "", repo: "", confidential: false, projectId: "" });
  return id;
}

export function appsView(data, esc) {
  const apps = ensureApps(data);
  const teamFilled = DEV_ROLES.reduce((n, r) => n + data.devTeam[r.id].length, 0);
  const roleCards = DEV_ROLES.map(r => `<div class="dev-role"><b>${r.icon} ${esc(r.label)} <span>${data.devTeam[r.id].length}/3</span></b><small>${esc(r.description)}</small>${data.devTeam[r.id].map(m => `<span class="pill">${esc(entryLabel(m))}</span>`).join("") || `<span class="obs-muted">nog leeg</span>`}</div>`).join("");
  const cards = apps.map(a => `<article class="app-card ${a.confidential ? "conf" : ""}">
    <div class="app-head"><b>${esc(a.name)}</b><select data-app-status="${esc(a.id)}">${STATUSES.map(s => `<option ${a.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
    <p>${esc(a.description)}</p>${a.confidential ? `<small class="app-conf">🔒 Vertrouwelijk: alleen in je eigen privé-repo's</small>` : ""}
    <div class="app-actions"><button class="primary" data-app-work="${esc(a.id)}">💬 Werk eraan met het ontwikkelteam</button>${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">Openen ↗</a>` : ""}${a.repo ? `<a href="${esc(a.repo)}" target="_blank" rel="noopener noreferrer">Repo ↗</a>` : ""}<button data-app-link="${esc(a.id)}">🔗 Link</button></div>
  </article>`).join("");
  return `<div class="intro"><div><h2>Mijn apps</h2><p>Al je apps op één plek. Klik "Werk eraan": je krijgt een eigen project in Chat waar het ontwikkelteam (los van de raad) per rol met je meewerkt, met Claude als leider.</p></div></div>
  <div class="apps-grid">${cards}</div>
  <div class="panel app-new"><h3>＋ Nieuwe app bedenken</h3><div class="conn-row"><input id="app-new-name" class="search" placeholder="Naam van de app"><input id="app-new-desc" class="search" placeholder="Wat moet ze doen? (kort)"><button class="primary" id="app-new-add">Aanmaken en starten</button></div></div>
  <div class="panel"><div class="paneltitle"><h3>🛠️ Ontwikkelteam (${teamFilled}/${DEV_ROLES.length * 3}) · leider: Claude</h3><button class="primary" id="dev-fill">✨ Vul automatisch</button></div><p class="obs-sub">Apart van de raad. Per rol 3 specialisten: één doet het werk, één zoekt fouten, één verbetert en controleert. Kies in Chat bij "Team/rol" welke rol aan de beurt is. Scan eerst bij Kandidaten om meer modellen te vinden.</p><div class="dev-roles">${roleCards}</div></div>`;
}

export function bindApps({ getData, runtime, save, addLog, rerender, goToChat }) {
  const $ = s => document.querySelector(s);
  document.querySelectorAll("[data-app-work]").forEach(b => b.onclick = () => {
    const p = openAppProject(getData(), b.dataset.appWork);
    if (p) { addLog("Gestart met werken aan " + p.name); save(); goToChat(); }
  });
  document.querySelectorAll("[data-app-status]").forEach(s => s.onchange = () => {
    const a = ensureApps(getData()).find(x => x.id === s.dataset.appStatus); if (a) { a.status = s.value; save(); }
  });
  document.querySelectorAll("[data-app-link]").forEach(b => b.onclick = () => {
    const a = ensureApps(getData()).find(x => x.id === b.dataset.appLink); if (!a || typeof prompt !== "function") return;
    const url = prompt(`Link om ${a.name} te openen (https://…)`, a.url || ""); if (url === null) return;
    a.url = safeUrl(url); save(); rerender();
  });
  const add = $("#app-new-add");
  if (add) add.onclick = () => {
    const id = addApp(getData(), $("#app-new-name").value, $("#app-new-desc").value);
    if (!/^[a-z0-9-]+$/.test(id)) { alert(id); return; }
    openAppProject(getData(), id); addLog("Nieuwe app aangemaakt: " + id); save(); goToChat();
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
