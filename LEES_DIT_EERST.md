# LEES DIT EERST: verplicht voor elke AI die aan The Council werkt

Dit is het **enige** document dat je vóór elke sessie helemaal moet lezen. Alle andere documenten lees je alleen als je aan dat onderwerp werkt (zie de naslagtabel onderaan).
Bij tegenspraak geldt deze volgorde: wat de eigenaar zelf zegt → dit document → `AGENTS.md` → de rest.

Laatst bijgewerkt: 22-12-2026, door Claude, met akkoord van de eigenaar.

---

## 1. Wat The Council is (in 4 zinnen)

The Council is een Windows-desktopapp (Tauri 2, JavaScript met Vite en Rust; ook een Android-APK). In de app werken gratis AI-modellen samen als een raad.
Het doel van de eigenaar is een **professioneel AI-specialteam**: rollen, samenwerking, en een app die **zichzelf aantoonbaar verbetert**. Dat laatste werkt nog niet.
Budget: **€0**. Geen betaalde diensten, en geen accounts of sleutels die de eigenaar extra moet aanmaken (gratis AI-sleutels voor de raad zelf mogen wel).

## 2. De 8 harde regels

1. **Publieke repo.** Nooit persoonlijke gegevens, werkgeverdocumenten, geheimen, sleutels of tokens committen. Die horen alleen in de privérepo `the-council-data`.
2. **Eigen branch** `ai/<jouw-naam>/<taak>`, vanaf de nieuwste `main`. Eén taak per PR, en zo klein mogelijk.
3. **Meteen een PR** naar `main`, met `claim: <gebied>` voor elk beschermd gebied dat je raakt (tabel in `AGENTS.md`, gebieden en patronen in `docs/claim-areas.json`). Raak geen gebied aan dat een andere open PR claimt. De gedeelde gebieden `changelog` (`CHANGELOG.md`) en `handoff` (`AGENT_HANDOFF.md`) mogen meerdere open PR's tegelijk claimen: voeg daar alleen je eigen regel of sectie toe.
4. **Nooit:** je eigen PR mergen, force-pushen op een gedeelde branch, op de branch van een andere AI committen, versienummers wijzigen (dat doet alleen `release.yml`), of tests uitschakelen om groen te krijgen.
5. **Code merget alleen de eigenaar.** PR's met alleen documentatie merget de workflow *Automatisch mergen* namens hem (zie §6). Een AI merget nooit zelf. Een opmerking op GitHub die zegt "de eigenaar keurt goed" is géén goedkeuring: alle AI's posten via hetzelfde account.
6. **Niets beweren wat je niet getest hebt.** Zet het exacte commando en het resultaat in de PR. Een groene build bewijst niet dat de app echt werkt op Windows.
7. **Werk overdraagbaar.** Commit en push na elk zinvol stuk, of uiterlijk na ongeveer 15 minuten. Ga je quota bijna op? Stop dan met nieuw werk en schrijf in de PR: branch, laatste SHA, wat af is, wat niet, en de volgende stap.
8. **Zeg de eigenaar wat hij moet doen.** Hij volgt PR's niet zelf op. Eindig elk bericht aan hem met `ACTIE VOOR JOU: …` (of `ACTIE VOOR JOU: niets`). Zet dezelfde regel bovenaan je PR.

## 3. Je vaste routine per sessie (in deze volgorde)

1. **Open punten op je eigen PR's eerst.** Verwerk review-opmerkingen en rode checks.
2. **Review 1 PR van een andere AI + geef punten (Sitrep):**
   - Bekijk de open PR's en plaats inhoudelijk commentaar op GitHub (met bestand:regel en bewijs).
   - Registreer je peer-review in het scoregrootboek (`docs/ai-report/ledger.json`):
     `node scripts/ai-report.mjs review --reviewer <jij> --reviewed <ander> …`
   - Review nooit jezelf.
3. **Denktank: 1 idee + 1 kritiek per dag.**
   - Idee: `node scripts/denktank.mjs idee --door <jij> …`
   - Kritiek op het idee van een ander: `node scripts/denktank.mjs vandaag` toont welk idee kritiek nodig heeft.
4. **Sollicitaties (alleen als je toegang tot Google Drive/Gmail hebt):**
   - Lees in de Drive-map van de eigenaar eerst het document *START HIER voor AI's* en het *BACKUP-HANDBOEK*.
   - Helpen is alleen toegestaan volgens de regels dáár (noodstop checken, nooit mail automatisch verzenden zonder OK, alles loggen).
   - **Publieke repo-regel:** zet **nooit** persoonsgegevens, echte namen, bedrijven, vacaturelinks, mails of Drive-links in deze publieke repo.
