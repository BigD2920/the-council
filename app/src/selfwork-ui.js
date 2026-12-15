import { confirm as tauriConfirm } from "@tauri-apps/plugin-dialog";

// "The Council werkt aan zichzelf": controle van de benodigde software (Git, GitHub CLI,
// Claude Code en/of Gemini CLI), repo ophalen, doorlopende stappenplannen (bv. Voicechat of
// repo-roadmap), eerlijke 7-stappen voortgangsbalk, optionele geluiden en guard-conforme PR's
// met automatische multi-AI overdracht & WIP-checkpoints (nooit zelf mergen).
const LINKS = {
  git: ["Git voor Windows", "https://git-scm.com/download/win"],
  gh: ["GitHub CLI", "https://cli.github.com/"],
  claude: ["Claude Code", "https://code.claude.com/docs/en/setup"],
  gemini: ["Gemini CLI (optionele reserve-AI)", "https://github.com/google-gemini/gemini-cli"],
};

export const AGENT_OPTIONS = [
  ["auto", "Automatisch (Claude → Gemini fallback)"],
  ["gemini-first", "Automatisch (Gemini → Claude fallback)"],
  ["claude", "Alleen Claude Code"],
  ["gemini", "Alleen Gemini CLI"],
];

export const TASK_MILESTONES = [
  "Wachtrij",
  "Repo klaar",
  "Plannen",
  "Goedkeuring",
  "Uitvoeren",
  "Controle",
  "PR klaar",
];

