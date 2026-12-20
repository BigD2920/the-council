# Plan: tien verbeteringen voor The Council

Stand: 20-12-2026. Opgesteld door Buffy, op verzoek van de eigenaar ("het moet strak zijn, mooier, duurder uitzien").
Alle tien voorstellen werken zonder betaalde diensten en zonder nieuwe sleutels (€0).

## Uitgangspunten

- Eén taak per PR, eigen branch `ai/<naam>/<taak>`, en alleen de eigenaar merget.
- Grote bestanden passen niet in de upload van Buffy: `app/src/main.js` (77 KB), `app/src/style.css` (70 KB), `app/src-tauri/src/lib.rs`, `CHANGELOG.md` (54 KB), `docs/sitrep/index.html`, `docs/sitrep/sitrep.json`. Buffy maakt daarom nieuwe, kleine modules plus tests en koppelt die waar mogelijk via `app/src/selfwork-takenrij.js` (15 KB, past nog wel).
- Wat Buffy niet kan, staat per voorstel als **eigenaar / andere AI**.
- Een groene check bewijst niet dat de app op Windows werkt. Elk voorstel eindigt daarom met een korte controle op een echte pc.

## Overzicht

| # | Voorstel | PR van Buffy | Groot bestand nodig? | Status |
|---|---|---|---|---|
| 6 | Foutkaarten in gewone taal | #232 | nee | open |
| 1 | Aandacht bovenaan | #233 (bouwt op #232) | nee | open |
| 9 | Tijdlijn en artefacten per taak | nog te maken | deels (paneel in `main.js`) | gepland |
| 5 | Werkstromen | nog te maken (deel a) | deels (`style.css` voor canvas) | gepland |
| 4 | "Ik heb je nodig"-kaart | nog te maken (deel a) | ja (`selfwork.rs`) | gepland |
| 2 | Teamweergave (collega's) | nog te maken | deels (`main.js`) | gepland |
| 3 | Taakbord met kolommen | nog te maken (deel a) | deels (`style.css`) | gepland |
| 7 | Startscherm vullen | nog te maken (deel a) | ja (`main.js`, `style.css`) | gepland |
| 10 | Melding als het team jou nodig heeft | nog te maken (deel a) | ja (Tauri-melding) | gepland |
| 8 | Vormgevingssysteem | stijlgids (docs) | ja (`style.css`) | gepland |

Voorgestelde volgorde: 6 en 1 (open), dan 9, 5a, 4a, 2, 3, 7, 10, en 8 als leidraad voor alle opmaak.

## Per voorstel

### 1. Aandacht bovenaan — PR #233
- **Doel:** bovenaan zien welke taken jouw hulp nodig hebben (goedkeuring, fout, overdracht), met de wachttijd erbij; de lijst sorteert die taken eerst.
- **Wat Buffy doet:** `app/src/task-attention.js` (indeling, sortering, telling, wachttijd, strook) en `app/tests/task-attention.test.js`; kleine koppeling in `app/src/selfwork-takenrij.js`.
- **Acceptatie:** strook toont "✋ N taken wachten op jou · 1 goedkeuring · 2 fouten" of een rustige regel; taken met aandacht staan voor bezig, wachtend, klaar; 6 tests groen.
- **Eigenaar / andere AI:** dezelfde telling ook in de zijbalk of kopbalk (`main.js`, `style.css`).

### 2. Teamweergave: het team als collega's
- **Deel a (Buffy):** `app/src/team-view.js`. Pure functie die per lopende taak het team bepaalt: Voorzitter, Criticus, Verkenner, Bouwer, Tester. Elke rol krijgt een icoon, een status in gewone woorden ("Criticus leest de wijziging") en de laatste stap. De rolvolgorde komt uit `docs/specs/SPECIAL_FORCES_UI.md`; de taakfase uit `app/src/task-progress.js`. Test: `app/tests/team-view.test.js`.
- **Deel b (eigenaar / andere AI):** het blok op de taakkaart of in een taakdetail plaatsen en mooi maken (`selfwork-takenrij.js` klein kan Buffy; `main.js` en `style.css` niet).
- **Acceptatie:** bij een lopende taak zie je minstens twee rollen met status; een taak zonder teamgegevens toont niets.

### 3. Taakbord met kolommen
- **Deel a (Buffy):** `app/src/task-board.js`: `boardColumn(taak)` met de kolommen Wachtrij, Bezig, Wacht op jou, Review, Klaar; tellers per kolom; volgorde binnen een kolom gelijk aan nu. Test: `app/tests/task-board.test.js`.
- **Deel b (Buffy, klein):** de kolommen in `selfwork-takenrij.js` tonen als raster met inline stijl (bestaande klassen). **Let op:** zonder `style.css` blijft dit eenvoudig; de mooie versie (kaarten, slepen, hover) vraagt een blok in `style.css` en een omschakelaar in `main.js` → eigenaar / andere AI.
- **Acceptatie:** elke taak staat in precies één kolom; tellers kloppen; op smalle schermen vallen de kolommen onder elkaar.

### 4. "Ik heb je nodig"-kaart
- **Deel a (Buffy):** `app/src/input-card.js`: bouwt één kaart met de vraag in één zin, maximaal 3 antwoordknoppen, "Zo is het goed", en bij een actie een korte preview ("Ik maak een PR in deze repo"). Een antwoord wordt als object teruggegeven; zonder antwoord gebeurt er niets. Test: `app/tests/input-card.test.js`.
- **Deel b (eigenaar / andere AI):** de kaart koppelen aan het echte moment waarop een taak stopt en op de eigenaar wacht (`app/src-tauri/src/selfwork.rs`, niet uploadbaar) en aan Prioriteit A1/A2 uit `docs/specs/PRO_ROADMAP.md` en opdracht #227.
- **Acceptatie:** kaart met 0–3 knoppen; lege of te lange vragen vallen veilig terug; antwoord is altijd één van de getoonde keuzes.

### 5. Werkstromen die je zelf maakt
- **Deel a (Buffy):** `app/src/workflows.js`: stappenmodel met vier soorten blokken (AI-rol, menselijke poort, controle, eindstap PR), twee sjablonen ("Zelfverbetering": plan → bouwen → testen → criticus → PR; "Idee uitwerken"), controle op fouten (lege stap, dubbele namen, geen eindstap, kring), voortgang per blok (klaar / bezig / wacht) en omzetten naar bestaande taken (`addTask`). Test: `app/tests/workflows.test.js`.
- **Deel b (Buffy, klein):** het gekozen sjabloon als taken in de wachtrij zetten vanuit de takenrij (`selfwork-takenrij.js`).
- **Deel c (eigenaar / andere AI):** het echte canvas met verbonden blokken, slepen en live kleuren (`main.js`, `style.css`) en de live koppeling met `processTasks`.
- **Acceptatie:** sjabloon geeft de juiste stappen op volgorde; een kring of ontbrekende eindstap geeft een duidelijke melding; voortgang klopt met de taakstatus.

### 6. Foutkaarten in gewone taal — PR #232
- **Doel:** geen lange rode fouttekst meer. Eén icoon, één zin over wat er misging, één zin over wat jij kan doen, één primaire knop, en de technische details ingeklapt.
- **Wat Buffy doet:** `app/src/error-card.js` (herkent tijdslimiet, GitHub niet aangemeld, geen schrijfrechten, Git/AI ontbreekt, geen verbinding, anders "Er ging iets mis"), `app/tests/error-card.test.js` (5 tests), kleine koppeling in `app/src/selfwork-takenrij.js`.
- **Acceptatie:** precies één primaire knop per kaart; `data-task-retry` blijft werken; ruwe fout alleen onder "Technische details", ge-escaped.
- **Vervolg:** dezelfde kaart gebruiken in de overdrachtskaart (`overdracht`) en een eigen kleur in `style.css` → eigenaar / andere AI.

### 7. Het scherm vullen met een echt overzicht
- **Deel a (Buffy):** `app/src/home-summary.js`: pure samenvatting voor het startscherm (taken bezig, wachten op jou, vandaag klaar, teamscore) plus lege staten met korte uitleg en één knop. Test: `app/tests/home-summary.test.js`.
- **Deel b (eigenaar / andere AI):** de kaarten en de twee kolommen op het hoofdscherm plaatsen (`main.js`, `style.css`).
- **Acceptatie:** geen leeg vlak zonder uitleg; getallen komen alleen uit echte taakgegevens (nooit verzonnen).

### 8. Duidelijker vormgevingssysteem
- **Buffy:** `docs/UI_STIJLGIDS.md` met de afspraken: vaste tussenruimtes (8/16/24), één lettertype, zachte randen, dunne lijnen, één accentkleur voor acties, knoppen met rangorde (één primaire knop per kaart), rustige beweging (statuspulse en voortgang), licht en donker thema.
- **Eigenaar / andere AI:** de afspraken doorvoeren in `app/src/style.css` in twee kleine PR's: (a) kleuren, maten en randen; (b) knoppen, kaarten en de taaklijst. `style.css` is 70 KB en past niet in mijn upload.
- **Acceptatie:** elke kaart heeft hooguit één primaire knop; geen platte grijze knoppen meer; alle thema's blijven leesbaar.

### 9. Tijdlijn en artefacten per taak
- **Deel a (Buffy):** `app/src/task-timeline.js`: maakt uit de taakgegevens een nette tijdlijn (stap, wie, tijd, resultaat) en een lijst met stukken werk (plan, wijziging/aantal bestanden, PR-link, resultaat). Test: `app/tests/task-timeline.test.js`.
- **Deel b (Buffy, klein):** de tijdlijn in de taakrij tonen in plaats van losse blokken (`selfwork-takenrij.js`).
- **Deel c (eigenaar / andere AI):** het vaste artefactenpaneel rechts (`main.js`, `style.css`).
- **Acceptatie:** elke stap komt uit echte gegevens; geen verzonnen tijden of resultaten; lege tijdlijn toont niets.

### 10. Melding als het team jou nodig heeft
- **Deel a (Buffy):** `app/src/attention-notify.js`: berekent het aantal taken dat op jou wacht en maakt de titel en tekst van de melding ("Criticus wacht op je antwoord"), met instelling "aan/uit" en "geluid aan/uit" (geluid standaard uit). Test: `app/tests/attention-notify.test.js`.
- **Deel b (eigenaar / andere AI):** de echte Windows-melding en het bolletje bij het venster (`app/src-tauri/src/notify.rs`, `lib.rs`, `main.js`).
- **Acceptatie:** nooit meer dan één melding per taak per minuut; niets sturen als de eigenaar niet op de hoogte wil worden gehouden.

## Wat al klaar staat (20-12-2026)

- **#232** — foutkaarten (voorstel 6): open, wacht op de eigenaar.
- **#233** — aandacht bovenaan (voorstel 1): open, bouwt voort op #232 (eerst #232 mergen).
- **Dit document** — het plan voor de overige acht.
- **#225** — de meetlat (roadmap stap 2): open, wacht op review.

## Volgende PR's van Buffy (zonder grote bestanden)

1. Voorstel 9: `app/src/task-timeline.js` + tests + kleine koppeling in de taakrij.
2. Voorstel 5a: `app/src/workflows.js` + tests + sjablonen als taken.
3. Voorstel 4a: `app/src/input-card.js` + tests.
4. Voorstel 10a: `app/src/attention-notify.js` + tests.
5. Voorstel 2a: `app/src/team-view.js` + tests.
6. Voorstel 8: `docs/UI_STIJLGIDS.md`.
