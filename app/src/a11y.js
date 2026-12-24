// Toegankelijkheid (werkorder 5, stap 2): pure helpers zonder DOM, zodat node:test ze kan testen.
// Eén plek die bepaalt wanneer Enter een bericht verstuurt (nooit tijdens IME-samenstelling)
// en hoe het actieve navigatie-item voor schermlezers gemarkeerd wordt.

/** Waar terwijl de gebruiker nog aan het typen is in een IME (Chinees, Japans, Koreaans, dictee)? */
export function isImeComposing(event) {
  if (!event) return false;
  return event.isComposing === true || event.keyCode === 229 || event.which === 229;
}

/**
 * Enter om te versturen of uit te voeren.
 * - `allowShift: false` (standaard): Shift+Enter maakt een nieuwe regel en verstuurt niet.
 * - `allowShift: true`: voor éénregelige velden zoals de commandopalet, waar Shift+Enter gewoon Enter is.
 * - Tijdens IME-samenstelling is het nooit een verstuur-Enter, ook niet met `keyCode` 229.
 */
export function isSubmitEnter(event, { allowShift = false } = {}) {
  if (!event || event.key !== "Enter") return false;
  if (isImeComposing(event)) return false;
  if (!allowShift && event.shiftKey) return false;
  return true;
}

/** `aria-current="page"` voor het actieve navigatie-item; lege string voor de rest. */
export function ariaCurrent(active) {
  return active ? ' aria-current="page"' : "";
}
