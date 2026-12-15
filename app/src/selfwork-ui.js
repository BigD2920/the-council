// "The Council werkt aan zichzelf": controle van de benodigde software, repo ophalen,
// plan door Claude Code, en na jouw goedkeuring een pull request (nooit zelf mergen).
const LINKS = {
  git: ["Git voor Windows", "https://git-scm.com/download/win"],
  gh: ["GitHub CLI", "https://cli.github.com/"],
  claude: ["Claude Code", "https://code.claude.com/docs/en/setup"],
};

export function createSelfRuntime() {
  return { status: null, busy: "", message: "", plan: "", output: "", task: "" };
}

export const planPrompt = task => `Je werkt in de repository van The Council (deze map). Lees eerst AGENTS.md en de documentatie.
Maak ALLEEN een plan, wijzig niets. Opdracht van de eigenaar:
${task}

Geef in het Nederlands: wat je gaat veranderen (bestanden), hoe je test, en risico's. Kort en concreet.`;

export const runPrompt = (task, plan) => `Je werkt in de repository van The Council (deze map). Volg AGENTS.md strikt.
Voer deze goedgekeurde opdracht uit:
${task}

Goedgekeurd plan:
${plan}

Werkwijze:
1. De app heeft al een geïsoleerde council/*-branch aangemaakt. Blijf op die branch; wissel nooit naar main of een andere branch.
2. Maak de wijzigingen, houd de UI in het Nederlands, zet nooit geheimen of persoonlijke gegevens in de repo.
3. Voer geen scripts, builds of tests lokaal uit. De PR triggert geïsoleerde GitHub Actions-tests; noteer welke checks moeten slagen.
4. Werk CHANGELOG.md bij en laat de gewijzigde bestanden staan. De app controleert en commit ze zelf.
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
  return `<section class="panel sw-card"><div class="paneltitle"><h3>🛠️ The Council werkt aan zichzelf</h3><span class="pill ${ready && st.cloned ? "conn-ok" : ""}">${!st ? "controleren…" : ready ? (st.cloned ? "klaar" : "repo nog ophalen") : "software ontbreekt"}</span></div>
<p>Beschrijf wat beter moet. Claude Code maakt eerst een plan; jij keurt het goed; daarna past Claude de code aan op een aparte branch. De app controleert en commit de wijzigingen. GitHub Actions voert de tests uit; de app opent de PR. Claude voert geen code of tests lokaal uit. Jij merget; daarna krijgen al je pc's de update vanzelf.</p>
<ul class="sw-tools">${st ? row("git") + row("gh") + row("claude") : ""}</ul>
${st && !st.gh ? `<small class="obs-muted">Na het installeren van GitHub CLI: open een terminal en typ <code>gh auth login</code>. Bij Claude Code: typ <code>claude</code> en meld je aan.</small>` : ""}
${st?.gh && !st.gh_authenticated ? `<small class="obs-muted">GitHub CLI is gevonden maar niet aangemeld. Voer <code>gh auth login</code> uit.</small>` : ""}
${st?.gh_authenticated && !st.repo_write_access ? `<small class="obs-muted">De aangemelde GitHub-account heeft geen schrijfrechten op BigD2920/the-council.</small>` : ""}
<div class="backup-actions"><button id="sw-recheck">Opnieuw controleren</button><button class="primary" id="sw-prepare" ${ready && !rt.busy ? "" : "disabled"}>${st?.cloned ? "Repo bijwerken" : "Repo ophalen"}</button></div>
${st?.folder ? `<small class="obs-muted">Map: ${esc(st.folder)}</small>` : ""}
<label>Wat moet The Council aan zichzelf verbeteren?<textarea id="sw-task" rows="4" placeholder="Bijvoorbeeld: toon links in de chat een lijst met vorige gesprekken">${esc(rt.task)}</textarea></label>
<div class="backup-actions"><button id="sw-plan" ${st?.cloned && !rt.busy ? "" : "disabled"}>${rt.busy === "plan" ? "⏳ Plan maken…" : "1. Plan maken"}</button><button class="primary" id="sw-run" ${rt.plan && !rt.busy ? "" : "disabled"}>${rt.busy === "run" ? "⏳ Bezig (kan 10-45 min duren)…" : "2. Goedkeuren: uitvoeren en pull request openen"}</button></div>
${rt.message ? `<div class="conn-result ${/mislukt|fout|niet/i.test(rt.message) ? "err" : "ok"}"><p>${esc(rt.message)}</p></div>` : ""}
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
    rt.output = ""; rt.plan = await invoke("self_work", { prompt: planPrompt(rt.task.trim()), mode: "plan" });
    addLog("Zelfwerk: plan gemaakt");
  });
  const go = $("#sw-run"); if (go) go.onclick = () => run("run", async () => {
    if (typeof globalThis.confirm === "function" && !globalThis.confirm("Claude Code past nu de code aan, pusht een nieuwe branch en opent een pull request. Er wordt niets gemerged. Doorgaan?")) return;
    rt.output = await invoke("self_work", { prompt: runPrompt(rt.task.trim(), rt.plan), mode: "uitvoeren" });
    rt.message = "Klaar. Bekijk de pull request op GitHub en merge als je tevreden bent."; addLog("Zelfwerk: uitgevoerd, pull request geopend");
  });
}

