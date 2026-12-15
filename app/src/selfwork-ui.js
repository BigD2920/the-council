// "The Council werkt aan zichzelf": controle van de benodigde software, repo ophalen,
// doorlopende stappenplannen (bv. Voicechat of repo-roadmap), plan door Claude Code,
// en na jouw goedkeuring per stap een guard-conforme pull request (nooit zelf mergen).
const LINKS = {
  git: ["Git voor Windows", "https://git-scm.com/download/win"],
  gh: ["GitHub CLI", "https://cli.github.com/"],
  claude: ["Claude Code", "https://code.claude.com/docs/en/setup"],
};

export const SELFWORK_TRACKS = [
  {
    id: "voicechat",
    icon: "🎙️",
    label: "Voicechat doorlopend verbeteren",
    description: "5 gerichte stappen om spraak, ruisonderdrukking, NL/BE-stemmen en Top-3 foutcontrole nonstop te verbeteren (telkens aparte PR).",
    steps: [
      "Voicechat stap 1/5: voeg spraakpauze-detectie (stilte-drempel) en een zichtbare microfoon-niveaubalk toe in app/src/voice.js met bijhorende unit tests in app/tests/screen-voice.test.js.",
      "Voicechat stap 2/5: voeg een duidelijke Push-to-Talk (ingedrukt houden of sneltoets) én Hands-free schakelaar toe in app/src/voice.js zonder andere UI-bestanden te breken.",
      "Voicechat stap 3/5: verbeter Vlaamse/Nederlandse stemkeuze, voeg spreektempo-regeling (0.85x–1.35x) en directe onderbreking (barge-in bij nieuw gesprek) toe in app/src/voice.js.",
      "Voicechat stap 4/5: maak in Voicechat-uitvoer compact zichtbaar welke 1 specialist sprak en welke 2 andere specialisten op fouten controleerden (Top-3 spraakteam-samenvatting).",
      "Voicechat stap 5/5: voeg duidelijke mobiele microfoon-permissie-afhandeling en tekst-fallback toe in app/src/voice.js wanneer Web Speech API op Android/iOS beperkt is.",
    ],
  },
  {
    id: "mobile-sync",
    icon: "📱",
    label: "GSM & Multi-Device Sync verbeteren",
    description: "4 stappen om synchronisatie tussen PC, laptop en GSM nog betrouwbaarder en inzichtelijker te maken.",
    steps: [
      "Sync stap 1/4: toon per gesynchroniseerd apparaat (PC, laptop, GSM) het laatste tijdstip en offline wachtrij-status in de sync-samenvatting met tests.",
      "Sync stap 2/4: synchroniseer gedeelde modelvoorkeuren per taak (Issue #33) zonder lokale apparaat-inventaris of gewichten te overschrijven, met unit tests.",
      "Sync stap 3/4: voeg snelle conflictherstel-tests toe voor 3+ apparaten (PC + laptop + GSM) die tegelijk offline berichten en herinneringen aanmaken.",
      "Sync stap 4/4: voeg duidelijke foutuitleg en 1-klik opnieuw-proberen toe bij GitHub rate-limit of offline mobiele verbinding.",
    ],
  },
  {
    id: "roadmap",
    icon: "📋",
    label: "Volgende stappen uit de repo-roadmap",
    description: "4 concrete ontwikkelstappen rechtstreeks in lijn met 04_ROADMAP_PROGRESS.md en AGENT_HANDOFF.md.",
    steps: [
      "Roadmap stap 1/4: lees 04_ROADMAP_PROGRESS.md en AGENT_HANDOFF.md, kies de eerstvolgende kleine open taak zonder lopende PR-claim, voer die uit met unit tests.",
      "Roadmap stap 2/4: voeg een snelle zoek- en filterbalk toe voor oudere chatberichten per project met pure helpers en unit tests.",
      "Roadmap stap 3/4: voeg een automatische gezondheidscontrole toe die dode of verouderde gratis modellen herkent en netjes naar de reservebank verplaatst.",
      "Roadmap stap 4/4: breid de offline testdekking uit voor foutafhandeling, timeouts en herstel na app-herstart.",
    ],
  },
];

