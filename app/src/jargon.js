// Tooltips voor Nederlands vakjargon in de interface (P1-4).
// Eén plek voor de uitleg, zodat elk scherm dezelfde woorden gebruikt.
import { esc } from "./ui/components.js";

export const JARGON_TIPS = {
  bank: "Reservebank: leden die je even niet actief inzet. Ze staan klaar om automatisch in te vallen als een actief lid uitvalt of op zijn limiet zit.",
  rotatie: "Rotatie: bij elke raadsronde komen andere leden uit je 20 zetels aan de beurt, zodat alle gratis modellen eerlijk meedoen.",
  veto: "Veto: een lid of aanbieder dat jij blokkeert. Een geveto'd lid krijgt geen zetel en doet niet mee aan de raad tot je het veto opheft.",
  selfwork: "Zelfwerk: The Council werkt stap voor stap aan zijn eigen code. Eerst een plan, na jouw goedkeuring een eigen branch en pull request; jij merget altijd zelf.",
};

const normalise = key => String(key ?? "").trim().toLowerCase();

/** Uitleg als platte tekst (voor title-attributen op knoppen), of "" voor een onbekende term. */
export function jargonText(key) {
  return JARGON_TIPS[normalise(key)] || "";
}

/** Inline jargonterm met zichtbare tooltip bij muis erover of toetsenbordfocus. */
export function jargonTip(key, label) {
  const term = normalise(key);
  const tip = JARGON_TIPS[term];
  if (!tip) return esc(label);
  return `<span class="jargon" tabindex="0" role="note" data-jargon="${esc(term)}" data-tip="${esc(tip)}" aria-label="${esc(`${label}: ${tip}`)}">${esc(label)}</span>`;
}
