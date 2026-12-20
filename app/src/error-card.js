// Foutkaarten voor de takenrij (verbeterplan 6): één zin over wat er misging,
// één zin over wat de eigenaar kan doen, één primaire knop en de technische
// details ingeklapt. Puur (geen DOM): de aanroeper geeft de al schoongemaakte
// fouttekst en de escape-functie mee.

export const ERROR_KINDS = [
  {
    id: "limiet",
    icon: "⏳",
    title: "De AI heeft zijn tijdslimiet bereikt",
    advice: "Je werk is bewaard. Probeer het later opnieuw of kies een andere AI.",
    test: /usage|rate[_ ]?limit|quota|\b429\b|limit reached|credit|overloaded|capacity|duurde langer dan|timed? ?out|try again later|exhausted|too many requests/i,
  },
  {
    id: "github-login",
    icon: "🔑",
    title: "GitHub is niet aangemeld",
    advice: "Open een terminal en voer 'gh auth login' uit. Probeer daarna opnieuw.",
    test: /gh auth login|niet aangemeld|not logged|\bgh_authenticated\b|bad credentials/i,
  },
  {
    id: "github-rechten",
    icon: "🔒",
    title: "Je GitHub-account mag hier niet schrijven",
    advice: "Controleer of je met het juiste GitHub-account bent aangemeld en probeer opnieuw.",
    test: /schrijfrechten|write access|permission|forbidden|\b403\b/i,
  },
  {
    id: "git-ontbreekt",
    icon: "🧩",
    title: "Git of een gekozen AI ontbreekt",
    advice: "Kies een AI bij Zelf verbeteren en controleer of Git werkt. Probeer daarna opnieuw.",
    test: /git of een gekozen|not a git repository|\bgit\b[^\n]*ontbreekt|git is not/i,
  },
  {
    id: "verbinding",
    icon: "📡",
    title: "Geen verbinding",
    advice: "Controleer je internetverbinding en probeer opnieuw.",
    test: /fetch failed|network|enotfound|econnrefused|etimedout|offline|internet|dns/i,
  },
];

const UNKNOWN = {
  id: "onbekend",
  icon: "⚠️",
  title: "Er ging iets mis",
  advice: "Probeer opnieuw. Blijft het fout, bekijk dan de technische details of kies een andere AI.",
};

/** Kiest de soort fout op basis van de fouttekst; onbekend valt veilig terug. */
export function errorKind(errorText) {
  const text = String(errorText ?? "");
  if (!text.trim()) return { ...UNKNOWN, advice: "De taak stopte zonder foutmelding. Probeer opnieuw." };
  return ERROR_KINDS.find(k => k.test.test(text)) || UNKNOWN;
}

/** Korte, gewone-taal-beschrijving van een taakfout. */
export function describeTaskError(errorText) {
  const k = errorKind(errorText);
  return { kind: k.id, icon: k.icon, title: k.title, advice: k.advice };
}

function defaultEsc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/**
 * HTML voor de foutkaart van één taak. De knop houdt `data-task-retry`, zodat de
 * bestaande koppeling in bindTasks blijft werken. De ruwe fouttekst staat alleen
 * ingeklapt onder "Technische details".
 */
export function taskErrorCard(task, errorText, esc = defaultEsc) {
  const e = describeTaskError(errorText);
  const id = String(task?.id ?? "");
  const detail = String(errorText ?? "").trim();
  const details = detail
    ? `<details><summary class="obs-muted">Technische details</summary><pre class="sw-pre">${esc(detail)}</pre></details>`
    : "";
  return `<div class="tk-error" style="display:grid;gap:8px;margin-top:2px">
<div style="display:flex;gap:10px;align-items:flex-start"><span aria-hidden="true">${e.icon}</span><div><b>${esc(e.title)}</b><br><small class="obs-muted">${esc(e.advice)}</small></div></div>
<div class="backup-actions"><button class="primary" data-task-retry="${esc(id)}">Opnieuw proberen</button></div>
${details}</div>`;
}