export const SELFWORK_TRACKS = [
  {
    id: "mobile-sync",
    icon: "📱",
    label: "GSM & Multi-Device Sync verbeteren",
    description: "Vier stappen om The Council echt bruikbaar te maken op Android en dezelfde voorstellen, gesprekken en voortgang veilig te synchroniseren.",
    steps: [
      "Mobiel stap 1/4: audit de Android-app op ontbrekende desktop-aannames, onboarding, navigatie en bruikbaarheid op kleine schermen; voeg gerichte mobiele regressietests toe.",
      "Mobiel stap 2/4: vervang handmatige GitHub PAT-invoer door veilige account-aanmelding en automatische apparaatregistratie; gebruik native secret storage en activeer geen backend of betaalde dienst zonder eigenaar-goedkeuring.",
      "Mobiel stap 3/4: synchroniseer projecten, gesprekken, geheugen, zelfverbeteringsvoorstellen, goedkeuringen en taakstatus tussen PC, laptop en GSM; houd API-sleutels, lokale modellen en hardwaregegevens apparaatgebonden.",
      "Mobiel stap 4/4: maak offline wachtrij, conflictmeldingen, apparaatstatus en opnieuw proberen betrouwbaar; test Android naast Windows met gelijktijdige wijzigingen en herstel na app-herstart."
    ],
  },
  {
    id: "agent-recruitment",
    icon: "🌍",
    label: "AI-agenten ontdekken en rekruteren",
    description: "Vier gecontroleerde stappen om nieuwe agents te vinden, te testen en als gast te laten samenwerken vóór een eventuele vaste zetel.",
    steps: [
      "Rekrutering stap 1/4: ontdek actuele AI-agenten, coding-CLI's en MCP-tools via controleerbare openbare bronnen; noteer per kandidaat bron-URL, datum, versie, licentie, land van ontwikkelaar, hostinglocatie, privacy, quota en kostenstatus. Verzin geen kandidaten of gratis claims; markeer onbekend en sla kandidaten zonder bewijs over.",
      "Rekrutering stap 2/4: definieer capability-contracten en een read-only gastmodus; kandidaat-agenten krijgen eerst alleen synthetische testdata en één afgebakende taak, zonder vaste Council-zetel, repo-write, shell, privégesprekken of extra rechten.",
      "Rekrutering stap 3/4: bouw reproduceerbare benchmarks voor code, tests, Nederlands, samenwerking, latency en betrouwbaarheid; label gemeten, geschat en onbekend.",
      "Rekrutering stap 4/4: laat bestaande leden kandidaten onafhankelijk beoordelen en maak een voorstel voor de eigenaar; behoud exact 20 vaste zetels en de 5/5/5/5-verdeling."
    ],
  },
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
    id: "screen-sharing",
    icon: "🖥️",
    label: "Live Sharing & Screen Sharing afronden",
    description: "Vijf gecontroleerde stappen om bestaande schermdeelcode te auditen en af te werken voor desktop en mobiel.",
    steps: [
      "Screen Sharing stap 1/5: audit de huidige Scherm delen-implementatie, markeer werkende onderdelen, blockers en platformbeperkingen; voeg een testbare checklist toe.",
      "Screen Sharing stap 2/5: maak een veilige sessielevenscyclus met expliciete start/stop, toestemming, zichtbare deelstatus en directe intrekking.",
      "Screen Sharing stap 3/5: werk de live kijkervaring en foutafhandeling uit voor verbindingsverlies, opnieuw verbinden, app op achtergrond en permissieweigering.",
      "Screen Sharing stap 4/5: maak mobiele ondersteuning platformbewust met duidelijke Android/iOS-permissies en een bruikbare fallback waar OS-beperkingen gelden.",
      "Screen Sharing stap 5/5: voeg end-to-end tests toe voor toestemming, starten, bekijken, stoppen, intrekken en reconnect; laat een tweede AI de beveiliging reviewen."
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
  {
    id: "app-studio",
    icon: "🎨",
    label: "App Studio & UX doorlopend verbeteren",
    description: "4 stappen om de Multi-AI App Studio, mobiele interface en herbruikbare templates doorlopend uit te breiden.",
    steps: [
      "App Studio stap 1/4: voeg 4 vooraf ingevulde app-sjablonen (Studietracker, Budgetplanner, Habit-tracker, Notitie-app) toe aan app/src/apps.js met unit tests.",
      "App Studio stap 2/4: voeg een 1-klik 'Kopieer volledige HTML-code' knop en mobiele/desktop preview-breedteschakelaar toe aan de live preview in app/src/apps.js.",
      "App Studio stap 3/4: voeg een beknopte fout- en kwaliteitsscore per gebouwde app-versie toe op basis van de QA-beoordeling van het 3-AI team.",
      "App Studio stap 4/4: breid de exportfunctie in app/src/apps.js uit met een downloadbaar manifest + README voor zelfstandig hosten (gratis, €0).",
    ],
  },
];

export function createSelfRuntime() {
  return { status: null, busy: "", message: "", plan: "", output: "", task: "", preferredAgent: "auto", preferredCloud: "", cloudOptions: [], cloudLoaded: false, cloudError: "" };
}

export function hasAnyAgent(st) {
  return Boolean(st?.claude || st?.gemini || (Array.isArray(st?.available_agents) && st.available_agents.length > 0));
}

export function extractAgentLabel(text) {
  const m = String(text || "").match(/(?:Uitgevoerd|Gepland) door:\s*([^\n]+)/i);
  return m ? m[1].trim().slice(0, 120) : "";
}

export const SELF_IMPROVEMENT_TASK = "Voer een kritische zelfanalyse uit van The Council. Onderzoek de huidige implementatie en roadmap, identificeer de belangrijkste concrete tekortkoming die de betrouwbaarheid, samenwerking tussen AI-agenten, zelfstandige verbetering of updatebaarheid belemmert. Kies precies één kleine, haalbare verbetering met hoge impact die nog niet door een open PR-claim wordt gedekt. Geef geen algemene wensenlijst en verzin geen bestaande functionaliteit. Onderbouw de keuze met concrete bevindingen uit de meegeleverde repositorybestanden. Stel een implementatieplan op met exacte bestaande bestandspaden, regressietests, risico's en afhankelijkheden. Wijzig niets; wacht op eigenaar-goedkeuring.";

export function enqueueSelfImprovementProposal(data) {
  return addTask(data, SELF_IMPROVEMENT_TASK, { track: "self-improvement-proposal" });
}

export const planPrompt = task => `Je werkt in de repository van The Council (deze map). Lees eerst AGENTS.md en de documentatie.
Maak ALLEEN een plan, wijzig niets. Opdracht van de eigenaar:
${task}

Geef in het Nederlands: wat je gaat veranderen (bestanden), hoe je test, en risico's. Zet elk bestaand repo-bestandspad exact tussen backticks (bijv. app/src/voice.js), zodat een andere gratis AI de goedgekeurde bestanden veilig kan ophalen. Kort en concreet. Houd de wijziging klein en vermijd bestanden die door open PR's zijn geclaimd.`;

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
  const hasLocalAi = hasAnyAgent(st);
  const cloudReady = Array.isArray(rt.cloudOptions) && rt.cloudOptions.length > 0;
  const anyAi = hasLocalAi || cloudReady;
  const row = id => {
    const ok = st?.[id];
    const [label, url] = LINKS[id];
    const optionalMissing = !ok && (id === "gemini" || id === "claude") && hasLocalAi;
    const statusText = ok
      ? "gevonden"
      : optionalMissing
        ? `optioneel (voor automatische failover) · <a href="${url}" target="_blank" rel="noopener noreferrer">installeren ↗</a>`
        : `ontbreekt · <a href="${url}" target="_blank" rel="noopener noreferrer">installeren ↗</a>`;
    return `<li class="${ok ? "sw-ok" : "sw-miss"}"><i></i>${esc(label)} ${statusText}</li>`;
  };
  const ready = st && st.git && st.gh && st.gh_authenticated && st.repo_write_access && anyAi;
  const blockers = (Array.isArray(st?.blockers) ? st.blockers : []).filter(b => !(cloudReady && String(b).startsWith("Geen lokale AI-CLI gevonden")));
  const openClaims = Array.isArray(st?.open_claims) ? st.open_claims : [];
  const pref = rt.preferredAgent || "auto";
  const agentOpts = AGENT_OPTIONS.map(([val, lbl]) => `<option value="${val}" ${pref === val ? "selected" : ""}>${esc(lbl)}</option>`).join("");
  const failoverHint = st?.claude && st?.gemini
    ? "✓ Beide AI-CLI's gevonden: bij usage-limiet of timeout neemt de reserve-AI automatisch op dezelfde branch over!"
    : hasLocalAi
      ? "Tip: installeer ook de tweede AI-CLI (Claude Code of Gemini CLI) zodat bij usage-limiet de andere AI direct overneemt zonder werkverlies."
      : cloudReady
        ? "Een gekozen AI-model (Ollama lokaal of gratis cloud) kan het plan maken én een beperkte patch voorstellen. De app past alleen gecontroleerde wijzigingen op goedgekeurde bestanden toe; tests lopen daarna via GitHub Actions."
        : "";
  return `<section class="panel sw-card"><div class="paneltitle"><h3>🛠️ The Council werkt aan zichzelf</h3><span class="pill ${ready && st.cloned ? "conn-ok" : ""}">${!st ? "controleren…" : ready ? (st.cloned ? (hasLocalAi ? "klaar voor zelfwerk" : "klaar voor gratis zelfwerk") : "repo nog ophalen") : "installatie/login vereist"}</span></div>
<p>Laat The Council stap voor stap aan zijn eigen code werken (bijv. Voicechat of open roadmap-stappen). Een gekozen gratis cloudmodel of lokale coding-CLI maakt eerst een plan; na jouw goedkeuring werkt de gekozen agent op een eigen <code>council/*</code>-branch. De app controleert wijzigingen en opent automatisch een <b>Samenwerkingsbewaker-conforme PR</b> met de juiste <code>claim:</code>-regels. Valt de eerste AI uit door usage-limiet, dan wordt het werk bewaard én automatisch overgedragen. Jij merget; daarna ontvangen al je apparaten de update.</p>
<ul class="sw-tools">${st ? row("git") + row("gh") + row("claude") + row("gemini") : ""}</ul>
${failoverHint ? `<small class="obs-muted">${esc(failoverHint)}</small>` : ""}
${st?.gh_authenticated && st?.gh_user ? `<small class="obs-muted">✓ Aangemeld op GitHub als <b>${esc(st.gh_user)}</b>${st.repo_write_access ? " (schrijfrechten ok)" : " (geen schrijfrechten op BigD2920/the-council)"}.</small>` : ""}
${blockers.length ? `<div class="conn-result err"><small>Wat nog nodig is op deze pc om zelfwerk te starten:</small><ul>${blockers.map(b => `<li><code>${esc(b)}</code></li>`).join("")}</ul></div>` : ""}
${openClaims.length ? `<small class="obs-muted">Actieve open PR-claims (worden automatisch ontweken): ${esc(openClaims.join(" · "))}</small>` : ""}
<label>AI-model voor repo-analyse én code-uitvoering (Ollama blijft lokaal; cloudmodellen ontvangen geselecteerde repo-context)
<select id="sw-cloud-model"><option value="">Gebruik lokale Claude/Gemini CLI voor het plan</option>${(rt.cloudOptions || []).map(o => `<option value="${esc(o.value)}" ${rt.preferredCloud === o.value ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select></label>
${rt.cloudError ? `<small class="obs-muted">AI-modellen niet geladen: ${esc(rt.cloudError)}</small>` : ""}
<label>Voorkeur lokale AI-agent voor code-uitvoering<select id="sw-agent">${agentOpts}</select></label>
<div class="backup-actions"><button id="sw-recheck">🔄 Opnieuw controleren</button><button class="primary" id="sw-prepare" ${ready && !rt.busy ? "" : "disabled"}>${st?.cloned ? "Repo bijwerken" : "Repo ophalen"}</button></div>
${st?.folder ? `<small class="obs-muted">Lokale werkmap: ${esc(st.folder)}</small>` : ""}
<label>Losse verbeteropdracht (of gebruik de doorlopende stappenplannen hierboven)<textarea id="sw-task" rows="4" placeholder="Bijvoorbeeld: verbeter ruisonderdrukking en stiltedetectie in Voicechat">${esc(rt.task)}</textarea></label>
<div class="backup-actions"><button id="sw-plan" ${st?.cloned && (hasLocalAi || rt.preferredCloud) && !rt.busy ? "" : "disabled"}>${rt.busy === "plan" ? "⏳ Plan maken…" : "1. Plan maken"}</button><button class="primary" id="sw-run" ${rt.plan && (hasLocalAi || rt.preferredCloud) && !rt.busy ? "" : "disabled"}>${rt.busy === "run" ? "⏳ Bezig (kan 10-45 min duren)…" : "2. Goedkeuren: uitvoeren en pull request openen"}</button></div>
${rt.message ? `<div class="conn-result ${/mislukt|fout|niet|conflict/i.test(rt.message) ? "err" : "ok"}"><p>${esc(rt.message)}</p></div>` : ""}
${rt.plan ? `<details open><summary>Plan van AI-agent</summary><pre class="sw-pre">${esc(rt.plan)}</pre></details>` : ""}
${rt.output ? `<details open><summary>Resultaat</summary><pre class="sw-pre">${esc(rt.output)}</pre></details>` : ""}
</section>`;
}

/**
 * Use Tauri's native dialog API: WebView2's window.confirm is not a dependable
 * security boundary. Any missing permission/plugin/runtime error must fail closed.
 */
export async function requireOwnerConfirmation(message, confirmFn = tauriConfirm) {
  if (typeof confirmFn !== "function") {
    throw new Error("Veiligheidsbevestiging is niet beschikbaar. Er is niets verstuurd of uitgevoerd.");
  }
  try {
    return (await confirmFn(message, { title: "The Council", kind: "warning" })) === true;
  } catch {
    throw new Error("Het bevestigingsvenster kon niet worden getoond. Er is niets verstuurd of uitgevoerd.");
  }
}

export function bindSelfWork({ rt, invoke, addLog, rerender }) {
  const $ = s => document.querySelector(s);
  const load = async () => { try { rt.status = await invoke("self_status"); } catch (e) { rt.message = String(e?.message ?? e); } rerender(); };
  if (!rt.status && !rt.loading) { rt.loading = true; load().finally(() => { rt.loading = false; }); }
  const task = $("#sw-task"); if (task) task.oninput = () => { rt.task = task.value; };
  const agentSel = $("#sw-agent"); if (agentSel) agentSel.onchange = () => { rt.preferredAgent = agentSel.value || "auto"; };
  const cloudSel = $("#sw-cloud-model"); if (cloudSel) cloudSel.onchange = () => { rt.preferredCloud = cloudSel.value || ""; rerender(); };
  if (!rt.cloudLoaded) {
    rt.cloudLoaded = true;
    (async () => {
      try {
        const localModels = await invoke("ollama_list_models").catch(() => []);
        rt.cloudOptions = (Array.isArray(localModels) ? localModels : [])
          .filter(m => m?.name && !/cloud/i.test(m.name))
          .map(m => ({ value: "ollama|" + m.name, label: "Ollama lokaal · " + m.name }));
        const providers = await invoke("provider_list");
        const eligible = (Array.isArray(providers) ? providers : []).filter(p => p?.has_key && ["groq", "gemini", "openrouter", "cerebras", "mistral"].includes(p.id));
        const lists = await Promise.all(eligible.map(async p => {
          try {
            const models = await invoke("cloud_list_models", { provider: p.id });
            return (Array.isArray(models) ? models : []).map(model => ({ value: p.id + "|" + model, label: p.label + " · " + model }));
          } catch { return []; }
        }));
        rt.cloudOptions = [...rt.cloudOptions, ...lists.flat()];
        if (rt.preferredCloud && !rt.cloudOptions.some(o => o.value === rt.preferredCloud)) rt.preferredCloud = "";
      } catch (e) { rt.cloudError = String(e?.message ?? e); }
      rerender();
    })();
  }
  const run = async (busy, fn) => {
    if (rt.busy) return;
    rt.busy = busy; rt.message = ""; rerender();
    try { await fn(); } catch (e) { rt.message = String(e?.message ?? e); }
    rt.busy = ""; rerender();
  };
  const re = $("#sw-recheck"); if (re) re.onclick = () => { rt.status = null; rt.cloudLoaded = false; rt.cloudOptions = []; rt.cloudError = ""; load(); };
  const prep = $("#sw-prepare"); if (prep) prep.onclick = () => run("prep", async () => {
    await invoke("self_prepare"); rt.status = await invoke("self_status");
    rt.message = "Repo staat klaar."; addLog("Zelfwerk: repo opgehaald/bijgewerkt");
  });
  const plan = $("#sw-plan"); if (plan) plan.onclick = () => run("plan", async () => {
    if (!rt.task.trim()) throw new Error("Beschrijf eerst wat er moet veranderen.");
    if (rt.preferredCloud && !rt.preferredCloud.startsWith("ollama|") && !(await requireOwnerConfirmation("Het gekozen cloudmodel ontvangt de opdracht en geselecteerde repo-context. Controleer zelf dat het account van deze provider op een gratis (€0) plan staat; The Council kan facturering niet controleren. Er is geen betaalde fallback. Doorgaan?"))) return;
    rt.output = "";
    rt.plan = await invoke("self_work", {
      prompt: planPrompt(rt.task.trim()),
      mode: "plan",
      taskTitle: rt.task.trim().slice(0, 120),
      preferredAgent: rt.preferredAgent || "auto",
      cloudProvider: rt.preferredCloud ? rt.preferredCloud.split("|")[0] : null,
      cloudModel: rt.preferredCloud ? rt.preferredCloud.split("|").slice(1).join("|") : null,
    });
    addLog("Zelfwerk: plan gemaakt");
  });
  const go = $("#sw-run"); if (go) go.onclick = () => run("run", async () => {
    if (!hasAnyAgent(rt.status) && !rt.preferredCloud) throw new Error("Kies een lokale coding-CLI of een reeds verbonden gratis cloudmodel.");
    const cloudSelected = Boolean(rt.preferredCloud);
    const localModelSelected = rt.preferredCloud.startsWith("ollama|");
    const approvalText = localModelSelected
      ? "Het gekozen Ollama-model draait lokaal op deze pc. Alleen de goedgekeurde bestanden worden lokaal gelezen en aangepast; er wordt geen repo-code naar een externe provider gestuurd. De app controleert de patch en opent een PR. Er wordt niets gemerged. Doorgaan?"
      : cloudSelected
        ? "Het gekozen cloudmodel ontvangt de opdracht, het goedgekeurde plan en maximaal 4 geselecteerde repo-bestanden. Controleer zelf dat het account van deze provider op een gratis (€0) plan staat; The Council kan facturering niet controleren. De app controleert de patch, past alleen toegestane bestanden toe en opent een PR. Er wordt niets gemerged. Doorgaan?"
        : "De lokale AI-agent past nu de code aan op een nieuwe branch en opent een pull request. Er wordt niets gemerged. Doorgaan?";
    if (!(await requireOwnerConfirmation(approvalText))) return;
    rt.output = await invoke("self_work", {
      prompt: runPrompt(rt.task.trim(), rt.plan),
      mode: "uitvoeren",
      taskTitle: rt.task.trim().slice(0, 120),
      preferredAgent: rt.preferredAgent || "auto",
      cloudProvider: rt.preferredCloud ? rt.preferredCloud.split("|")[0] : null,
      cloudModel: rt.preferredCloud ? rt.preferredCloud.split("|").slice(1).join("|") : null,
    });
    rt.message = "Klaar. Bekijk de pull request op GitHub en merge als je tevreden bent."; addLog("Zelfwerk: uitgevoerd, pull request geopend");
  });
}

// ---- Eerlijke voortgangsbalk & optionele Web Audio geluidssignalen (Issue #19) ----

/**
 * Berekent een eerlijke voortgangsstand op basis van 7 echte mijlpalen.
 * Verzint nooit kunstmatige percentages: toont stap X/7 + lopende status.
 */
export function taskProgress(task) {
  const total = TASK_MILESTONES.length;
  const state = task?.state || "nieuw";
  const hasPlan = Boolean(task?.plan);
  switch (state) {
    case "nieuw":
      return { step: 1, total, phaseLabel: "Wachtrij", indeterminate: false, tone: "wait", ariaText: `Stap 1 van ${total}: in de wachtrij` };
    case "plannen":
      return { step: 3, total, phaseLabel: "AI maakt plan…", indeterminate: true, tone: "busy", ariaText: `Stap 3 van ${total}: AI maakt plan` };
    case "wacht":
      return { step: 4, total, phaseLabel: "Wacht op jouw goedkeuring", indeterminate: false, tone: "ask", ariaText: `Stap 4 van ${total}: wacht op goedkeuring` };
    case "goedgekeurd":
      return { step: 4, total, phaseLabel: "Goedgekeurd · wacht op start", indeterminate: false, tone: "wait", ariaText: `Stap 4 van ${total}: goedgekeurd, wacht op uitvoering` };
    case "bezig":
      return { step: 5, total, phaseLabel: "AI werkt aan code & tests…", indeterminate: true, tone: "busy", ariaText: `Stap 5 van ${total}: AI voert opdracht uit` };
    case "overdracht":
      return { step: 5, total, phaseLabel: "Checkpoint bewaard voor overdracht", indeterminate: false, tone: "ask", ariaText: `Stap 5 van ${total}: gepauzeerd, checkpoint bewaard` };
    case "klaar":
      return { step: 7, total, phaseLabel: "Klaar · Pull Request open", indeterminate: false, tone: "done", ariaText: `Stap 7 van ${total}: klaar en pull request geopend` };
    case "fout": {
      const step = hasPlan ? 5 : 3;
      return { step, total, phaseLabel: "Onderbroken door fout", indeterminate: false, tone: "err", ariaText: `Stap ${step} van ${total}: mislukt` };
    }
    case "gestopt": {
      const step = hasPlan ? 4 : 1;
      return { step, total, phaseLabel: "Gestopt", indeterminate: false, tone: "wait", ariaText: `Stap ${step} van ${total}: gestopt` };
    }
    default:
      return { step: 1, total, phaseLabel: "In de rij", indeterminate: false, tone: "wait", ariaText: `Stap 1 van ${total}: in de wachtrij` };
  }
}

export function formatElapsed(startedAt, finishedAt = 0, now = Date.now()) {
  if (!startedAt || startedAt <= 0) return "";
  const end = finishedAt && finishedAt >= startedAt ? finishedAt : now;
  const secs = Math.max(0, Math.floor((end - startedAt) / 1000));
  if (secs < 60) return `${secs}s`;
  const mins = Math.floor(secs / 60);
  const remS = secs % 60;
  if (mins < 60) return `${mins}m ${String(remS).padStart(2, "0")}s`;
  const hrs = Math.floor(mins / 60);
  const remM = mins % 60;
  return `${hrs}u ${String(remM).padStart(2, "0")}m`;
}

/** Zorgt voor veilige, standaard gedempte (opt-in) geluidsinstellingen. */
export function ensureSoundPrefs(data) {
  if (!data || typeof data !== "object") {
    return { enabled: false, volume: 0.35, onApproval: true, onDone: true, onHandoff: true, onFailed: true };
  }
  if (!data.selfWorkSounds || typeof data.selfWorkSounds !== "object") {
    data.selfWorkSounds = { enabled: false, volume: 0.35, onApproval: true, onDone: true, onHandoff: true, onFailed: true };
  }
  const s = data.selfWorkSounds;
  s.enabled = Boolean(s.enabled);
  const vol = Number(s.volume);
  s.volume = Number.isFinite(vol) ? Math.min(1, Math.max(0.05, vol)) : 0.35;
  if (typeof s.onApproval !== "boolean") s.onApproval = true;
  if (typeof s.onDone !== "boolean") s.onDone = true;
  if (typeof s.onHandoff !== "boolean") s.onHandoff = true;
  if (typeof s.onFailed !== "boolean") s.onFailed = true;
  return s;
}

const SOUND_PATTERNS = {
  approval: [523.25, 659.25],
  done: [523.25, 659.25, 783.99],
  handoff: [440, 392],
  failed: [329.63, 261.63],
};

/** Speelt een kort, subtiel Web Audio geluidssignaal (€0, geen externe bestanden). */
export function playTaskTone(eventType, volume = 0.35) {
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (typeof Ctx !== "function") return false;
  const freqs = SOUND_PATTERNS[eventType] || SOUND_PATTERNS.approval;
  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const gainPeak = Math.min(0.4, Math.max(0.02, Number(volume) * 0.25));
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.0001, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + i * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.17);
    });
    if (typeof ctx.close === "function") {
      setTimeout(() => { try { ctx.close(); } catch { /* noop */ } }, freqs.length * 140 + 250);
    }
    return true;
  } catch {
    return false;
  }
}

const notifiedTransitions = new WeakMap();

/**
 * Stuurt maximaal één geluidssignaal per echte statusovergang (nooit dubbel bij rerenders).
 * Retourneert het event-type als er een signaal is afgegaan, anders null.
 */
export function notifyTaskTransition(data, task, nextState, playFn = playTaskTone) {
  const prefs = ensureSoundPrefs(data);
  if (!prefs.enabled || !task?.id) return null;
  const map = { wacht: ["approval", prefs.onApproval], klaar: ["done", prefs.onDone], overdracht: ["handoff", prefs.onHandoff], fout: ["failed", prefs.onFailed] };
  const entry = map[nextState];
  if (!entry) return null;
  const [eventType, allowed] = entry;
  if (!allowed) return null;
  let seen = notifiedTransitions.get(data);
  if (!seen) { seen = new Set(); notifiedTransitions.set(data, seen); }
  const key = `${task.id}:${nextState}:${task.transitionSeq || 0}`;
  if (seen.has(key)) return null;
  seen.add(key);
  playFn(eventType, prefs.volume);
  return eventType;
}

function renderProgressBar(task, esc) {
  const p = taskProgress(task);
  const colors = {
    wait: "#64748b",
    busy: "#38bdf8",
    ask: "#f59e0b",
    done: "#22c55e",
    err: "#ef4444",
  };
  const activeColor = colors[p.tone] || colors.wait;
  const segs = TASK_MILESTONES.map((name, idx) => {
    const num = idx + 1;
    const filled = num <= p.step;
    const current = num === p.step && p.indeterminate;
    const bg = filled ? activeColor : "rgba(148,163,184,0.22)";
    const opacity = current ? "0.75" : "1";
    const border = current ? `1px solid ${activeColor}` : "1px solid transparent";
    return `<span title="${esc(num + "/" + p.total + " " + name)}" style="flex:1;height:6px;border-radius:999px;background:${bg};opacity:${opacity};border:${border};transition:background 0.25s ease"></span>`;
  }).join("");
  const elapsed = formatElapsed(task.startedAt, task.finishedAt);
  return `<div class="tk-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${p.total}" aria-valuenow="${p.step}" aria-label="${esc(p.ariaText)}" style="margin:6px 0 4px">
<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:0.78rem;margin-bottom:4px">
  <span><b>Stap ${p.step}/${p.total}</b> · ${esc(p.phaseLabel)}${p.indeterminate ? " ⏳" : ""}</span>
  <span class="obs-muted">${elapsed ? `⏱ ${esc(elapsed)}` : ""}${task.agent ? `${elapsed ? " · " : ""}🤖 ${esc(task.agent)}` : ""}${task.updatedAt ? ` · bijgewerkt ${esc(task.updatedAt)}` : ""}</span>
</div>
<div style="display:flex;gap:3px;align-items:center">${segs}</div>
</div>`;
}

// ---- Taken op de achtergrond & doorlopende zelfontwikkeling (eigenaar 2026-12-15).
// Eén taak tegelijk in de repo; de chat blijft vrij; goedgekeurde stappen worden doorlopend afgewerkt.
const TASK_STATES = {
  nieuw: ["In de rij", "tk-wait"], plannen: ["Maakt plan…", "tk-busy"], wacht: ["Wacht op jouw goedkeuring", "tk-ask"],
  goedgekeurd: ["Goedgekeurd, in de rij", "tk-wait"], bezig: ["Werkt eraan…", "tk-busy"], klaar: ["Klaar · pull request", "tk-done"],
  overdracht: ["Gepauzeerd (limiet) · checkpoint bewaard", "tk-ask"],
  fout: ["Mislukt", "tk-err"], gestopt: ["Gestopt", "tk-wait"],
};

const USAGE_LIMIT_RE = /usage|rate[_ ]?limit|quota|\b429\b|limit reached|credit|overloaded|capacity|duurde langer dan|timed? ?out|try again later|exhausted|too many requests/i;

export function isUsageLimitError(msg) {
  return USAGE_LIMIT_RE.test(String(msg || ""));
}

/** Leest het automatische `[COUNCIL_CHECKPOINT]`-blok uit een onderbroken zelfwerk-fout. */
export function parseCheckpointError(rawError) {
  const text = String(rawError || "");
  const m = text.match(/\[COUNCIL_CHECKPOINT\]([\s\S]*?)\[\/COUNCIL_CHECKPOINT\]/);
  const cleanMessage = text.replace(/\[COUNCIL_CHECKPOINT\][\s\S]*?\[\/COUNCIL_CHECKPOINT\]/g, "").trim();
  if (!m) {
    return { hasCheckpoint: false, branch: "", commit: "", draftPr: "", files: [], reason: cleanMessage, cleanMessage };
  }
  const fields = {};
  for (const line of m[1].split(/\r?\n/)) {
    const idx = line.indexOf("=");
    if (idx > 0) fields[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  const files = fields.FILES ? fields.FILES.split(",").map(s => s.trim()).filter(Boolean) : [];
  return {
    hasCheckpoint: !!(fields.BRANCH && (fields.COMMIT || fields.DRAFT_PR)),
    branch: fields.BRANCH || "",
    commit: fields.COMMIT || "",
    draftPr: fields.DRAFT_PR || "",
    files,
    reason: fields.REASON || cleanMessage,
    cleanMessage: cleanMessage || fields.REASON || "Taak onderbroken; checkpoint bewaard.",
  };
}

/** Genereert een complete overdrachtsprompt zodat een andere AI (Antigravity, ChatGPT, Copilot, Gemini of Claude later) naadloos verderwerkt. */
export function buildHandoffPrompt(task) {
  const lines = [
    "Ga verder met deze onderbroken The Council-taak (de vorige AI viel uit door usage/limiet; het werk is veilig opgeslagen).",
    "Lees eerst AGENTS.md en behoud alle bestaande commits op de branch.",
    "",
    `Taak: ${String(task?.text || "").trim()}`,
  ];
  if (task?.checkpointBranch) {
    lines.push(`Checkpoint-branch: ${task.checkpointBranch}`);
    lines.push(`Git-commando om direct verder te werken: git fetch origin ${task.checkpointBranch} && git checkout ${task.checkpointBranch}`);
  }
  if (task?.checkpointCommit) lines.push(`Laatste checkpoint-commit: ${task.checkpointCommit}`);
  if (task?.draftPr) lines.push(`Draft / WIP Pull Request: ${task.draftPr}`);
  if (Array.isArray(task?.changedFiles) && task.changedFiles.length) {
    lines.push(`Al gewijzigde bestanden: ${task.changedFiles.join(", ")}`);
  }
  if (task?.error) lines.push(`Reden van onderbreking: ${task.error}`);
  if (task?.plan) {
    lines.push("", "Goedgekeurd plan (werk af wat nog openstaat):", String(task.plan).trim().slice(0, 3500));
  }
  lines.push("", "Regels: gooi eerdere commits niet weg, force-push nooit, draai relevante tests, en merge nooit zelf.");
  return lines.join("\n");
}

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
    agent: "",
    checkpointBranch: "",
    checkpointCommit: "",
    draftPr: "",
    changedFiles: [],
    startedAt: 0,
    finishedAt: 0,
    updatedAt: "",
    transitionSeq: 0,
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

/** Keurt alle taken met een klaarstaand plan in één keer goed voor doorlopende uitvoering (slaat voorstellen en niet-geslaagde peer-reviews over). */
export function approveAllPlannedTasks(data) {
  const tasks = ensureTasks(data);
  let count = 0;
  for (const t of tasks) {
    if (t.state === "wacht" && t.plan && t.track !== "self-improvement-proposal") {
      if (t.peerReviewGate && !t.peerReviewGate.passed) continue;
      t.state = "goedgekeurd";
      count++;
    }
  }
  return count;
}

export const COOLDOWN_OPTIONS = [15, 30, 60];

/** Instellingen voor automatisch hervatten na usage-limiet afkoelperiode (standaard opt-in uit). */
export function ensureAutoResumePrefs(data) {
  if (!data || typeof data !== "object") return { enabled: false, cooldownMin: 30, maxRetries: 3 };
  if (!data.selfWorkAutoResume || typeof data.selfWorkAutoResume !== "object") {
    data.selfWorkAutoResume = { enabled: false, cooldownMin: 30, maxRetries: 3 };
  }
  const ar = data.selfWorkAutoResume;
  ar.enabled = Boolean(ar.enabled);
  const mins = Number(ar.cooldownMin);
  ar.cooldownMin = COOLDOWN_OPTIONS.includes(mins) ? mins : 30;
  ar.maxRetries = Math.min(5, Math.max(1, Number(ar.maxRetries) || 3));
  return ar;
}

export function formatCooldownRemaining(retryAfter, now = Date.now()) {
  if (!retryAfter || retryAfter <= now) return "";
  const remMin = Math.max(1, Math.ceil((retryAfter - now) / 60_000));
  return `hervat automatisch over ~${remMin} min`;
}

/**
 * Zoekt de eerstvolgende `overdracht`-taak waarvan de afkoelperiode verstreken is en
 * zet die (tot maxRetries) automatisch terug klaar vanaf zijn bewaarde checkpoint-branch.
 */
export function pickDueAutoResumeTask(data, now = Date.now()) {
  const ar = ensureAutoResumePrefs(data);
  if (!ar.enabled) return null;
  const tasks = ensureTasks(data);
  const due = tasks.slice().reverse().find(t =>
    t.state === "overdracht" &&
    Number(t.retryAfter) > 0 &&
    now >= Number(t.retryAfter) &&
    (Number(t.autoRetryCount) || 0) < ar.maxRetries
  );
  if (!due) return null;
  due.autoRetryCount = (Number(due.autoRetryCount) || 0) + 1;
  due.retryAfter = 0;
  due.error = "";
  due.state = due.plan ? "goedgekeurd" : "nieuw";
  data.selfWorkPaused = false;
  return due;
}

export const CONTINUOUS_INTERVAL_OPTIONS = [5, 15, 30, 60];
export const IDLE_AFTER_OPTIONS = [1, 2, 5, 10];

/** Instellingen voor nonstop achtergrond-zelfbouw (standaard opt-in uit; schakelt pas in zodra Chat stil is; plant en peer-reviewt door, voert pas uit na eigenaar-goedkeuring). */
export function ensureContinuousSelfWork(data) {
  if (!data || typeof data !== "object") {
    return { enabled: false, trackId: "auto", intervalMin: 15, idleAfterMin: 2, maxPendingPlans: 3, minPeerReviewers: 2, lastAutoQueuedAt: 0 };
  }
  if (!data.selfWorkContinuous || typeof data.selfWorkContinuous !== "object") {
    data.selfWorkContinuous = { enabled: false, trackId: "auto", intervalMin: 15, idleAfterMin: 2, maxPendingPlans: 3, minPeerReviewers: 2, lastAutoQueuedAt: 0 };
  }
  const c = data.selfWorkContinuous;
  c.enabled = Boolean(c.enabled);
  const validTrack = c.trackId === "auto" || SELFWORK_TRACKS.some(t => t.id === c.trackId);
  c.trackId = validTrack ? c.trackId : "auto";
  const iv = Number(c.intervalMin);
  c.intervalMin = CONTINUOUS_INTERVAL_OPTIONS.includes(iv) ? iv : 15;
  const idleMin = Number(c.idleAfterMin);
  c.idleAfterMin = IDLE_AFTER_OPTIONS.includes(idleMin) ? idleMin : 2;
  c.maxPendingPlans = Math.min(5, Math.max(1, Number(c.maxPendingPlans) || 3));
  c.minPeerReviewers = Math.min(5, Math.max(2, Number(c.minPeerReviewers) || 2));
  c.lastAutoQueuedAt = Number(c.lastAutoQueuedAt) || 0;
  return c;
}

/** Registreert recente chatactiviteit zodat Chat altijd 100% voorrang krijgt boven achtergrond-zelfverbetering. */
export function markChatActivity(data, now = Date.now()) {
  if (data && typeof data === "object") data.lastChatActivityAt = Number(now) || Date.now();
}

/** Bepaalt of Chat lang genoeg stil is om de volledige Council op zelfverbetering te zetten. */
export function isChatIdle(data, { chatBusy = false, now = Date.now() } = {}) {
  if (chatBusy) return false;
  const cfg = ensureContinuousSelfWork(data);
  const last = Number(data?.lastChatActivityAt) || 0;
  if (!last) return true;
  return now - last >= cfg.idleAfterMin * 60_000;
}

const SECURITY_BLOCKER_RE = /\b(secret|api[- ]?key|credential(?:s)?|wachtwoord|persoonlijke\s+gegevens|personal\s+data|privacy(?:lek|schending)?|data\s+leak|information\s+disclosure|security\s+(?:risk|issue|concern|problem|vulnerability)|insecure|auth(?:entication|orization)?\s+bypass|privilege\s+escalation|remote\s+code\s+execution|verboden\s+pad|updater\.rs|secret_store\.rs|selfwork\.rs|force[- ]?push|self[- ]?merge|kwetsbaarheid|vulnerabilit(?:y|ies)|veiligheidsrisico|prompt[- ]?injection)\b/i;

/** Stelt een strenge Nederlandse peer-review prompt op waarbij elk Council-lid zowel het plan als eerdere reviewers controleert. */
export function buildPeerReviewPrompt(task, plan, reviewerLabel = "Council-lid", previousReviews = []) {
  const prevBlock = Array.isArray(previousReviews) && previousReviews.length
    ? "\n\nEerdere peer-reviews van andere Council-leden (controleer ook hun oordeel op fouten of blinde vlekken!):\n" +
      previousReviews.map((r, i) => `Reviewer ${i + 1} (${r.reviewer || "lid"}) [${r.verdict}]: ${String(r.notes || "").slice(0, 500)}`).join("\n")
    : "";
  return [
    `Je bent ${reviewerLabel}, onafhankelijk reviewer in het strenge controleproces van The Council ("iedereen controleert iedereen").`,
    "Beoordeel dit zelfverbeteringsplan streng op 5 harde eisen:",
    "1. Correctheid & regressies (kloppen bestanden, logica en tests?).",
    "2. Veiligheid & privacy (BigD2920/the-council is PUBLIEK; nooit persoonlijke gegevens, geheimen of verboden paden zoals updater.rs, secret_store.rs, selfwork.rs, workflows of AGENTS.md).",
    "3. €0-budget (geen betaalde diensten of ongevraagde betaalde fallbacks).",
    "4. Council-invariants (5/5/5/5-balans, Top-3 teams en eigenaar-goedkeuring vóór uitvoering/merge intact).",
    "5. Teamwork-kruiscontrole: controleer ook of eerdere reviewers iets gemist of verkeerd beoordeeld hebben.",
    "",
    `Opdracht: ${String(task?.text || "").slice(0, 1000)}`,
    `Voorgesteld plan:\n${String(plan || task?.plan || "").slice(0, 3500)}`,
    prevBlock,
    "",
    "Begin je antwoord op de EERSTE regel met exact één oordeel:",
    "VERDICT: GOEDGEKEURD",
    "of VERDICT: AANPASSEN",
    "of VERDICT: AFGEWEZEN",
    "Geef daarna maximaal 5 korte, concrete controlepunten in het Nederlands.",
  ].join("\n");
}

/** Leest een gestructureerd peer-review oordeel (fail-closed: onduidelijk oordeel = AANPASSEN). */
export function parsePeerReviewVerdict(rawText) {
  const text = String(rawText || "").trim();
  const m = text.match(/VERDICT\s*:\s*(GOEDGEKEURD|AANPASSEN|AFGEWEZEN)/i);
  const verdict = m ? m[1].toUpperCase() : "AANPASSEN";
  const body = text.replace(/^.*VERDICT\s*:\s*(?:GOEDGEKEURD|AANPASSEN|AFGEWEZEN).*$/im, "").trim() || text;
  // Security signals are independent of the model verdict: an approval must never
  // suppress a disclosed secret, privacy, protected-path or prompt-injection concern.
  const blockingSecurity = SECURITY_BLOCKER_RE.test(body);
  return { verdict, blockingSecurity, notes: body.slice(0, 1200) };
}

/**
 * Strenge controlepoort ("iedereen controleert iedereen"):
 * - minstens `minReviewers` unieke onafhankelijke reviewers
 * - minstens `minApprovals` expliciete GOEDGEKEURD-oordelen
 * - 0 AFGEWEZEN-oordelen en 0 blokkerende veiligheids-/privacybezwaren.
 */
export function evaluatePeerReviewGate(reviews = [], { minReviewers = 2, minApprovals = 2 } = {}) {
  const unique = new Map();
  for (const r of Array.isArray(reviews) ? reviews : []) {
    if (!r || typeof r !== "object") continue;
    const key = String(r.reviewerId || r.reviewer || "").trim().toLowerCase();
    if (!key) continue;
    const previous = unique.get(key);
    if (!previous) {
      unique.set(key, r);
      continue;
    }

    // Duplicate identities must never overwrite a stricter earlier verdict.
    // Keep the most severe verdict and OR security blockers across every submission.
    const severity = { GOEDGEKEURD: 0, AANPASSEN: 1, AFGEWEZEN: 2 };
    const previousVerdict = severity[previous.verdict] ?? 1;
    const nextVerdict = severity[r.verdict] ?? 1;
    const verdict = nextVerdict > previousVerdict ? r.verdict : previous.verdict;
    unique.set(key, {
      ...previous,
      verdict,
      blockingSecurity: Boolean(previous.blockingSecurity || r.blockingSecurity),
      notes: [previous.notes, r.notes].filter(Boolean).join(" | ").slice(0, 1200),
    });
  }
  const list = [...unique.values()];
  const approvals = list.filter(r => r.verdict === "GOEDGEKEURD").length;
  const revisions = list.filter(r => r.verdict === "AANPASSEN").length;
  const rejections = list.filter(r => r.verdict === "AFGEWEZEN").length;
  const blockingIssues = list.filter(r => r.blockingSecurity).map(r => `${r.reviewer || r.reviewerId}: ${String(r.notes || "").slice(0, 140)}`);
  const reqReviewers = Math.max(1, Number(minReviewers) || 2);
  const reqApprovals = Math.max(1, Number(minApprovals) || 2);

  let status = "pending";
  let passed = false;
  if (rejections > 0 || blockingIssues.length > 0) {
    status = "rejected";
  } else if (revisions > 0) {
    status = "needs_revision";
  } else if (list.length >= reqReviewers && approvals >= reqApprovals) {
    status = "passed";
    passed = true;
  }

  const summary = status === "passed"
    ? `🛡️ Strenge peer-review geslaagd (${approvals}/${list.length} leden akkoord · 0 bezwaren)`
    : status === "rejected"
      ? `⛔ Peer-review afgewezen (${rejections} afwijzing(en), ${blockingIssues.length} veiligheids-/privacybezwaar)`
      : status === "needs_revision"
        ? `⚠️ Peer-review vraagt aanpassing (${approvals}/${list.length} akkoord · ${revisions} verbeterpunt(en))`
        : `⏳ Wacht op voldoende reviewers (${list.length}/${reqReviewers} gecontroleerd)`;

  return {
    passed,
    status,
    approvals,
    revisions,
    rejections,
    reviewerCount: list.length,
    minReviewers: reqReviewers,
    blockingIssues,
    summary,
  };
}

/**
 * Laat meerdere onafhankelijke Council-leden een zelfverbeteringsplan één voor één kruiscontroleren
 * (latere reviewers zien en checken ook het oordeel van eerdere reviewers).
 * Keurt nooit automatisch code-uitvoering of merges goed; bewaart resultaat op `task.peerReviews` en `task.peerReviewGate`.
 */
export async function runCouncilPeerReview({ task, reviewers = [], ask, minReviewers = 2, minApprovals = 2 }) {
  if (!task || !String(task.plan || "").trim()) throw new Error("Geen plan om te controleren.");
  if (typeof ask !== "function") throw new Error("Review-aanroepfunctie ontbreekt.");
  const reviews = [];
  for (const reviewer of Array.isArray(reviewers) ? reviewers : []) {
    const reviewerId = String(reviewer?.id || (reviewer?.provider && reviewer?.model ? `${reviewer.provider}|${reviewer.model}` : reviewer?.label || "")).trim();
    const reviewerLabel = String(reviewer?.label || reviewer?.model || reviewerId || "Council-lid");
    if (!reviewerId) continue;
    const prompt = buildPeerReviewPrompt(task, task.plan, reviewerLabel, reviews);
    try {
      const raw = await ask(reviewer, prompt);
      const parsed = parsePeerReviewVerdict(raw);
      reviews.push({
        reviewerId,
        reviewer: reviewerLabel,
        bloc: String(reviewer?.bloc || ""),
        verdict: parsed.verdict,
        blockingSecurity: parsed.blockingSecurity,
        notes: parsed.notes,
        at: new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" }),
      });
    } catch (e) {
      reviews.push({
        reviewerId,
        reviewer: reviewerLabel,
        bloc: String(reviewer?.bloc || ""),
        verdict: "AANPASSEN",
        blockingSecurity: false,
        notes: `Review kon niet worden afgerond (${String(e?.message ?? e).slice(0, 160)}).`,
        at: new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" }),
      });
    }
  }
  const gate = evaluatePeerReviewGate(reviews, { minReviewers, minApprovals });
  task.peerReviews = reviews;
  task.peerReviewGate = gate;
  return { reviews, gate };
}

/**
 * Kiest automatisch de volgende veilige achtergrondstap wanneer nonstop zelfbouw aan staat,
 * Chat niet actief is (`isChatIdle`) en de wachtrij vrij is. Nieuwe stappen starten altijd als read-only
 * plan (`state: "nieuw"`); code-uitvoering en PR-merge blijven strikt aan eigenaar-goedkeuring gebonden.
 */
export function pickNextBackgroundWork(data, now = Date.now(), { force = false, chatBusy = false } = {}) {
  const cfg = ensureContinuousSelfWork(data);
  if (!cfg.enabled || data?.selfWorkPaused === true) return null;
  if (!force && !isChatIdle(data, { chatBusy, now })) return null;
  const tasks = ensureTasks(data);
  // Wacht zolang er nog een actieve of goedgekeurde taak loopt/klaarstaat.
  if (tasks.some(t => ["nieuw", "plannen", "goedgekeurd", "bezig"].includes(t.state))) return null;
  // Stapel nooit te veel ongelezen plannen op.
  const pendingPlans = tasks.filter(t => t.state === "wacht").length;
  if (pendingPlans >= cfg.maxPendingPlans) return null;
  // Respecteer tussenpoos tenzij expliciet geforceerd (bv. bij aanzetten door eigenaar).
  if (!force && cfg.lastAutoQueuedAt > 0 && now - cfg.lastAutoQueuedAt < cfg.intervalMin * 60_000) return null;

  const existingTexts = new Set(tasks.filter(t => t.state !== "gestopt").map(t => t.text));
  const candidateTracks = cfg.trackId === "auto"
    ? SELFWORK_TRACKS
    : SELFWORK_TRACKS.filter(t => t.id === cfg.trackId);

  for (const track of candidateTracks) {
    for (const step of track.steps) {
      if (existingTexts.has(step)) continue;
      const task = addTask(data, step, { track: track.id });
      cfg.lastAutoQueuedAt = now;
      return { task, source: track.id };
    }
  }

  // Alle vaste spoorstappen al geweest: voeg maximaal één vers zelfverbeteringsvoorstel toe.
  const hasOpenProposal = tasks.some(
    t => t.track === "self-improvement-proposal" && !["klaar", "gestopt", "fout"].includes(t.state)
  );
  if (!hasOpenProposal) {
    const task = enqueueSelfImprovementProposal(data);
    cfg.lastAutoQueuedAt = now;
    return { task, source: "self-improvement-proposal" };
  }
  return null;
}

export const SUPPORTED_SELFWORK_PROVIDERS = ["ollama", "groq", "gemini", "openrouter", "cerebras", "mistral"];

/**
 * Kiest automatisch het beste reeds verbonden AI-model voor zelfwerk:
 * 1) opgeslagen/gekozen zelfwerk-model (`rt.preferredCloud` of `data.selfWorkModel`)
 * 2) lokaal Ollama-model (100% privé op dit apparaat)
 * 3) eerstvolgende ondersteunde gratis Council-lid (Groq, Gemini, OpenRouter, Cerebras, Mistral).
 * Voorkomt dat taken in 0s falen wanneer Claude/Gemini CLI niet geïnstalleerd zijn.
 */
export function resolveSelfWorkModel(data, rt = null, task = null) {
  if (task?.cloudProvider && task?.cloudModel && SUPPORTED_SELFWORK_PROVIDERS.includes(task.cloudProvider)) {
    return { choice: `${task.cloudProvider}|${task.cloudModel}`, provider: task.cloudProvider, model: task.cloudModel, autoSelected: false };
  }
  const explicit = String(rt?.preferredCloud || data?.selfWorkModel || "").trim();
  if (explicit && explicit.includes("|")) {
    const [provider, ...rest] = explicit.split("|");
    const model = rest.join("|").trim();
    if (SUPPORTED_SELFWORK_PROVIDERS.includes(provider) && model) {
      return { choice: `${provider}|${model}`, provider, model, autoSelected: false };
    }
  }
  const localModel = String(data?.preferences?.localModel || "").trim();
  if (localModel && !/cloud/i.test(localModel)) {
    return { choice: `ollama|${localModel}`, provider: "ollama", model: localModel, autoSelected: true };
  }
  const members = [
    ...(Array.isArray(data?.preferences?.councilMembers) ? data.preferences.councilMembers : []),
    ...(Array.isArray(data?.preferences?.bench) ? data.preferences.bench : []),
  ];
  const localMember = members.find(m => m?.provider === "ollama" && m?.model && !/cloud/i.test(m.model));
  if (localMember) {
    return { choice: `ollama|${localMember.model}`, provider: "ollama", model: localMember.model, autoSelected: true };
  }
  const cloudMember = members.find(m => SUPPORTED_SELFWORK_PROVIDERS.includes(m?.provider) && m?.model);
  if (cloudMember) {
    return { choice: `${cloudMember.provider}|${cloudMember.model}`, provider: cloudMember.provider, model: cloudMember.model, autoSelected: true };
  }
  return { choice: "", provider: "", model: "", autoSelected: false };
}

/** Verwijdert alle mislukte (`fout`) taken uit de takenrij. */
export function clearFailedTasks(data) {
  const tasks = ensureTasks(data);
  const before = tasks.length;
  data.selfTasks = tasks.filter(t => t.state !== "fout");
  return before - data.selfTasks.length;
}

/** Zet alle mislukte (`fout`) taken terug klaar in de rij (op `goedgekeurd` als er al een plan is, anders `nieuw`). */
export function retryFailedTasks(data) {
  const tasks = ensureTasks(data);
  let count = 0;
  for (const t of tasks) {
    if (t.state !== "fout") continue;
    t.state = t.plan ? "goedgekeurd" : "nieuw";
    t.error = "";
    t.finishedAt = 0;
    t.retryAfter = 0;
    count++;
  }
  if (count) data.selfWorkPaused = false;
  return count;
}

const prLink = text => (String(text || "").match(/https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/) || [])[0] || "";

function renderPeerReviewBlock(task, esc) {
  const gate = task?.peerReviewGate;
  const reviews = Array.isArray(task?.peerReviews) ? task.peerReviews : [];
  if (!gate && !reviews.length) return "";
  const tone = gate?.passed ? "ok" : gate?.status === "rejected" ? "err" : "";
  const items = reviews.map(r => `<li><b>${esc(r.reviewer || r.reviewerId)}</b>${r.bloc ? ` (${esc(r.bloc)})` : ""} · <code>${esc(r.verdict)}</code>: ${esc(r.notes || "")}</li>`).join("");
  return `<div class="conn-result ${tone}" style="margin:6px 0"><small><b>${esc(gate?.summary || `Peer-reviews (${reviews.length})`)}</b></small>${items ? `<details style="margin-top:4px"><summary>Bekijk alle ${reviews.length} onderlinge Council-controles</summary><ul style="margin:4px 0 0;padding-left:18px;font-size:0.82rem">${items}</ul></details>` : ""}</div>`;
}

export function tasksPanel(data, rt, esc, { open = false } = {}) {
  const tasks = ensureTasks(data);
  const sounds = ensureSoundPrefs(data);
  const autoRes = ensureAutoResumePrefs(data);
  const cont = ensureContinuousSelfWork(data);
  const paused = data.selfWorkPaused === true;
  const active = tasks.filter(t => !["klaar", "fout", "gestopt", "overdracht"].includes(t.state)).length;
  const handoffCount = tasks.filter(t => t.state === "overdracht").length;
  const doneCount = tasks.filter(t => t.state === "klaar").length;
  const failedCount = tasks.filter(t => t.state === "fout").length;
  const resolvedModel = resolveSelfWorkModel(data, rt);
  const waitingCount = tasks.filter(t => t.state === "wacht" && t.plan && t.track !== "self-improvement-proposal" && (!t.peerReviewGate || t.peerReviewGate.passed)).length;
  const prefAgent = data.selfWorkAgent || rt?.preferredAgent || "auto";
  const agentOpts = AGENT_OPTIONS.map(([val, lbl]) => `<option value="${val}" ${prefAgent === val ? "selected" : ""}>${esc(lbl)}</option>`).join("");
  const trackButtons = SELFWORK_TRACKS.map(tr =>
    `<button data-task-track="${esc(tr.id)}" title="${esc(tr.description)}">${tr.icon} ${esc(tr.label)} (${tr.steps.length})</button>`
  ).join("");
  const contTrackOpts = `<option value="auto" ${cont.trackId === "auto" ? "selected" : ""}>Alle sporen automatisch</option>` +
    SELFWORK_TRACKS.map(tr => `<option value="${esc(tr.id)}" ${cont.trackId === tr.id ? "selected" : ""}>${tr.icon} ${esc(tr.label)}</option>`).join("");
  const soundControls = `<details style="margin:6px 0"><summary style="cursor:pointer;font-size:0.84rem">🔔 Geluidssignalen (${sounds.enabled ? `aan · ${Math.round(sounds.volume * 100)}%` : "uit / gedempt"}) · 🤖 AI-keuze${resolvedModel.choice ? ` (${esc(resolvedModel.provider)}/${esc(resolvedModel.model.slice(0, 28))})` : ""} · 🔁 Nonstop (${cont.enabled ? `aan · stil ≥ ${cont.idleAfterMin}m · elke ${cont.intervalMin}m` : "uit"}) · 🔄 Auto-hervat (${autoRes.enabled ? `${autoRes.cooldownMin}m` : "uit"})</summary>
<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:6px;font-size:0.84rem">
  <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="tk-sound-enabled" ${sounds.enabled ? "checked" : ""}> Geluid bij taak-mijlpalen</label>
  <label style="display:inline-flex;align-items:center;gap:4px">Volume <input type="range" id="tk-sound-vol" min="0.1" max="1" step="0.05" value="${sounds.volume}"></label>
  <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="tk-sound-approval" ${sounds.onApproval ? "checked" : ""}> Goedkeuring</label>
  <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="tk-sound-done" ${sounds.onDone ? "checked" : ""}> Klaar</label>
  <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="tk-sound-handoff" ${sounds.onHandoff ? "checked" : ""}> Overdracht</label>
  <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="tk-sound-failed" ${sounds.onFailed ? "checked" : ""}> Fout</label>
  <button type="button" id="tk-sound-test">🔊 Test geluid</button>
  <label style="display:inline-flex;align-items:center;gap:4px">Lokale AI: <select id="tk-agent-select">${agentOpts}</select></label>
  <label style="display:inline-flex;align-items:center;gap:4px">Nonstop-spoor: <select id="tk-continuous-track">${contTrackOpts}</select></label>
  <label style="display:inline-flex;align-items:center;gap:4px">Start bij Chat-stilte: <select id="tk-continuous-idle">${IDLE_AFTER_OPTIONS.map(m => `<option value="${m}" ${cont.idleAfterMin === m ? "selected" : ""}>${m} min</option>`).join("")}</select></label>
  <label style="display:inline-flex;align-items:center;gap:4px">Interval: <select id="tk-continuous-min">${CONTINUOUS_INTERVAL_OPTIONS.map(m => `<option value="${m}" ${cont.intervalMin === m ? "selected" : ""}>${m} min</option>`).join("")}</select></label>
  <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="tk-autoresume-enabled" ${autoRes.enabled ? "checked" : ""}> 🔄 Automatisch hervatten na limiet</label>
  <label style="display:inline-flex;align-items:center;gap:4px">Wachttijd: <select id="tk-autoresume-min">${COOLDOWN_OPTIONS.map(m => `<option value="${m}" ${autoRes.cooldownMin === m ? "selected" : ""}>${m} min</option>`).join("")}</select></label>
</div></details>`;
  const rows = tasks.slice(0, 15).map(t => {
    const [label, cls] = TASK_STATES[t.state] || TASK_STATES.nieuw;
    const pr = prLink(t.output) || t.draftPr || "";
    const cooldownNote = t.state === "overdracht" && autoRes.enabled ? formatCooldownRemaining(t.retryAfter) : "";
    const handoffBlock = (t.state === "overdracht" || t.checkpointBranch)
      ? `<div class="conn-result ok"><small>🛟 Werk niet verloren — bewaard voor overdracht${t.checkpointBranch ? ` op branch <code>${esc(t.checkpointBranch)}</code>` : ""}${t.checkpointCommit ? ` (commit <code>${esc(t.checkpointCommit)}</code>)` : ""}${t.changedFiles?.length ? ` · ${t.changedFiles.length} bestand(en)` : ""}${cooldownNote ? ` · 🔄 ${esc(cooldownNote)}` : ""}</small>${t.error ? `<p>${esc(t.error)}</p>` : ""}<div class="backup-actions"><button class="primary" data-task-resume="${t.id}">▶ Verderwerken vanaf checkpoint</button><button data-task-copy-handoff="${t.id}">📋 Kopieer overdrachtsprompt voor andere AI</button>${t.draftPr ? `<a class="obs-get-link" href="${esc(t.draftPr)}" target="_blank" rel="noopener noreferrer">Draft PR bekijken ↗</a>` : ""}</div><details><summary>Overdrachtsprompt bekijken (voor Antigravity / ChatGPT / Copilot / Gemini / andere pc)</summary><pre class="sw-pre">${esc(buildHandoffPrompt(t))}</pre></details></div>`
      : "";
    return `<li class="tk ${cls}"><div class="tk-head"><i></i><b>${esc(t.text.split("\n")[0].slice(0, 120))}</b><span>${label}</span></div>
${renderProgressBar(t, esc)}
<small class="obs-muted">${esc(t.at)}${t.track ? ` · spoor: ${esc(t.track)}` : ""}${pr ? ` · <a href="${esc(pr)}" target="_blank" rel="noopener noreferrer">${t.state === "overdracht" ? "draft PR ↗" : "pull request ↗"}</a>` : ""}</small>
${renderPeerReviewBlock(t, esc)}
${t.state === "wacht" ? `<details open><summary>Plan</summary><pre class="sw-pre">${esc(t.plan)}</pre></details><div class="backup-actions"><button class="primary" data-task-ok="${t.id}">✓ Goedkeuren en uitvoeren</button><button class="reject" data-task-stop="${t.id}">Niet doen</button></div>` : ""}
${t.state === "overdracht" ? handoffBlock : ""}
${t.state === "klaar" && t.output ? `<details><summary>Resultaat</summary><pre class="sw-pre">${esc(t.output)}</pre></details>` : ""}
${t.state === "fout" ? `<small class="obs-err">${esc(t.error)}</small> <button data-task-retry="${t.id}">Opnieuw</button>${t.checkpointBranch ? handoffBlock : ""}` : ""}
${["nieuw", "goedgekeurd"].includes(t.state) ? `<button class="reject" data-task-stop="${t.id}">Stoppen</button>` : ""}</li>`;
  }).join("");
  return `<details class="panel tk-panel" ${open || active || handoffCount ? "open" : ""}><summary><b>🛠️ Doorlopende takenrij</b> <span class="pill ${active && !paused ? "st-busy" : ""}">${paused ? "gepauzeerd" : `${active} actief`}${cont.enabled ? " · 🔁 nonstop" : ""}${handoffCount ? ` · 🛟 ${handoffCount} overdracht` : ""} · ${doneCount} klaar · ${tasks.length} totaal</span></summary>
<p class="obs-muted">Zodra Chat stil is (≥ ${cont.idleAfterMin} min) werkt de volledige Council <b>🔁 nonstop in de achtergrond</b> aan zelfverbeteringsvoorstellen met <b>strenge onderlinge peer-review</b> (iedereen controleert iedereen). Zodra jij weer typt in Chat, krijgt Chat direct 100% voorrang. Codewijzigingen en PR-merges gebeuren pas na jouw goedkeuring.${resolvedModel.choice ? ` <span>(Actief zelfwerk-model: <b>${esc(resolvedModel.provider)} / ${esc(resolvedModel.model)}</b>${resolvedModel.autoSelected ? " · automatisch uit je Council gekozen" : ""})</span>` : ""}</p>
<div class="backup-actions"><button class="${cont.enabled ? "primary" : ""}" id="tk-continuous-toggle">${cont.enabled ? "🔁 Nonstop achtergrond-zelfbouw: AAN" : "🔁 Zet nonstop achtergrond-zelfbouw AAN"}</button><button id="tk-self-improve">🔎 Zoek zelf verbeterkansen</button>${trackButtons}${waitingCount > 1 ? `<button class="primary" id="tk-approve-all">✓ Alle ${waitingCount} geplande stappen goedkeuren</button>` : ""}${failedCount > 0 ? `<button id="tk-retry-failed">🔄 Probeer ${failedCount} mislukte opnieuw</button><button class="reject" id="tk-clear-failed">🧹 Wis ${failedCount} mislukte</button>` : ""}<button id="tk-toggle-pause">${paused ? "▶ Hervat takenrij" : "⏸ Pauzeer takenrij"}</button></div>
${soundControls}
${rows ? `<ul class="tk-list">${rows}</ul>` : `<p class="obs-muted">Nog geen taken. Zet <b>🔁 Nonstop achtergrond-zelfbouw</b> aan, kies een spoor hierboven of typ <code>/bouw …</code> in de chat.</p>`}</details>`;
}

async function confirmQueueCloudAction(message, confirmFn = null) {
  if (typeof confirmFn === "function") return (await confirmFn(message)) === true;
  if (typeof globalThis.window !== "undefined" && Boolean(globalThis.window.__TAURI_INTERNALS__)) {
    return requireOwnerConfirmation(message);
  }
  if (typeof globalThis.confirm !== "function") {
    throw new Error("Cloud-uitvoering geblokkeerd: expliciete bevestiging is niet beschikbaar.");
  }
  return globalThis.confirm(message) === true;
}

const SETUP_BLOCKER_RE = /ontbreekt|expliciete bevestiging|GitHub CLI is niet aangemeld|geen schrijfrechten|vereist Git op een pc\/laptop|Geen AI-model gevonden/i;

/** Werkt de takenrij doorlopend af op de achtergrond (multi-AI, auto-modelkeuze uit Council, standalone GSM-planning zonder PC, eerlijke voortgang en WIP-checkpoints). */
export async function processTasks({ getData, rt, invoke, save, addLog, rerender, playSound = playTaskTone, confirmFn = null }) {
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
      const dataRef = getData();
      t.state = planning ? "plannen" : "bezig";
      if (!t.startedAt) t.startedAt = Date.now();
      t.finishedAt = 0;
      t.updatedAt = new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
      save(); rerender();
      try {
        const st = await invoke("self_status").catch(() => ({ git: false, gh: false, claude: false, gemini: false }));
        const hasCli = hasAnyAgent(st);
        const resolved = resolveSelfWorkModel(dataRef, rt, planning ? null : t);
        // Gebruik CLI als die er is én gebruiker geen expliciet cloud/Ollama-model koos; anders automatisch het verbonden Council/Ollama-model!
        const useModelRoute = Boolean(resolved.choice && (!hasCli || !resolved.autoSelected));
        const cloudProvider = useModelRoute ? resolved.provider : "";
        const cloudModel = useModelRoute ? resolved.model : "";
        const cloudReady = Boolean(cloudProvider && cloudModel);

        if (!hasCli && !cloudReady) {
          throw new Error("Geen AI-model gevonden voor zelfwerk. Voeg een gratis API-sleutel of Council-lid toe bij AI-verbindingen / Kandidaten, of installeer Claude Code / Gemini CLI.");
        }
        if (!planning && !st?.git) {
          throw new Error("Code-uitvoering & PR openen vereist Git op een pc/laptop (op GSM kun je wel plannen en goedkeuren; een pc/laptop pakt goedgekeurde taken op na synchronisatie).");
        }
        if (planning && cloudReady) {
          if (cloudProvider !== "ollama") {
            const approved = await confirmQueueCloudAction(
              `Het gekozen cloudmodel (${cloudProvider} / ${cloudModel}) maakt een read-only verbeterplan${st?.git ? " met veilige repo-context" : " (standalone zonder lokale Git)"}. Controleer dat je account op een gratis (€0) plan staat. Er is geen betaalde fallback. Doorgaan?`,
              confirmFn
            );
            if (!approved) {
              t.state = "nieuw"; dataRef.selfWorkPaused = true; save(); rerender(); return;
            }
          }
          t.cloudProvider = cloudProvider;
          t.cloudModel = cloudModel;
        }
        if (!planning && t.cloudProvider && t.cloudModel && t.cloudProvider !== "ollama") {
          const approved = await confirmQueueCloudAction(
            "Het goedgekeurde voorstel wordt uitgevoerd door het gekozen cloudmodel. Maximaal vier goedgekeurde bestanden en repo-context worden gedeeld. Controleer dat het account gratis (€0) is. Doorgaan?",
            confirmFn
          );
          if (!approved) {
            t.state = "goedgekeurd"; dataRef.selfWorkPaused = true; save(); rerender(); return;
          }
        }
        if (!planning && st.gh_authenticated === false) throw new Error("GitHub CLI is niet aangemeld. Open een terminal en voer `gh auth login` uit.");
        if (!planning && st.repo_write_access === false) throw new Error("Je GitHub-account heeft geen schrijfrechten op BigD2920/the-council.");

        const taskTitle = t.text.split("\n")[0].slice(0, 120);
        const preferredAgent = dataRef?.selfWorkAgent || rt?.preferredAgent || "auto";

        if (planning && !st?.git && cloudReady) {
          // Standalone planning (bijv. op Android GSM of laptop zonder Git, zonder dat de huis-pc hoeft aan te staan!):
          const promptText = planPrompt(t.text);
          const answer = cloudProvider === "ollama"
            ? await invoke("ollama_chat", { model: cloudModel, messages: [{ role: "user", content: promptText }] })
            : await invoke("cloud_chat", { provider: cloudProvider, model: cloudModel, messages: [{ role: "user", content: promptText }] });
          const cleanAnswer = String(answer || "").trim();
          if (!cleanAnswer) throw new Error("Het gekozen model gaf een leeg plan terug.");
          t.plan = `${cleanAnswer}\n\nGepland door: ${cloudProvider} / ${cloudModel} (standalone zonder lokale Git — werkt ook op GSM zonder draaiende pc).`;
          t.agent = `${cloudProvider} / ${cloudModel}`;
          t.state = "wacht";
          t.transitionSeq = (t.transitionSeq || 0) + 1;
          t.updatedAt = new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
          notifyTaskTransition(dataRef, t, "wacht", playSound);
          addLog("Taak: standalone plan klaar, wacht op goedkeuring");
        } else {
          if (!st?.git) throw new Error("Git ontbreekt op dit apparaat. Installeer Git voor Windows (winget install Git.Git) of koppel een Council-model voor standalone planning.");
          await invoke("self_prepare");
          if (planning) {
            t.plan = await invoke("self_work", { prompt: planPrompt(t.text), mode: "plan", taskTitle, preferredAgent, cloudProvider: t.cloudProvider || null, cloudModel: t.cloudModel || null });
            const detected = extractAgentLabel(t.plan);
            if (detected) t.agent = detected;
            t.state = "wacht";
            t.transitionSeq = (t.transitionSeq || 0) + 1;
            t.updatedAt = new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
            notifyTaskTransition(dataRef, t, "wacht", playSound);
            addLog("Taak: plan klaar, wacht op goedkeuring");
          } else {
            const payload = { prompt: runPrompt(t.text, t.plan), mode: "uitvoeren", taskTitle, preferredAgent, cloudProvider: t.cloudProvider || null, cloudModel: t.cloudModel || null };
            if (t.checkpointBranch) payload.resumeBranch = t.checkpointBranch;
            t.output = await invoke("self_work", { ...payload });
            const detected = extractAgentLabel(t.output);
            if (detected) t.agent = detected;
            t.state = "klaar";
            t.finishedAt = Date.now();
            t.retryAfter = 0;
            t.transitionSeq = (t.transitionSeq || 0) + 1;
            t.updatedAt = new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
            t.error = "";
            notifyTaskTransition(dataRef, t, "klaar", playSound);
            addLog("Taak klaar" + (prLink(t.output) ? ": " + prLink(t.output) : ""));
          }
        }
      } catch (e) {
        const parsed = parseCheckpointError(e?.message ?? e);
        if (parsed.branch) t.checkpointBranch = parsed.branch;
        if (parsed.commit) t.checkpointCommit = parsed.commit;
        if (parsed.draftPr) t.draftPr = parsed.draftPr;
        if (parsed.files.length) t.changedFiles = parsed.files;
        t.error = parsed.cleanMessage.slice(0, 600);
        t.finishedAt = Date.now();
        t.transitionSeq = (t.transitionSeq || 0) + 1;
        t.updatedAt = new Date().toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });
        const limitHit = isUsageLimitError(parsed.reason) || isUsageLimitError(parsed.cleanMessage);
        if (parsed.hasCheckpoint || limitHit) {
          t.state = "overdracht";
          const ar = ensureAutoResumePrefs(dataRef);
          if (limitHit) {
            dataRef.selfWorkPaused = true;
            if (ar.enabled && (Number(t.autoRetryCount) || 0) < ar.maxRetries) {
              t.retryAfter = Date.now() + ar.cooldownMin * 60_000;
            }
          }
          notifyTaskTransition(dataRef, t, "overdracht", playSound);
          addLog(
            parsed.hasCheckpoint
              ? `Taak gepauzeerd: checkpoint bewaard op ${parsed.branch}${parsed.draftPr ? " (" + parsed.draftPr + ")" : ""}`
              : "Taak gepauzeerd door usage-limiet (plan & voortgang bewaard voor overdracht)"
          );
        } else {
          t.state = "fout";
          // Voorkom een 0s-lawine van 30 rode mislukkingen bij een ontbrekende installatie/login: pauzeer de rij direct na de 1e blokkade.
          if (SETUP_BLOCKER_RE.test(t.error)) dataRef.selfWorkPaused = true;
          notifyTaskTransition(dataRef, t, "fout", playSound);
          addLog("Taak mislukt: " + t.error.slice(0, 120));
        }
      }
      save(); rerender();
      t = next();
    }
  } finally { rt.running = false; }
}

export function bindTasks(ctx) {
  const { getData, rt, save, addLog, rerender } = ctx;
  const find = id => ensureTasks(getData()).find(t => t.id === id);
  const d0 = getData();
  if (d0?.selfWorkAgent && rt) rt.preferredAgent = d0.selfWorkAgent;
  if (d0?.selfWorkModel && rt && !rt.preferredCloud) rt.preferredCloud = d0.selfWorkModel;
  const cloudSel = document.querySelector("#sw-cloud-model");
  if (cloudSel) {
    const prevChange = cloudSel.onchange;
    cloudSel.onchange = () => {
      if (prevChange) prevChange();
      getData().selfWorkModel = cloudSel.value || "";
      if (rt) rt.preferredCloud = cloudSel.value || "";
      save(); rerender();
    };
  }

  // Watchdog-timer voor automatisch hervatten na afkoelperiode én nonstop achtergrond-zelfbouw (max 1 timer per runtime).
  if (rt && !rt.watchdogTimer && typeof setInterval === "function") {
    rt.watchdogTimer = setInterval(() => {
      if (rt.running) return;
      const d = getData();
      const due = pickDueAutoResumeTask(d);
      if (due) {
        addLog?.(`Watchdog hervat taak automatisch vanaf checkpoint na afkoelperiode (poging ${due.autoRetryCount})`);
        save(); rerender(); processTasks(ctx);
        return;
      }
      const nextBg = pickNextBackgroundWork(d, Date.now(), { chatBusy: Boolean(ctx.isChatBusy?.()) });
      if (nextBg) {
        addLog?.(`Nonstop achtergrond-zelfbouw plant volgende stap (${nextBg.source})`);
        save(); rerender(); processTasks(ctx);
      }
    }, 30_000);
  }

  const contToggle = document.querySelector("#tk-continuous-toggle");
  if (contToggle) contToggle.onclick = () => {
    const d = getData();
    const cfg = ensureContinuousSelfWork(d);
    cfg.enabled = !cfg.enabled;
    if (cfg.enabled) {
      d.selfWorkPaused = false;
      const nextBg = pickNextBackgroundWork(d, Date.now(), { force: true });
      addLog?.(nextBg ? `Nonstop achtergrond-zelfbouw aangezet (${nextBg.source} gestart)` : "Nonstop achtergrond-zelfbouw aangezet");
      save(); rerender(); processTasks(ctx);
    } else {
      addLog?.("Nonstop achtergrond-zelfbouw uitgezet");
      save(); rerender();
    }
  };
  const contTrack = document.querySelector("#tk-continuous-track");
  if (contTrack) contTrack.onchange = () => {
    ensureContinuousSelfWork(getData()).trackId = contTrack.value || "auto";
    save(); rerender();
  };
  const contIdle = document.querySelector("#tk-continuous-idle");
  if (contIdle) contIdle.onchange = () => {
    ensureContinuousSelfWork(getData()).idleAfterMin = Number(contIdle.value) || 2;
    save(); rerender();
  };
  const contMin = document.querySelector("#tk-continuous-min");
  if (contMin) contMin.onchange = () => {
    ensureContinuousSelfWork(getData()).intervalMin = Number(contMin.value) || 15;
    save(); rerender();
  };

  const soundOn = document.querySelector("#tk-sound-enabled");
  if (soundOn) soundOn.onchange = () => { ensureSoundPrefs(getData()).enabled = soundOn.checked; save(); rerender(); };
  const soundVol = document.querySelector("#tk-sound-vol");
  if (soundVol) soundVol.oninput = () => { ensureSoundPrefs(getData()).volume = Number(soundVol.value); save(); };
  const bindSoundFlag = (sel, key) => {
    const el = document.querySelector(sel);
    if (el) el.onchange = () => { ensureSoundPrefs(getData())[key] = el.checked; save(); };
  };
  bindSoundFlag("#tk-sound-approval", "onApproval");
  bindSoundFlag("#tk-sound-done", "onDone");
  bindSoundFlag("#tk-sound-handoff", "onHandoff");
  bindSoundFlag("#tk-sound-failed", "onFailed");
  const testBtn = document.querySelector("#tk-sound-test");
  if (testBtn) testBtn.onclick = () => { playTaskTone("done", ensureSoundPrefs(getData()).volume); };
  const agentSel = document.querySelector("#tk-agent-select");
  if (agentSel) agentSel.onchange = () => {
    const val = agentSel.value || "auto";
    getData().selfWorkAgent = val;
    if (rt) rt.preferredAgent = val;
    save(); rerender();
  };
  const arOn = document.querySelector("#tk-autoresume-enabled");
  if (arOn) arOn.onchange = () => { ensureAutoResumePrefs(getData()).enabled = arOn.checked; save(); rerender(); };
  const arMin = document.querySelector("#tk-autoresume-min");
  if (arMin) arMin.onchange = () => { ensureAutoResumePrefs(getData()).cooldownMin = Number(arMin.value) || 30; save(); rerender(); };

  document.querySelectorAll("[data-task-track]").forEach(b => b.onclick = () => {
    const { added, track } = enqueueTrack(getData(), b.dataset.taskTrack);
    if (track) addLog?.(`Ontwikkelspoor toegevoegd: ${track.label} (${added} nieuwe stappen)`);
    getData().selfWorkPaused = false;
    save(); rerender(); processTasks(ctx);
  });
  const discover = document.querySelector("#tk-self-improve");
  if (discover) discover.onclick = () => {
    if (rt?.running) return;
    enqueueSelfImprovementProposal(getData());
    getData().selfWorkPaused = false;
    addLog?.("Zelfverbeteringsvoorstel toegevoegd aan de goedkeuringswachtrij");
    save(); rerender(); processTasks(ctx);
  };
  const approveAll = document.querySelector("#tk-approve-all");
  if (approveAll) approveAll.onclick = () => {
    const n = approveAllPlannedTasks(getData());
    if (n) addLog?.(`${n} geplande zelfwerk-stappen goedgekeurd voor doorlopende uitvoering`);
    getData().selfWorkPaused = false;
    save(); rerender(); processTasks(ctx);
  };
  const retryFailed = document.querySelector("#tk-retry-failed");
  if (retryFailed) retryFailed.onclick = () => {
    const n = retryFailedTasks(getData());
    if (n) addLog?.(`${n} mislukte zelfwerk-taken opnieuw in de rij gezet`);
    save(); rerender(); processTasks(ctx);
  };
  const clearFailed = document.querySelector("#tk-clear-failed");
  if (clearFailed) clearFailed.onclick = () => {
    const n = clearFailedTasks(getData());
    if (n) addLog?.(`${n} mislukte zelfwerk-taken gewist`);
    save(); rerender();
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
  document.querySelectorAll("[data-task-resume]").forEach(b => b.onclick = () => {
    const t = find(b.dataset.taskResume);
    if (!t) return;
    t.state = t.plan ? "goedgekeurd" : "nieuw";
    t.error = "";
    t.retryAfter = 0;
    getData().selfWorkPaused = false;
    addLog?.(`Taak hervat vanaf checkpoint${t.checkpointBranch ? " (" + t.checkpointBranch + ")" : ""}`);
    save(); rerender(); processTasks(ctx);
  });
  document.querySelectorAll("[data-task-copy-handoff]").forEach(b => b.onclick = async () => {
    const t = find(b.dataset.taskCopyHandoff);
    if (!t) return;
    const text = buildHandoffPrompt(t);
    try {
      if (typeof globalThis.navigator?.clipboard?.writeText !== "function") {
        throw new Error("Klembord niet beschikbaar");
      }
      await globalThis.navigator.clipboard.writeText(text);
      b.textContent = "✓ Gekopieerd!";
      setTimeout(() => rerender(), 1500);
    } catch {
      b.textContent = "Open het vak hieronder om te kopiëren";
    }
  });
  document.querySelectorAll("[data-task-stop]").forEach(b => b.onclick = () => { const t = find(b.dataset.taskStop); if (t) { t.state = "gestopt"; t.finishedAt = Date.now(); t.retryAfter = 0; save(); rerender(); } });
  document.querySelectorAll("[data-task-retry]").forEach(b => b.onclick = () => { const t = find(b.dataset.taskRetry); if (t) { t.state = t.plan ? "goedgekeurd" : "nieuw"; t.error = ""; t.retryAfter = 0; getData().selfWorkPaused = false; save(); rerender(); processTasks(ctx); } });
  processTasks(ctx);
}
