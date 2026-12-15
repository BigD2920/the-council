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
 * (via de Zelfbouw-schakelaar in Chat óf via prefix `/bouw` / `/taak`).
 */
export function parseChatSelfWorkIntent(text, selfWorkMode = false) {
  const raw = String(text || "").trim();
  if (!raw) return { asSelfWork: false, taskText: "" };
  const prefixMatch = raw.match(/^\/(bouw|taak|selfwork)\s+([\s\S]+)$/i);
  if (prefixMatch) {
    return { asSelfWork: true, taskText: prefixMatch[2].trim() };
  }
  if (selfWorkMode) {
    return { asSelfWork: true, taskText: raw };
  }
  return { asSelfWork: false, taskText: raw };
}