export function createSelfRuntime() {
  return { status: null, busy: "", message: "", plan: "", output: "", task: "" };
}

export const planPrompt = task => `Je werkt in de repository van The Council (deze map). Lees eerst AGENTS.md en de documentatie.
Maak ALLEEN een plan, wijzig niets. Opdracht van de eigenaar:
${task}

Geef in het Nederlands: wat je gaat veranderen (bestanden), hoe je test, en risico's. Kort en concreet. Houd de wijziging klein en vermijd bestanden die door open PR's zijn geclaimd.`;

export const runPrompt = (task, plan) => `Je werkt in de repository van The Council (deze map). Volg AGENTS.md strikt.
Voer deze goedgekeurde opdracht uit:
${task}

Goedgekeurd plan:
${plan}

Werkwijze:
1. De app heeft al een geïsoleerde council/*-branch aangemaakt. Blijf op die branch; wissel nooit naar main of een andere branch.
2. Maak de wijzigingen klein en gericht, houd de UI in het Nederlands, zet nooit geheimen of persoonlijke gegevens in de repo, en verander nooit versienummers.
3. Voer geen scripts, builds of tests lokaal uit. De PR triggert geïsoleerde GitHub Actions-tests; schrijf wél unit tests en noteer welke checks moeten slagen.
4. Laat de gewijzigde bestanden netjes staan. De app controleert gevoelige paden, voegt automatisch AGENTS.md claim-regels toe en commit zelf.
5. Push NOOIT, open NOOIT zelf een PR en merge NOOIT. De app controleert de branch en werkboom en pusht/opent daarna zelf de PR.
6. Sluit af met een overzicht van wijzigingen, exacte tests en resterende risico's.`;

