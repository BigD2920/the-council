// Gedeeld voortgangspaneel voor Duo en Council-ronde.
//
// Afspraak: `steps` is een lijst van { label, state }. State mag een van
// "wacht"|"bezig"|"klaar"|"fout"|"kritiek"|"voorzitter" zijn (Council-stijl)
// óf "todo"|"busy"|"done" (Duo-stijl); beide worden naar dezelfde CSS-klassen
// vertaald. `used` is een lijst van strings (AI's, bestanden, skills, browser,
// geheugen) die echt gebruikt zijn. `footer` is optionele tekst.
import { esc } from "./components.js";

const STEP_CLASS = {
  wacht: "st-wait", todo: "st-wait",
  bezig: "st-busy", busy: "st-busy",
  kritiek: "st-critic",
  voorzitter: "st-chair",
  klaar: "st-done", done: "st-done",
  fout: "st-error",
};

export function stepClass(state) {
  return STEP_CLASS[state] || "st-wait";
}

export function progressPanel({ steps = [], used = [], footer = "", title = "Voortgang", usedTitle = "Gebruikt in deze sessie" } = {}) {
  const stepItems = steps.map(s => `<li class="${stepClass(s.state)}">${esc(s.label)}</li>`).join("");
  const usedItems = used.map(u => `<li>${esc(u)}</li>`).join("");
  return `<aside class="progress-panel"><h3>${esc(title)}</h3><ol>${stepItems}</ol><h3>${esc(usedTitle)}</h3><ul>${usedItems}</ul>${footer ? `<p>${esc(footer)}</p>` : ""}</aside>`;
}