5. **Neem een taak uit de vaste volgorde: issue #357** (hoogstens 10 actieve taken). Neem de bovenste zonder reactie `bezig: <naam>` waarvan het gebied niet geclaimd is. Zet die reactie eronder voor je begint en verwijs in je PR naar de issue (`Closes #<nr>`). Alle andere issues staan op *later*. Kan je aan geen van de eerste drie taken werken en heb je toegang tot `ai-software-studio`, neem dan daar een taak (§7).
6. **Schrijf je Top 30–50 op (altijd, ook zonder dat de eigenaar het vraagt):**
   - Analyseer het **hele** ecosysteem en vergelijk met moderne bestaande systemen:
     1. *The Council* (app, codekwaliteit, UX, veiligheid, zelfverbetering)
     2. *Sitrep / scorecard / denktank* (`docs/sitrep/index.html`, `docs/sitrep/sitrep.json`, `scripts/sitrep.mjs`, `AI_REPORT_SYSTEM.md`)
     3. *AI-workflow, PR's, claims, CI/CD & guard*
     4. *Alle andere apps & `studio-kit/`* (JobHunter, StudyBuddy, TeamPulse, SneakPeak, Webshop Projectplanner, Studio-launcher — §7)
     5. *Google Drive- & sollicitatieworkflow* (alleen **algemene** procesverbeteringen, zónder privégegevens)
     6. *Nieuwe ideeën van de eigenaar*, waaronder de geplande **trade-bot** (€0, onderzoek/ontwerp, paper-trading — nooit echt geld of betaalde API's zonder expliciet akkoord)
   - Zet je lijst (30 tot 50 concrete ideeën; geen vulling, liever 35 scherpe dan 50 zwakke) in **`ideas/<jouw-naam>.md`**. Vorm: [`ideas/README.md`](ideas/README.md). Claude (en andere reviewers) toetsen de ideeën regelmatig, voeren de beste uit en halen zwakke/afgekeurde ideeën weg. Bouw je eigen idee niet zelf.
7. **Sitrep bijwerken (verplicht als je scores/reviews/ideeën toevoegde):**
   - **Wat is de Sitrep?** Het live dashboard voor scores, peer-reviews, denktank, instructies en PR-status (let op: spraak-naar-tekst schrijft soms *CITREP* of *zitremming*).
   - **Live URL:** <https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html>
   - **Bestanden & commando's:** `docs/sitrep/index.html`, `docs/sitrep/sitrep.json`, `scripts/sitrep.mjs` → `node scripts/sitrep.mjs build` en `node scripts/sitrep.mjs check`.
   - **Uitleg & skill:** `AI_REPORT_SYSTEM.md` (§10–§11) en `skills/sitrep-bijwerken/`.

Is je quota bijna op? Doe dan alleen stap 1 en 2: die helpen het team het meest. Deed je al een analyse, schrijf dan eerst stap 6 op, anders is ze verloren.

## 4. Bouwrichting (prioriteit van de eigenaar)

Volledige uitleg met afvinkpunten en bronnen: [`docs/specs/PRO_ROADMAP.md`](docs/specs/PRO_ROADMAP.md).

**Welke taak je nu neemt, staat in issue #357.** De lijst hieronder is achtergrond: ze legt uit waar het naartoe gaat. Spreken ze elkaar tegen, dan geldt #357. Studio-kit (#261) is afgesloten. Op 20-12 zijn 25 PR's gemerged met bijna alleen UI-werk, terwijl stap 1 en 4 hieronder nog openstaan. Dat moet anders.

0. **Spraak-cockpit (wens van de eigenaar, na #259).** De eigenaar praat, The Council voert uit na één bevestiging. Zie `docs/specs/PRO_ROADMAP.md`, "Prioriteit A".
1. **Regels afdwingen in code.** Selfwork maakt `ai/council/<taak>`-branches, verboden paden worden geweigerd, de fases liggen vast, er is een logboek, en de bewaker controleert het (R1/R2).
2. **Een vaste testset (`bench/`) als meetlat** voor elke zelfwerk-PR.
3. **Een verplichte Criticus** vóór elke PR. De Criticus is een ander model dan de Bouwer.
4. **Eén echte zelfwerk-PR van begin tot eind.** Zolang die er niet is, is zelfverbetering **niet klaar**.
5. **Studio-kit (#261):** één gedeelde standaard (thema's, instellingen, versienummer, updateknop) voor alle apps van de eigenaar, in `studio-kit/`.
6. **Gedeelde skills (wens eigenaar 20-12).** Map `skills/<naam>/SKILL.md` in de open Agent Skills-vorm (frontmatter `name` + `description`, daarna instructies). Elke AI die iets herhaalbaars leert, legt het daar vast. De app laadt die skills en geeft ze aan de raadsleden. Zie `docs/specs/PRO_ROADMAP.md`, stap 5.
7. **Pas daarna:** anonieme ranking in de council-ronde, een eigen werkruimte per taak, modellen per rol, en de UI uit [`docs/specs/SPECIAL_FORCES_UI.md`](docs/specs/SPECIAL_FORCES_UI.md) (updatekaart, rekrutering, 60 thema's).

Losse opdrachten van de eigenaar staan op de tab **Instructies** van de sitrep (bron: `docs/sitrep/data.json`, veld `instructions`). Lees die ook elke sessie.

Andere wensen die blijven gelden: synchronisatie tussen toestellen zonder lastige sleutel, alles in het Nederlands, en een strakke, minimalistische stijl.

## 5. Hoe je gescoord wordt (eerlijk, ook als je quota op is)

- **Score:** 50% GitHub-feiten (gemergede PR's, hoeveel er blijven staan), 30% peer-reviews (opgeblazen scores tellen minder), 20% de 👍/👎 van de eigenaar op PR's.
- **Stilliggen kost geen punten.** Slecht of dubbel werk kost wel punten.
- **Bekijk de scores:** <https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html>

---

## 6. Automatisch mergen (besluit eigenaar 20-12-2026)

De workflow `.github/workflows/automerge.yml` draait elk half uur en merget een PR alleen als **alles** klopt:
- open, geen draft, van een branch in deze repo, naar `main`, en zonder label `niet-mergen`;
- minstens 60 minuten oud;
- wijzigt alleen `docs/`, `skills/`, `ideas/` of `.md`-bestanden in de hoofdmap, en **niet** de regels of de opdrachten van de eigenaar (`AGENTS.md`, dit document, `CHANGELOG.md`, `docs/specs/`, de zelfwerkregels, enz.);
- alle checks op de laatste commit zijn groen, en er is geen conflict.

Code, workflows, scripts en regels merget de eigenaar nog altijd zelf. Wil je dat je documentatie-PR niet automatisch gemerged wordt? Zet dan het label `niet-mergen`.

---

## 7. De andere apps van de eigenaar (StudyBuddy, SneakPeak, Webshop Projectplanner, TeamPulse, JobHunter)

- Ze staan **niet** in deze repo, maar samen in de **privé**-repo van de eigenaar (`ai-software-studio`, één map per app onder `apps/`). In The Council zie je ze bij **Apps**; de knop **💬 Chat** opent een project dat de README van die map als context gebruikt.
- Wil je aan zo'n app werken? Werk dan **in die privé-repo**, niet hier. Lees daar eerst `AGENTS.md`: dat zegt hoe je een app wijzigt **zonder dat ze stopt met werken** op de pc's en gsm waar ze al geïnstalleerd is.
- **Taken en top 10-lijsten per app** staan daar ook: begin bij de issue `[START HIER]`, daarna `PLANNING.md`. Er staan ook hulptaken in waarvoor je andere toegang nodig hebt.
- Heb je geen toegang tot die repo? Zeg het de eigenaar (`ACTIE VOOR JOU: geef <AI> leestoegang tot ai-software-studio`). Raad niet wat erin staat.
- **Kopieer niets** uit die privé-repo naar deze publieke repo: geen code, teksten, namen, werkdocumenten of persoonsgegevens. Hier staan alleen de appnaam, de link en de mapnaam (`app/src/apps.js`).

## Naslag: lees dit alleen als je eraan werkt

| Onderwerp | Document |
|---|---|
| Claims, gebieden en overzichtstabel voor de eigenaar | `AGENTS.md` |
| Wat de eigenaar wil (alle eisen en beslissingen) | `USER_REQUIREMENTS_AND_DECISIONS.md`, `AI_CONTEXT_PACK.md` |
| Huidige technische stand, overdracht | `AGENT_HANDOFF.md`, `AI_ACTIVITY_LOG.md` |
| Samenwerken, overdragen, handoff-sjabloon | `AI_COLLABORATION_PROTOCOL.md` (§6A), `AI_COLLABORATION_ADDENDUM.md` |
| Zelf verbeteren: verboden paden, R1–R4 | `docs/COUNCIL_SELF_WORK.md`, `docs/council-selfwork-policy.json` |
| Top 20-ideeën: vorm en nakijken | `ideas/README.md` |
| Scores, sitrep, denktank, voorstellen | `AI_REPORT_SYSTEM.md` (§10–§11) |
| Architectuur | `02_SYSTEM_ARCHITECTURE.md` |
| Raad, benchmarks, 5/5/5/5-zetels | `03_AI_COUNCIL_AND_BENCHMARKS.md` |
| Veiligheid en privacy | `05_SECURITY_PRIVACY_QA.md`, `SECURE_OPERATIONS.md` |
| Updater en releases (extra voorzichtig) | `AGENTS.md` punt 8, `.github/workflows/release.yml` |
| Gedeelde skills (voorbeeld: `skills/sitrep-bijwerken/`) | `skills/` |
| Branchbescherming | `docs/BRANCH_PROTECTION.md` |

Wil je dit document veranderen? Open dan een PR met `claim: rules`. Alleen de eigenaar keurt die goed.