// ---- Taken op de achtergrond (eigenaar 2026-12-15: "dat de council aan iets kan werken maar dat ik toch
// nog vragen kan stellen, zoals threads"). Eén taak tegelijk in de repo; de chat blijft vrij.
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

export function addTask(data, text) {
  const tasks = ensureTasks(data);
  const t = { id: "t" + Date.now().toString(36), text: String(text).trim().slice(0, 8000), state: "nieuw", plan: "", output: "", error: "", at: new Date().toLocaleString("nl-BE") };
  tasks.unshift(t);
  if (tasks.length > 50) tasks.length = 50;
  return t;
}

const prLink = text => (String(text || "").match(/https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/) || [])[0] || "";

export function tasksPanel(data, rt, esc, { open = false } = {}) {
  const tasks = ensureTasks(data);
  const active = tasks.filter(t => !["klaar", "fout", "gestopt"].includes(t.state)).length;
  const rows = tasks.slice(0, 12).map(t => {
    const [label, cls] = TASK_STATES[t.state] || TASK_STATES.nieuw;
    const pr = prLink(t.output);
    return `<li class="tk ${cls}"><div class="tk-head"><i></i><b>${esc(t.text.split("\n")[0].slice(0, 120))}</b><span>${label}</span></div>
<small class="obs-muted">${esc(t.at)}${pr ? ` · <a href="${esc(pr)}" target="_blank" rel="noopener noreferrer">pull request ↗</a>` : ""}</small>
${t.state === "wacht" ? `<details open><summary>Plan</summary><pre class="sw-pre">${esc(t.plan)}</pre></details><div class="backup-actions"><button class="primary" data-task-ok="${t.id}">✓ Goedkeuren en uitvoeren</button><button class="reject" data-task-stop="${t.id}">Niet doen</button></div>` : ""}
${t.state === "klaar" && t.output ? `<details><summary>Resultaat</summary><pre class="sw-pre">${esc(t.output)}</pre></details>` : ""}
${t.state === "fout" ? `<small class="obs-err">${esc(t.error)}</small> <button data-task-retry="${t.id}">Opnieuw</button>` : ""}
${["nieuw", "goedgekeurd"].includes(t.state) ? `<button class="reject" data-task-stop="${t.id}">Stoppen</button>` : ""}</li>`;
  }).join("");
  return `<details class="panel tk-panel" ${open || active ? "open" : ""}><summary><b>🛠️ Taken</b> <span class="pill ${active ? "st-busy" : ""}">${active} bezig · ${tasks.length} totaal</span></summary>
<p class="obs-muted">Een taak laat Claude Code aan de repo van The Council werken (plan → jouw goedkeuring → pull request). Ondertussen kun je gewoon verder chatten. Start een taak met de knop <b>🛠️ Als taak</b> onder het chatvak.</p>
${rows ? `<ul class="tk-list">${rows}</ul>` : `<p class="obs-muted">Nog geen taken.</p>`}</details>`;
}

/** Werkt de takenrij af op de achtergrond. Veilig om vaak aan te roepen. */
export async function processTasks({ getData, rt, invoke, save, addLog, rerender }) {
  if (rt.running) return;
  const next = () => ensureTasks(getData()).slice().reverse().find(t => t.state === "nieuw" || t.state === "goedgekeurd");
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
        await invoke("self_prepare");
        if (planning) {
          t.plan = await invoke("self_work", { prompt: planPrompt(t.text), mode: "plan" });
          t.state = "wacht"; addLog("Taak: plan klaar, wacht op goedkeuring");
        } else {
          t.output = await invoke("self_work", { prompt: runPrompt(t.text, t.plan), mode: "uitvoeren" });
          t.state = "klaar"; addLog("Taak klaar" + (prLink(t.output) ? ": " + prLink(t.output) : ""));
        }
      } catch (e) { t.state = "fout"; t.error = String(e?.message ?? e).slice(0, 600); addLog("Taak mislukt"); }
      save(); rerender();
      t = next();
    }
  } finally { rt.running = false; }
}

export function bindTasks(ctx) {
  const { getData, save, rerender } = ctx;
  const find = id => ensureTasks(getData()).find(t => t.id === id);
  document.querySelectorAll("[data-task-ok]").forEach(b => b.onclick = () => { const t = find(b.dataset.taskOk); if (t) { t.state = "goedgekeurd"; save(); rerender(); processTasks(ctx); } });
  document.querySelectorAll("[data-task-stop]").forEach(b => b.onclick = () => { const t = find(b.dataset.taskStop); if (t) { t.state = "gestopt"; save(); rerender(); } });
  document.querySelectorAll("[data-task-retry]").forEach(b => b.onclick = () => { const t = find(b.dataset.taskRetry); if (t) { t.state = t.plan ? "goedgekeurd" : "nieuw"; t.error = ""; save(); rerender(); processTasks(ctx); } });
  processTasks(ctx);
}
