# Studio-standaard (checklist)

Elke studio-app en The Council voldoet hieraan. `node scripts/studio-kit-check.mjs <app>` controleert de punten met ✔.

- ✔ Interface in het Nederlands (`<html lang="nl">`).
- ✔ Versienummer altijd zichtbaar rechtsboven (`[data-sk=version]`, vorm `v1.2.3`).
- ✔ Updateknop naast het versienummer (`[data-sk=update]`).
- ✔ Licht/donker-knop (`[data-sk=mode]`).
- ✔ Eén ⚙-knop (`[data-sk=gear]`) met alle extra opties; geen losse knoppen die het scherm vullen.
- ✔ Themakiezer met minstens 30 kleurthema's (pakket van The Council).
- ✔ Geen horizontaal scrollen op 390 px breed, ook niet met open menu; code loopt door op de volgende regel.
- ✔ Geen JavaScript-fouten bij het laden.
- Werkt op pc, tablet en gsm; knoppen hebben een `aria-label`.
- Geen persoonlijke gegevens of geheimen in de kit.
