// Chat UX helpers: slim naar beneden scrollen (↓-pijl) en direct vanuit Chat
// opdrachten als echte zelfwerk-taak (plan -> code -> PR) naar The Council sturen.

/** Controleert of de scrollcontainer dicht genoeg bij de onderkant zit (binnen threshold px). */
export function isNearBottom(el, threshold = 48) {
  if (!el) return true;
  const remaining = (el.scrollHeight || 0) - (el.scrollTop || 0) - (el.clientHeight || 0);
  return remaining <= threshold;
}

/** Toont de ↓-knop zodra het gesprek omhoog gescrold is (> threshold px vanaf onderkant). */
export function shouldShowScrollDown(el, threshold = 48) {
  if (!el) return false;
  const scrollable = (el.scrollHeight || 0) - (el.clientHeight || 0) > threshold;
  return scrollable && !isNearBottom(el, threshold);
}

/**
 * Herkent of een chatbericht expliciet als zelfwerk-opdracht bedoeld is
 * (via de Zelfbouw-schakelaar in Chat óf via prefix `/bouw`, `/taak`, `/selfwork`, `/zelfbouw`, `/verbeter`, `/pr`).
 */
export function parseChatSelfWorkIntent(text, selfWorkMode = false) {
  const raw = String(text || "").trim();
  if (!raw) return { asSelfWork: false, taskText: "" };
  const prefixMatch = raw.match(/^\/(bouw|taak|selfwork|zelfbouw|verbeter|pr)\s+([\s\S]+)$/i);
  if (prefixMatch) {
    return { asSelfWork: true, taskText: prefixMatch[2].trim() };
  }
  if (selfWorkMode) {
    return { asSelfWork: true, taskText: raw };
  }
  return { asSelfWork: false, taskText: raw };
}

const SELFWORK_NATURAL_RE = /\b(werk\s+aan\s+jezelf|verbeter\s+jezelf|bouw\s+(?:in|voor)\s+(?:the\s+)?council|pas\s+(?:de\s+)?(?:repo|code|app)\s+aan|maak\s+een\s+pr\s+(?:voor|om)|open\s+een\s+pr\s+(?:voor|om)|voeg\s+.{3,80}\s+toe\s+aan\s+(?:the\s+)?(?:council|de\s+app|de\s+repo))\b/i;

/**
 * Herkent natuurlijke taal in Chat waarmee de eigenaar vraagt om The Council zelf te verbeteren
 * (zonder gewone chatvragen te kapen — bedoeld als 1-klik voorstel of snelle doorstuurhulp).
 */
export function detectSelfWorkSuggestion(text) {
  const raw = String(text || "").trim();
  if (!raw || raw.startsWith("/")) return { suggested: false, reason: "", taskText: "" };
  const m = raw.match(SELFWORK_NATURAL_RE);
  if (!m) return { suggested: false, reason: "", taskText: "" };
  return {
    suggested: true,
    reason: `Klinkt als een zelfbouw-opdracht ("${m[1]}").`,
    taskText: raw.slice(0, 8000),
  };
}

/** Korte Nederlandse bevestiging in Chat wanneer een zelfwerk-taak in de achtergrond-wachtrij is gezet. */
export function formatSelfWorkChatNotice(task) {
  const title = String(task?.text || "").split("\n")[0].trim().slice(0, 120) || "Zelfbouw-opdracht";
  return `🛠️ Zelfbouw-taak in achtergrond-wachtrij gezet: "${title}". The Council maakt nu eerst een veilig plan in de achtergrond; code wordt pas gewijzigd na jouw goedkeuring bij Zelf verbeteren / Doorlopende takenrij.`;
}
