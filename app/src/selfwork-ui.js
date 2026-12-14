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
1. git fetch, maak een nieuwe branch council/<korte-naam> vanaf de nieuwste standaardbranch.
2. Maak de wijzigingen, houd de UI in het Nederlands, zet nooit geheimen of persoonlijke gegevens in de repo.
3. Draai de tests (npm ci en npm test in de map app) en los fouten op.
4. Werk CHANGELOG.md bij, commit, push de branch en open met gh pr create een pull request met een duidelijke Nederlandse beschrijving.
5. Merge NOOIT zelf. Sluit af met de link naar de pull request en wat je getest hebt.`;

export function selfWorkCard(rt, esc) {
  const st = rt.status;
  const row = id => {
    const ok = st?.[id];
    const [label, url] = LINKS[id];
    return `<li class="${ok ? "sw-ok" : "sw-miss"}"><i></i>${esc(label)} ${ok ? "gevonden" : `ontbreekt · <a href="${url}" target="_blank" rel="noopener noreferrer">installeren ↗</a>`}</li>`;
  };
  const ready = st && st.git && st.claude;
  return `<section class="panel sw-card"><div class="paneltitle"><h3>🛠️ The Council werkt aan zichzelf</h3><span class="pill ${ready && st.cloned ? "conn-ok" : ""}">${!st ? "controleren…" : ready ? (st.cloned ? "klaar" : "repo nog ophalen") : "software ontbreekt"}</span></div>
<p>Beschrijf wat beter moet. Claude Code maakt eerst een plan; jij keurt het goed; daarna past Claude de code aan, test, en opent een pull request op GitHub. Jij merget; daarna krijgen al je pc's de update vanzelf.</p>
<ul class="sw-tools">${st ? row("git") + row("gh") + row("claude") : ""}</ul>
${st && !st.gh ? `<small class="obs-muted">Na het installeren van GitHub CLI: open een terminal en typ <code>gh auth login</code>. Bij Claude Code: typ <code>claude</code> en meld je aan.</small>` : ""}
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
