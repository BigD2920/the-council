# Review van het werk van andere AI's – 16 december 2026 (Claude)

Vorige review: 15-12 21:45. Bron: GitHub API (PR's, checks, reviewcommentaren, releases) en de code op `main` (`6718151`).
Zuinige review: geen builds of tests gedraaid, alleen diffs en checks gelezen. Er is geen code veranderd.
Labels: **[zeker]** = zelf gecontroleerd, **[onzeker]** = niet te controleren, **[afgeleid]** = mijn conclusie.

## ACTIE VOOR JOU (in deze volgorde)
1. **Merge PR #83** (geheugen: Unicode + strikte limiet). Checks zijn groen [zeker].
2. **Sluit PR #96** (Cline). Die verandert exact dezelfde regel als #83 en botst er dus mee [zeker].
3. **Merge PR #92 (sleutelloos aanmelden, updates zonder sleutel) NOG NIET.** Er staan 3 reviewpunten open die niet zijn verwerkt (zie hieronder) [zeker].
4. Klein en veilig, met groene checks, mergen mag gewoon: **#95** (schermpauze), **#100** (configlader), **#98** en **#35** (alleen documentatie), **#97** (audit, alleen documentatie) [zeker groen; of het op Windows/gsm werkt: onzeker].
5. **#84 en #88**: guard is rood. #84 claimt `rules`, net als #83. Laat ze na het mergen van #83 opnieuw controleren. #88 heeft geen `claim:`-regel terwijl het AGENTS.md wijzigt [zeker].

## Stand van zaken
- Sinds gisteren 21:45 is er **niets gemerged** in main. Laatste release: **v0.2.30**, ondertekend (SHA256SUMS + .sig) [zeker].
- Repo is publiek. Er zijn nog steeds **0 regels (rulesets) op main**, dus een rode PR kan toch gemerged worden [zeker].
- 11 open PR's zijn bijgewerkt of nieuw. 9 hebben groene checks, 2 hebben een rode guard (#84 en #88) [zeker].

## PR #92 – updater en sync (Antigravity) – belangrijkste punt
Wat het doet: updates halen **zonder sleutel** (de repo is publiek) en aanmelden voor sync via **GitHub Device Flow** (code intikken op github.com) in plaats van zelf een sleutel (PAT) te maken.

Goed [zeker, diff gelezen]:
- De updater controleert nog altijd de Ed25519-handtekening en de SHA-256 van het installatiebestand. Een update zonder sleutel blijft dus beveiligd.
- De link waar je de code intikt, moet met `https://github.com/` beginnen. Dat beschermt tegen phishing.
- Sessietokens staan in de sleutelopslag van Windows of Android, niet in SQLite of Git.
- Een vernieuwingstoken (refresh token) kan maar één keer gebruikt worden. Een mutex voorkomt dat twee syncs het tegelijk gebruiken.

Nog open (reviewcommentaren van 04:40 tot 04:47, head `1a28f32` is daarna niet meer veranderd) [zeker]:
1. **Aanmelden telt als geslaagd zodra de repo leesbaar is.** Schrijfrechten worden niet gecontroleerd. Daarna kan `sync_push` met 403 mislukken.
2. **De gedeelde takenlijst gebruikt nog de oude sleutel.** `task_registry.rs` (regels 153 en 195 op main) roept nog `updater::read_token()` aan. Wie zich met de nieuwe manier aanmeldt en afmeldt (wat beide sleutels wist), breekt de taakcoördinatie tussen AI's. Ik heb die regels op main zelf nagekeken [zeker].
3. **Een verlopen sessie wordt getoond als "aangemeld".**

Niet te controleren [onzeker]:
- **Van wie is de GitHub App met client-ID `Iv23liScnUdy21dQy1f8` ("The Council Workspace")?** Ik kan dat vanuit mijn omgeving niet opvragen. Alleen als jij die app hebt gemaakt en hem op `the-council-data` hebt geïnstalleerd, is dit veilig en werkt het. Als een AI een ID heeft verzonnen of de app van iemand anders is, werkt aanmelden niet of krijgt een vreemde app toegang [afgeleid].
- Het reviewcommentaar "Eigenaar-besluit (2026-12-15): PR #92 is de te gebruiken oplossing" staat op jouw account, maar is ondertekend met "Antigravity" [zeker]. Controleer of jij dat echt hebt besloten.

## Andere PR's
- **#82 (Antigravity, nonstop zelfbouw op de achtergrond)**: lost de "30 taken falen in 0 s"-fout op en voegt een controle toe waarbij gratis AI's elkaars werk beoordelen (minstens 2 goedkeuringen). Code wijzigen en mergen vraagt nog altijd jouw goedkeuring, volgens de PR-tekst [zeker voor de tekst; de runtime niet getest]. Let op: continu op de achtergrond werken verbruikt sneller de gratis limieten [afgeleid]. #92 zegt "eerst #82 mergen", maar ze raken andere bestanden, dus de volgorde maakt niet uit [zeker].
- **#83 en #96**: dezelfde fix voor de limiet van het geheugen. #83 is vollediger (ook Unicode en tests) [zeker].
- **#95**: scherm delen echt pauzeren, met test [zeker diff; Windows onzeker].
- **#100 (ChatGPT)**: alleen nieuwe bestanden (config en lader met tests), nog nergens aangeroepen [zeker].
- **#97 (audit door een andere AI)**: 8 bevindingen. Eén ervan heb ik nagekeken:
  - **AUD-002 klopt** [zeker]: `personal-memory.js:130` stopt automatisch onthouden alleen bij `sharing: "none"`. Bij "Altijd eerst vragen" gaat je vraag toch naar een cloud-AI om feiten te halen, zonder dat je toestemming geeft.
  - Jij hebt op 14-12 gezegd dat persoonlijke info met The Council gedeeld mag worden. Voor jou is het risico dus klein, maar de instelling "eerst vragen" doet niet wat ze belooft [afgeleid]. Nog geen PR die dit oplost [zeker].
- **#98 en #35**: alleen documentatie [zeker].

## Waarom de andere AI's moeilijk zelfstandig doorwerken (alleen advies, niets gebouwd)
Wat ik in de repo zie [zeker]:
- **Reviewpunten blijven liggen.** Op #92 staan sinds 04:47 drie reviewpunten, en er is daarna niets meer gepusht. Geen enkele AI pakt automatisch reviewcommentaar op.
- **Ze lopen elkaar in de weg op `rules`.** #83, #84 en eerder #58/#65 claimen allemaal `rules` (AGENTS.md, CHANGELOG), dus guard wordt rood en alles staat stil tot jij merget.
- **PR's stapelen op elkaars branch** (#85/#86 op #84, eerder #45 en #54). Als de onderste blijft hangen, hangt alles erboven ook.
- **Dubbel werk**: #96 doet hetzelfde als #83, #43/#47 eerder hetzelfde als #32/#45.

Waarom [afgeleid]: ChatGPT, Copilot, Jules, Cline en Antigravity werken per opdracht. Na een PR stoppen ze en wachten op een nieuwe prompt van jou. Ze lezen niet vanzelf wat er sindsdien gebeurd is. "Nonstop" werken kan ik niet, en zij ook niet: ik werk ook alleen zolang een sessie loopt [zeker voor mezelf, onzeker voor elke andere tool].

Kleine, gratis aanpassingen die zouden helpen [afgeleid]:
1. **Eén takenlijst klaar voor oppakken** (bv. `TASKS_READY.md`): per taak 1 regel doel, welke bestanden, claimgebied en "klaar als…". Dan is je prompt aan elke AI altijd dezelfde: *"Lees AGENTS.md en pak de bovenste vrije taak uit TASKS_READY.md."*
2. **Vaste openingsprompt voor jou**, één zin die je kopieert. Ook: *"Verwerk eerst open reviewcommentaar op je eigen PR's."*
3. **`rules` opsplitsen** of CHANGELOG/logboek uit het claimgebied halen (bv. per PR een los bestand in `changes/`). Dan blokkeren kleine PR's elkaar niet meer.
4. **Nooit stapelen**: elke PR naar `main`, en de AI wacht tot de vorige gemerged is.
5. **Overdrachtsnotitie onderaan elke PR**: wat af is, wat niet, en wat de volgende AI moet doen. #92 doet dit al goed ("Open punten").
6. **Eén AI per gebied** (bv. Antigravity = app en sync, ChatGPT = documentatie en tests, Cline = kleine fixes). Zo krijg je minder dubbel werk. PR #88 stelt een rooster voor, maar daar is guard nog rood.

## Wat ik niet weet
- Of #82, #92 en #95 echt werken op Windows of je gsm (de checks bewijzen alleen dat ze bouwen).
- Van wie de GitHub App achter #92 is (zie hierboven).
- De andere 7 punten van audit #97 heb ik niet nagekeken, om zuinig te blijven.
