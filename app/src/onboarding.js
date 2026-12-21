// Eerste keer opstarten: een korte, vriendelijke onboarding in plaats van meteen een vol scherm.
// Puur model + weergave; de knoppen worden in main.js aan de bestaande navigatie gekoppeld.

export const ONBOARDING_STEPS = [
  {
    id: "verbind",
    icon: "⚡",
    title: "Verbind je eerste AI (API-sleutel)",
    text: "Maak een gratis sleutel bij een aanbieder (bijv. Groq of Mistral) en plak hem één keer bij AI-verbindingen. The Council bewaart de sleutel veilig op dit apparaat.",
    action: "AI-verbindingen",
    button: "AI verbinden",
  },
  {
    id: "modellen",
    icon: "🧠",
    title: "Kies je modellen",
    text: "Stel je raad samen uit gratis modellen en vul je reservebank. Draait Ollama lokaal op je pc? Dan kun je die modellen ook als gratis leden gebruiken.",
    action: "Council-leden",
    button: "Modellen kiezen",
  },
  {
    id: "data",
    icon: "☁️",
    title: "Koppel je privé-datarepo",
    text: "Maak één privé-repo the-council-data en meld je aan met GitHub. Daarna staan je chats, projecten en kennis veilig op al je apparaten gelijk; je pc hoeft niet aan te staan.",
    action: "Instellingen",
    button: "Datarepo koppelen",
  },
  {
    id: "vraag",
    icon: "💬",
    title: "Stel je eerste vraag",
    text: "Je hele raad denkt mee. Je ziet onder elk antwoord wat elk lid bijdroeg.",
    action: "Chat",
    button: "Naar Chat",
  },
  {
    id: "klaar",
    icon: "♛",
    title: "Klaar om te beginnen",
    text: "Stel je team samen, laat taken doorlopen en houd de stand bij op de sitrep. Jij beslist altijd.",
    action: "",
    button: "Starten",
  },
];

/** Toont de onboarding alleen bij een verse installatie (of na een reset). */
export function shouldShowOnboarding(data) {
  return data?.preferences?.onboardingDone !== true;
}

export function completeOnboarding(data) {
  data.preferences ??= {};
  data.preferences.onboardingDone = true;
  return data;
}

export function onboardingView(data, esc) {
  if (!shouldShowOnboarding(data)) return "";
  return `<div class="onboarding" style="backdrop-filter:none" role="dialog" aria-modal="true" aria-label="Welkom bij The Council">
  <div class="onboarding-card">
    <div class="onboarding-head"><span class="logo">♛</span><div><b>THE COUNCIL</b><small>Welkom - je AI-team op één werkplek</small></div></div>
    <div class="onboarding-grid">${ONBOARDING_STEPS.map((s, i) => `<article class="onboarding-step">
      <span class="onboarding-icon">${esc(s.icon)}</span>
      <small>stap ${i + 1}</small>
      <h3>${esc(s.title)}</h3>
      <p>${esc(s.text)}</p>
      <button ${s.action ? `data-onboarding-go="${esc(s.action)}"` : `data-onboarding-finish`} class="${i === 0 ? "primary" : ""}">${esc(s.button)}</button>
    </article>`).join("")}</div>
    <div class="onboarding-foot"><button class="link-btn" data-onboarding-skip>Sla dit over</button><small>Je kan dit later altijd terugvinden in de nav.</small></div>
  </div>
</div>`;
}