export function selfWorkCard(rt, esc) {
  const st = rt.status;
  const row = id => {
    const ok = st?.[id];
    const [label, url] = LINKS[id];
    return `<li class="${ok ? "sw-ok" : "sw-miss"}"><i></i>${esc(label)} ${ok ? "gevonden" : `ontbreekt · <a href="${url}" target="_blank" rel="noopener noreferrer">installeren ↗</a>`}</li>`;
  };
  const ready = st && st.git && st.gh && st.gh_authenticated && st.repo_write_access && st.claude;
  const blockers = Array.isArray(st?.blockers) ? st.blockers : [];
  const openClaims = Array.isArray(st?.open_claims) ? st.open_claims : [];
  return `<section class="panel sw-card"><div class="paneltitle"><h3>🛠️ The Council werkt aan zichzelf</h3><span class="pill ${ready && st.cloned ? "conn-ok" : ""}">${!st ? "controleren…" : ready ? (st.cloned ? "klaar voor zelfwerk" : "repo nog ophalen") : "installatie/login vereist"}</span></div>
<p>Laat The Council stap voor stap aan zijn eigen code werken (bijv. Voicechat of open roadmap-stappen). Per stap maakt Claude Code eerst een plan; na jouw goedkeuring past hij de code aan op een eigen <code>council/*</code>-branch en opent de app automatisch een <b>Samenwerkingsbewaker-conforme PR</b> met de juiste <code>claim:</code>-regels. Jij merget; daarna ontvangen al je apparaten de update.</p>
<ul class="sw-tools">${st ? row("git") + row("gh") + row("claude") : ""}</ul>
${st?.gh_authenticated && st?.gh_user ? `<small class="obs-muted">✓ Aangemeld op GitHub als <b>${esc(st.gh_user)}</b>${st.repo_write_access ? " (schrijfrechten ok)" : " (geen schrijfrechten op BigD2920/the-council)"}.</small>` : ""}
${blockers.length ? `<div class="conn-result err"><small>Wat nog nodig is op deze pc om zelfwerk te starten:</small><ul>${blockers.map(b => `<li><code>${esc(b)}</code></li>`).join("")}</ul></div>` : ""}
${openClaims.length ? `<small class="obs-muted">Actieve open PR-claims (worden automatisch ontweken): ${esc(openClaims.join(" · "))}</small>` : ""}
<div class="backup-actions"><button id="sw-recheck">🔄 Opnieuw controleren</button><button class="primary" id="sw-prepare" ${ready && !rt.busy ? "" : "disabled"}>${st?.cloned ? "Repo bijwerken" : "Repo ophalen"}</button></div>
${st?.folder ? `<small class="obs-muted">Lokale werkmap: ${esc(st.folder)}</small>` : ""}
<label>Losse verbeteropdracht (of gebruik de doorlopende stappenplannen hierboven)<textarea id="sw-task" rows="4" placeholder="Bijvoorbeeld: verbeter ruisonderdrukking en stiltedetectie in Voicechat">${esc(rt.task)}</textarea></label>
<div class="backup-actions"><button id="sw-plan" ${st?.cloned && !rt.busy ? "" : "disabled"}>${rt.busy === "plan" ? "⏳ Plan maken…" : "1. Plan maken"}</button><button class="primary" id="sw-run" ${rt.plan && !rt.busy ? "" : "disabled"}>${rt.busy === "run" ? "⏳ Bezig (kan 10-45 min duren)…" : "2. Goedkeuren: uitvoeren en pull request openen"}</button></div>
${rt.message ? `<div class="conn-result ${/mislukt|fout|niet|conflict/i.test(rt.message) ? "err" : "ok"}"><p>${esc(rt.message)}</p></div>` : ""}
${rt.plan ? `<details open><summary>Plan van Claude</summary><pre class="sw-pre">${esc(rt.plan)}</pre></details>` : ""}
${rt.output ? `<details open><summary>Resultaat</summary><pre class="sw-pre">${esc(rt.output)}</pre></details>` : ""}
</section>`;
}

export function bindSelfWork({ rt, invoke, addLog, rerender }) {
  const $ = s => document.querySelector(s);
  const load = async () => { try { rt.status = await invoke("self_status"); } catch (e) { rt.message = String(e?.message ?? e); } rerender(); };
  if (!rt.status && !rt.loading) { rt.loading = true; load().finally(() => { rt.loading = false; }); }
  const task = $("#sw-task"); if (task) task.oninput = () => { rt.task = task.value; };
  const run = async (busy, fn) => {
    if (rt.busy) return;
    rt.busy = busy; rt.message = ""; rerender();
    try { await fn(); } catch (e) { rt.message = String(e?.message ?? e); }
    rt.busy = ""; rerender();
  };
  const re = $("#sw-recheck"); if (re) re.onclick = () => { rt.status = null; rerender(); load(); };
  const prep = $("#sw-prepare"); if (prep) prep.onclick = () => run("prep", async () => {
    await invoke("self_prepare"); rt.status = await invoke("self_status");
    rt.message = "Repo staat klaar."; addLog("Zelfwerk: repo opgehaald/bijgewerkt");
  });
  const plan = $("#sw-plan"); if (plan) plan.onclick = () => run("plan", async () => {
    if (!rt.task.trim()) throw new Error("Beschrijf eerst wat er moet veranderen.");
    rt.output = "";
    rt.plan = await invoke("self_work", { prompt: planPrompt(rt.task.trim()), mode: "plan", taskTitle: rt.task.trim().slice(0, 120) });
    addLog("Zelfwerk: plan gemaakt");
  });
  const go = $("#sw-run"); if (go) go.onclick = () => run("run", async () => {
    if (typeof globalThis.confirm === "function" && !globalThis.confirm("Claude Code past nu de code aan, pusht een nieuwe branch en opent een pull request. Er wordt niets gemerged. Doorgaan?")) return;
    rt.output = await invoke("self_work", { prompt: runPrompt(rt.task.trim(), rt.plan), mode: "uitvoeren", taskTitle: rt.task.trim().slice(0, 120) });
    rt.message = "Klaar. Bekijk de pull request op GitHub en merge als je tevreden bent."; addLog("Zelfwerk: uitgevoerd, pull request geopend");
  });
}

