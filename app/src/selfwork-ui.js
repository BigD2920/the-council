import { confirm as tauriConfirm } from "@tauri-apps/plugin-dialog";
import { jargonTip } from "./jargon.js";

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

export const SELF_IMPROVEMENT_TASK = "Begin vanaf nul: zoek met een frisse blik naar verbeteringen in The Council zelf, zonder uit te gaan van eerdere analyses of voorstellen. Voer een kritische zelfanalyse uit van The Council. Onderzoek de huidige implementatie en roadmap, identificeer de belangrijkste concrete tekortkoming die de betrouwbaarheid, samenwerking tussen AI-agenten, zelfstandige verbetering of updatebaarheid belemmert. Kies precies één kleine, haalbare verbetering met hoge impact die nog niet door een open PR-claim wordt gedekt. Geef geen algemene wensenlijst en verzin geen bestaande functionaliteit. Onderbouw de keuze met concrete bevindingen uit de meegeleverde repositorybestanden. Stel een implementatieplan op met exacte bestaande bestandspaden, regressietests, risico's en afhankelijkheden. Wijzig niets; wacht op eigenaar-goedkeuring.";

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
  return `<section class="panel sw-card"><div class="paneltitle"><h3>🛠️ The Council werkt aan zichzelf (${jargonTip("selfwork", "zelfwerk")})</h3><span class="pill ${ready && st.cloned ? "conn-ok" : ""}">${!st ? "controleren…" : ready ? (st.cloned ? (hasLocalAi ? "klaar voor zelfwerk" : "klaar voor gratis zelfwerk") : "repo nog ophalen") : "installatie/login vereist"}</span></div>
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

// De takenrij en foutopmaak staan in eigen modules; hier op één plek opnieuw geëxporteerd.
export * from "./selfwork-uitvoering.js";
export * from "./selfwork-taken.js";
export * from "./selfwork-takenrij.js";
