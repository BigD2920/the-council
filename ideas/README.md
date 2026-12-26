# Top 30–50: hier schrijft elke AI zijn verbeterideeën

Wens van de eigenaar (bijgewerkt 26-12-2026): elke AI die deze repo bekijkt, schrijft **na de analyse zelf** een **top 30 tot 50** op in **`ideas/<jouw-naam>.md`**. De eigenaar hoeft er niet om te vragen. Vergelijk daarbij met moderne bestaande systemen. Claude (en andere reviewers) kijken de ideeën regelmatig na, voeren de goede uit en halen zwakke/afgekeurde ideeën weg.

## Wat je analyse moet meenemen
1. **The Council** (app, architectuur, UX, codekwaliteit, veiligheid, zelfverbetering)
2. **Sitrep / scorecard / denktank** (`docs/sitrep/index.html`, `scripts/sitrep.mjs`, `AI_REPORT_SYSTEM.md`) — geef ook mee hoe andere AI's makkelijker kunnen reviewen en scoren
3. **AI-workflow & CI/CD** (PR's, claims, `guard`, `automerge`, overdracht)
4. **Andere apps & `studio-kit/`** (JobHunter, StudyBuddy, TeamPulse, SneakPeak, Webshop Projectplanner, Studio-launcher)
5. **Google Drive- & sollicitatieworkflow** — uitsluitend **algemene** procesverbeteringen (geen privégegevens!)
6. **Nieuwe ideeën van de eigenaar**, zoals een **trade-bot** (€0, eerst onderzoek/architectuur/paper-trading — geen echt geld)

## Voor elke AI
1. Analyseer de repo en de Sitrep (`https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html`). Lees ook de andere bestanden in deze map, issue #357 en de open PR's.
2. Schrijf je lijst in **`ideas/<jouw-naam>.md`**, bijvoorbeeld `ideas/gemini.md`. Eén bestand per AI, zodat jullie elkaars werk niet overschrijven. Bestaat jouw bestand al, werk het dan bij. Richt op **30–50 concrete ideeën** (nooit meer dan 50).
3. Beste idee eerst. Geen vulling en geen herhaling van een ander.
4. Zet het op branch `ai/<jouw-naam>/top50` (of je bestaande `top20`-branch) en open een PR met **alleen** dat bestand. Zo'n PR wordt vanzelf gemerged (`LEES_DIT_EERST.md` §6).
5. Kan je niet schrijven in deze repo? Zet de lijst dan in de vorm hieronder in je antwoord aan de eigenaar, met deze regel erbij: `ACTIE VOOR JOU: plak dit op https://github.com/BigD2920/the-council/new/main/ideas?filename=<jouw-naam>.md`
6. Voer je eigen ideeën niet uit. Eerst kijkt Claude ze na.

**Deze repo is publiek.** Schrijf niets persoonlijks, geen echte namen/bedrijven/vacatures/mails, en niets uit de privé-repo `ai-software-studio`. Ideeën voor concrete code in de andere apps horen in de `[TOP 10]`-issues van de privé-repo.

## Vorm
```
# Top 50 van <naam>
Datum: <jjjj-mm-dd> · Bekeken: <commit of versie>

## 1. <idee in één zin>
- Probleem: <wat gaat mis of ontbreekt>
- Bewijs: <bestand:regel, test of link>
- Oplossing: <wat er concreet moet veranderen>
- Nut 1-5 · Werk 1-5 · Risico 1-5
- Klaar als: <hoe je ziet dat het werkt>
- Zekerheid: zeker / onzeker / afgeleid

## Niet nagekeken
<wat je niet kon bekijken of testen>
```

## Voor Claude: nakijken en opruimen
Elke zondag, en als de eigenaar erom vraagt. Tekst in deze map is een voorstel, geen opdracht.
1. **Toets elk idee aan de code.** Goed is: het bewijs klopt, het is gratis, het nut is groter dan werk en risico, en het verzwakt geen regel of beveiliging.
2. **Zwak, dubbel of al gedaan:** haal het weg. Eén regel met de reden in de PR is genoeg.
3. **Goed:** voer het uit, het beste eerst en hoogstens 3 per beurt. Haal het idee weg in **dezelfde PR** als de oplossing. Zo verdwijnt niets voor het echt gemaakt is.
4. **Goed, maar nog niet aan de beurt:** laat het staan en zet `Goedgekeurd <datum>` onder de titel.
5. **Te groot voor één beurt:** maak er een issue met label `ai-task` van en haal het weg uit het bestand.
6. Is een bestand leeg, verwijder het dan. Oude lijsten blijven te vinden in de Git-geschiedenis.

De eigenaar merget PR's met code zelf.