// ---- Taken op de achtergrond & doorlopende zelfontwikkeling (eigenaar 2026-12-15).
// Eén taak tegelijk in de repo; de chat blijft vrij; goedgekeurde stappen worden doorlopend afgewerkt.
const TASK_STATES = {
  nieuw: ["In de rij", "tk-wait"], plannen: ["Maakt plan…", "tk-busy"], wacht: ["Wacht op jouw goedkeuring", "tk-ask"],
  goedgekeurd: ["Goedgekeurd, in de rij", "tk-wait"], bezig: ["Werkt eraan…", "tk-busy"], klaar: ["Klaar · pull request", "tk-done"],
  fout: ["Mislukt", "tk-err"], gestopt: ["Gestopt", "tk-wait"],
};

// Herstel onderbroken taken één keer per geladen workspace-object. Deze functie wordt
// ook tijdens iedere render aangeroepen; statusmigratie mag lopende taken dus nooit
// opnieuw in de wachtrij zetten of hun zichtbare activiteit terugdraaien.
const recoveredTaskStores = new WeakSet();

export function ensureTasks(data) {
  if (!Array.isArray(data.selfTasks)) data.selfTasks = [];
  if (!recoveredTaskStores.has(data)) {
    for (const t of data.selfTasks) {
      if (t.state === "plannen") t.state = "nieuw";
      else if (t.state === "bezig") t.state = "goedgekeurd";
    }
    recoveredTaskStores.add(data);
  }
  return data.selfTasks;
}

let taskSeq = 0;

export function addTask(data, text, { track = "" } = {}) {
  const tasks = ensureTasks(data);
  const clean = String(text).trim().slice(0, 8000);
  const t = {
    id: "t" + Date.now().toString(36) + (taskSeq++).toString(36),
    text: clean,
    track: String(track || ""),
    state: "nieuw",
    plan: "",
    output: "",
    error: "",
    at: new Date().toLocaleString("nl-BE"),
  };
  tasks.unshift(t);
  if (tasks.length > 60) tasks.length = 60;
  return t;
}

/** Voegt alle stappen van een voorgedefinieerd doorlopend ontwikkelspoor toe (zonder duplicaten). */
export function enqueueTrack(data, trackId) {
  const track = SELFWORK_TRACKS.find(t => t.id === trackId);
  if (!track) return { added: 0, track: null };
  const tasks = ensureTasks(data);
  const existing = new Set(tasks.filter(t => t.state !== "gestopt").map(t => t.text));
  let added = 0;
  // Voeg in volgorde toe zodat stap 1 als eerste wordt uitgevoerd (processTasks neemt oudste eerst via reverse()).
  for (const step of track.steps) {
    if (existing.has(step)) continue;
    addTask(data, step, { track: track.id });
    added++;
  }
  return { added, track };
}

/** Keurt alle taken met een klaarstaand plan in één keer goed voor doorlopende uitvoering. */
export function approveAllPlannedTasks(data) {
  const tasks = ensureTasks(data);
  let count = 0;
  for (const t of tasks) {
    if (t.state === "wacht" && t.plan) {
      t.state = "goedgekeurd";
      count++;
    }
  }
  return count;
}

const prLink = text => (String(text || "").match(/https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/) || [])[0] || "";

export function tasksPanel(data, rt, esc, { open = false } = {}) {
  const tasks = ensureTasks(data);
  const paused = data.selfWorkPaused === true;
  const active = tasks.filter(t => !["klaar", "fout", "gestopt"].includes(t.state)).length;
  const doneCount = tasks.filter(t => t.state === "klaar").length;
  const waitingCount = tasks.filter(t => t.state === "wacht" && t.plan).length;
  const trackButtons = SELFWORK_TRACKS.map(tr =>
    `<button data-task-track="${esc(tr.id)}" title="${esc(tr.description)}">${tr.icon} ${esc(tr.label)} (${tr.steps.length})</button>`
  ).join("");
  const rows = tasks.slice(0, 15).map(t => {
    const [label, cls] = TASK_STATES[t.state] || TASK_STATES.nieuw;
    const pr = prLink(t.output);
    return `<li class="tk ${cls}"><div class="tk-head"><i></i><b>${esc(t.text.split("\n")[0].slice(0, 120))}</b><span>${label}</span></div>
<small class="obs-muted">${esc(t.at)}${t.track ? ` · spoor: ${esc(t.track)}` : ""}${pr ? ` · <a href="${esc(pr)}" target="_blank" rel="noopener noreferrer">pull request ↗</a>` : ""}</small>
${t.state === "wacht" ? `<details open><summary>Plan</summary><pre class="sw-pre">${esc(t.plan)}</pre></details><div class="backup-actions"><button class="primary" data-task-ok="${t.id}">✓ Goedkeuren en uitvoeren</button><button class="reject" data-task-stop="${t.id}">Niet doen</button></div>` : ""}
${t.state === "klaar" && t.output ? `<details><summary>Resultaat</summary><pre class="sw-pre">${esc(t.output)}</pre></details>` : ""}
${t.state === "fout" ? `<small class="obs-err">${esc(t.error)}</small> <button data-task-retry="${t.id}">Opnieuw</button>` : ""}
${["nieuw", "goedgekeurd"].includes(t.state) ? `<button class="reject" data-task-stop="${t.id}">Stoppen</button>` : ""}</li>`;
  }).join("");
  return `<details class="panel tk-panel" ${open || active ? "open" : ""}><summary><b>🛠️ Doorlopende takenrij</b> <span class="pill ${active && !paused ? "st-busy" : ""}">${paused ? "gepauzeerd" : `${active} actief`} · ${doneCount} klaar · ${tasks.length} totaal</span></summary>
<p class="obs-muted">Laat The Council stap voor stap aan de repo werken (bijv. Voicechat-functies of roadmap-stappen). Elke stap krijgt eerst een plan; zodra je 1 of meerdere plannen goedkeurt, werkt The Council ze <b>doorlopend één voor één</b> af en opent per stap een pull request. De chat blijft altijd vrij.</p>
<div class="backup-actions">${trackButtons}${waitingCount > 1 ? `<button class="primary" id="tk-approve-all">✓ Alle ${waitingCount} geplande stappen goedkeuren</button>` : ""}<button id="tk-toggle-pause">${paused ? "▶ Hervat takenrij" : "⏸ Pauzeer takenrij"}</button></div>
${rows ? `<ul class="tk-list">${rows}</ul>` : `<p class="obs-muted">Nog geen taken. Kies hierboven een doorlopend ontwikkelspoor (bijv. 🎙️ Voicechat) of stuur een bericht met <b>🛠️ Als taak</b> in de chat.</p>`}</details>`;
}

/** Werkt de takenrij doorlopend af op de achtergrond (respecteert pauze). Veilig om vaak aan te roepen. */
export async function processTasks({ getData, rt, invoke, save, addLog, rerender }) {
  if (rt.running) return;
  if (getData()?.selfWorkPaused === true) return;
  const next = () => {
    const d = getData();
    if (d?.selfWorkPaused === true) return null;
    const list = ensureTasks(d).slice().reverse();
    // Werk eerst al goedgekeurde taken uit, en plan daarna de volgende nieuwe taak zodat uitvoering doorloopt.
    return list.find(t => t.state === "goedgekeurd") || list.find(t => t.state === "nieuw") || null;
  };
  let t = next();
  if (!t) return;
  rt.running = true;
  try {
    while (t) {
      const planning = t.state === "nieuw";
      t.state = planning ? "plannen" : "bezig"; save(); rerender();
      try {
        const st = await invoke("self_status");
        if (!st?.git || !st?.claude) throw new Error("Git of Claude Code ontbreekt. Installeer ze via Zelf verbeteren.");
        if (!planning && st.gh_authenticated === false) throw new Error("GitHub CLI is niet aangemeld. Open een terminal en voer `gh auth login` uit.");
        if (!planning && st.repo_write_access === false) throw new Error("Je GitHub-account heeft geen schrijfrechten op BigD2920/the-council.");
        await invoke("self_prepare");
        const taskTitle = t.text.split("\n")[0].slice(0, 120);
        if (planning) {
          t.plan = await invoke("self_work", { prompt: planPrompt(t.text), mode: "plan", taskTitle });
          t.state = "wacht"; addLog("Taak: plan klaar, wacht op goedkeuring");
        } else {
          t.output = await invoke("self_work", { prompt: runPrompt(t.text, t.plan), mode: "uitvoeren", taskTitle });
          t.state = "klaar"; addLog("Taak klaar" + (prLink(t.output) ? ": " + prLink(t.output) : ""));
        }
      } catch (e) { t.state = "fout"; t.error = String(e?.message ?? e).slice(0, 600); addLog("Taak mislukt"); }
      save(); rerender();
      t = next();
    }
  } finally { rt.running = false; }
}

export function bindTasks(ctx) {
  const { getData, save, addLog, rerender } = ctx;
  const find = id => ensureTasks(getData()).find(t => t.id === id);
  document.querySelectorAll("[data-task-track]").forEach(b => b.onclick = () => {
    const { added, track } = enqueueTrack(getData(), b.dataset.taskTrack);
    if (track) addLog?.(`Ontwikkelspoor toegevoegd: ${track.label} (${added} nieuwe stappen)`);
    getData().selfWorkPaused = false;
    save(); rerender(); processTasks(ctx);
  });
  const approveAll = document.querySelector("#tk-approve-all");
  if (approveAll) approveAll.onclick = () => {
    const n = approveAllPlannedTasks(getData());
    if (n) addLog?.(`${n} geplande zelfwerk-stappen goedgekeurd voor doorlopende uitvoering`);
    getData().selfWorkPaused = false;
    save(); rerender(); processTasks(ctx);
  };
  const pauseBtn = document.querySelector("#tk-toggle-pause");
  if (pauseBtn) pauseBtn.onclick = () => {
    const d = getData();
    d.selfWorkPaused = !d.selfWorkPaused;
    addLog?.(d.selfWorkPaused ? "Doorlopende takenrij gepauzeerd" : "Doorlopende takenrij hervat");
    save(); rerender();
    if (!d.selfWorkPaused) processTasks(ctx);
  };
  document.querySelectorAll("[data-task-ok]").forEach(b => b.onclick = () => { const t = find(b.dataset.taskOk); if (t) { t.state = "goedgekeurd"; getData().selfWorkPaused = false; save(); rerender(); processTasks(ctx); } });
  document.querySelectorAll("[data-task-stop]").forEach(b => b.onclick = () => { const t = find(b.dataset.taskStop); if (t) { t.state = "gestopt"; save(); rerender(); } });
  document.querySelectorAll("[data-task-retry]").forEach(b => b.onclick = () => { const t = find(b.dataset.taskRetry); if (t) { t.state = t.plan ? "goedgekeurd" : "nieuw"; t.error = ""; getData().selfWorkPaused = false; save(); rerender(); processTasks(ctx); } });
  processTasks(ctx);
}
