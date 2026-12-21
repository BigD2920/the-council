## Unreleased - Automerge bestendigen (werkorder 8, stap 1)
- `.github/workflows/automerge.yml`: `PROTECTED` beschermt nu alle root-`*.md` (regels, instructies en opdrachten van de eigenaar, inclusief `README.md`, `AI_CONTEXT_PACK.md`, `AI_COLLABORATION_ADDENDUM.md`, `AI_REPORT_SYSTEM.md`, `AI_TEAM_ROOM.md`), alle `skills/**`, `docs/sitrep/data.json`, `docs/claim-areas.json` en `docs/COORDINATION_PROTOCOL.md`. Regel- en workflowbestanden vallen buiten `ALLOWED`.
- De minimumleeftijd van 60 minuten wordt gemeten vanaf `updated_at` (laatste wijziging/push) in plaats van `created_at`, zodat een nieuwe push de klok opnieuw start.
- Nieuwe test `scripts/automerge-beleid.test.mjs` (7 tests): leest `ALLOWED`/`PROTECTED` uit de workflow en controleert gewone docs, alle beschermde paden, een docs-PR met één beschermd bestand en de leeftijdsberekening. Meegenomen in `scripts-tests.yml`.
## Unreleased - Parallelle live-visualisatie per specialist (P2-6)
- Specialistenteams tonen tijdens een ronde een live-overzicht: de vaste stappen (onafhankelijk antwoord, foutencontrole, eindoordeel) en per specialist een eigen baan met status (wacht, bezig, klaar, fout), huidige stap, tijd en laatste bericht.
- `specialist-teams.js`: `SPECIALIST_STEPS`, `createSpecialistRun`, `applySpecialistLive` en `specialistRunView`; `runSpecialistCollaboration` meldt gebeurtenissen via de optionele `onLive`-callback zonder het bestaande gedrag te veranderen. `council-chat.js` toont het overzicht in het activiteitenpaneel. Stijlen staan in `app/src/specialist-live.css` (gelinkt vanuit `index.html`).
- 6 nieuwe tests; 486/486 app-tests en de build slagen.

## Unreleased — één bron van waarheid voor claimgebieden
- Nieuw `docs/claim-areas.json`: alle beschermde claimgebieden, hun bestandspatronen en de vlag `gedeeld` op één plek. `scripts/guard-check.sh` leest dat bestand in plaats van een eigen lijst in de guard.
- Nieuw `scripts/claim-areas.mjs`: genereert de claimtabel in `AGENTS.md` (`--write`), controleert de pariteit (`--check`) en print de tabel.
- Gebied `memory` (personal-memory) wordt nu echt door de bewaker gecontroleerd; `rules` noemt ook `LEES_DIT_EERST.md`, `.github/workflows/automerge.yml`, de guardtest, de generator en het JSON-bestand.
- `CHANGELOG.md` en `AGENT_HANDOFF.md` zijn eigen, gedeelde gebieden (`claim: changelog`, `claim: handoff`): meerdere open PR's mogen ze tegelijk claimen (append-only), zodat een PR met `claim: rules` en een gewijzigde CHANGELOG geen andere PR meer blokkeert.
- `scripts/guard-check.test.mjs`: 5 tests erbij (pariteit, memory, changelog/handoff, rules-dekking, gedeelde claims vs. exclusieve conflicten).

## Unreleased - Terugrollen naar de vorige versie
- Updatekaart: knop "Terugrollen naar vorige versie" met bevestigingsdialoog, alleen op platforms waar de app zelf kan installeren.
- Nieuw Tauri-command `update_rollback`: kiest de nieuwste stabiele release onder de draaiende versie (concepten en pre-releases overslaan), controleert de Ed25519-handtekening en SHA-256, maakt een databaseback-up en gebruikt dezelfde stille installatie als bijwerken.
- `updates-ui.js`: `confirmRollback` en `rollbackUpdate` (zonder expliciet ja wordt niets geïnstalleerd). `updater.rs`: gedeelde `install_release`-helper, `list_releases`, `pick_rollback_release` met tests.
- 463/463 app-tests en de build slagen; de Rust-kant is lokaal niet gecompileerd (cargo ontbreekt) en wordt door de Windows-build gecontroleerd.

## Unreleased - Voice bereikbaar via de navigatie
- Voice staat nu als eigen pagina in de navigatie (en in de tabbalk), naast de bestaande chatknop. Zo is de spraakpagina met de lokale whisper-optie ook te openen als de chatknop niet reageert.
- De oude omleiding "Voice → Chat" is vervangen door de echte Voice-weergave.
- 442/442 app-tests en de build slagen.

## Unreleased — globale spraaktoets (PRO_ROADMAP A1, eerste stap)
- Nieuw: Ctrl+Shift+Spatie werkt vanuit heel Windows. Indrukken opent de spraakmodus in Chat en start de opname; loslaten stopt ze. De hoofdvenster komt daarvoor naar voren.
- De sneltoets is instelbaar in Instellingen (Ctrl+Shift+Space, Ctrl+Alt+V of Ctrl+Shift+V; alleen deze vaste combinaties zijn toegestaan).
- Bevestigingskaart in de spraakmodus: "Ik heb verstaan: … · Ik ga: …" met **Ja / Nee / Aanpassen**. Zonder Ja wordt er niets verstuurd of uitgevoerd.
- Lokale spraak-naar-tekst-kern (`app/src/local-stt.js`): microfoonsamples omzetten naar 16 kHz mono 16-bit WAV, whisper-uitvoer opschonen en de duur berekenen. Met tests (5).
- whisper.cpp is op deze Windows-pc getest: de engine draait lokaal en een Nederlandse testzin werd herkend (base-model, ±22 s voor 8 s audio op CPU).
- De app-kant: whisper-cli en het model worden één keer gedownload naar de app-map (met SHA-256-controle) en de Voice-pagina kan opnemen en lokaal transcriberen (`stt_prepare`/`stt_transcribe`). Alleen op Windows ingericht.
- 412/412 app-tests en de build slagen; de Rust-kant is lokaal niet gecompileerd (cargo ontbreekt) en wordt door de Windows-build gecontroleerd.

## Unreleased — gedeelde UI-componenten (design system, stap 1)
- Nieuw `app/src/ui/components.js`: Button, Card, Pill, Field, EmptyState en Section als kleine, geteste bouwstenen. Tekstvelden worden geëscaped; de slots `body`, `actions` en `extra` verwachten veilige HTML.
- Eén vaste knopstijl (`.btn` met varianten default/primary/reject/ghost/link) in `style.css`.
- Nieuw `app/tests/ui-components.test.js` (5 tests); 331/331 app-tests en de build slagen.
- Vervolg: de schermen stap voor stap op deze componenten overzetten; de roadmap staat in `docs/specs/KWALITEITSROADMAP.md`.

## Unreleased - kwaliteitsroadmap en eerste paginamodule
- Nieuw `docs/specs/KWALITEITSROADMAP.md`: de acht verbetervoorstellen (behalve prestatie en plugins) met status, aanpak en acceptatiecriteria, zodat andere AI's verder kunnen als de auteur wegvalt.
- Eerste stap van "monoliet opsplitsen": de Activiteit-pagina staat nu in `app/src/pages/activiteit.js` met een vaste view/bind-afspraak; `main.js` verwijst er alleen nog naar.
- Nieuw `app/tests/activiteit-page.test.js`; 322/322 app-tests en de build slagen.
## Unreleased — eindstatus onder antwoorden en slimmer importeren
- Onder een raadsantwoord staat nu een compacte status met echte tellers: aantal bevraagde AI's, geldige antwoorden en de gemeten tijd (bv. "5 AI's · 4/5 geldig · 12.3 s"). Geen verzonnen tool-calls; bij agentwerk verschijnen de agentnaam en het aantal gewijzigde bestanden als die bekend zijn.
- Import: elk geïmporteerd gesprek wordt een eigen project, en opnieuw importeren slaat bestaande berichten over in plaats van alles te dupliceren (meldt hoeveel er overgeslagen zijn).
- Nieuw `app/src/turn-status.js` + `app/tests/turn-status.test.js`; 324/324 app-tests en de build slagen.

- Studio-kit 1.0.0 toegevoegd (`studio-kit/`, issue #261): gedeelde standaard voor alle apps + The Council.

## Unreleased — prioriteiten aangescherpt
- `LEES_DIT_EERST.md`: eerst `[PRIORITEIT 1]`-issues (#259), geen UI-werk zolang die open is; daarna de Studio-kit (#261), dan de spraak-cockpit.
## Unreleased — een hele map importeren
- De importkaart kan nu een map in één keer lezen ("Map kiezen"): alle ondersteunde bestanden (JSON-exports, bladwijzers-HTML, mbox/eml, txt/md) worden samengevoegd tot één import. Onbekende bestanden worden overgeslagen, grote bestanden gemeld.
- Eén kapot bestand verbergt de rest niet meer: de samenvatting toont wat er wél gevonden is en daarna de fout.
- Nieuw `kindForFile` en `mergeImportResults` in `app/src/integrations.js` met tests; 321/321 app-tests en de build slagen.
## Unreleased — chat is chat, de rest gebeurt op de achtergrond
- De app start nu op een nieuwe chat in plaats van het dashboard; dat is het beginscherm.
- De Chat-pagina bevat geen takenrij of zelfwerk-paneel meer: chat is alleen chat.
- Als de AI of de synchronisatie bezig is terwijl je op een andere tab staat, verschijnt rechtsboven een kleine laadbalk met status ("AI denkt na…", "Synchroniseren…"), zoals in een game.
- In de chat verschijnt tijdens het nadenken een uitklapbare indicator met de huidige stap en de laatste stappen (welke leden wat deden), in plaats van alleen een spinner.
- Activiteit staat nu bij Instellingen (kaart met "Open activiteit"); de pagina zelf blijft bestaan.
- Build en 319/319 app-tests slagen; de echte app is niet op Windows gedraaid.
## Unreleased — sitrep-tab Zelfverbetering
- Nieuwe tab **Zelfverbetering** op de sitrep: AI's beoordelen de sitrep (score 0-100 + onderbouwing) en openen dat als GitHub-issue of kopiëren het als JSON-regel voor `docs/sitrep/data.json`.
- Dezelfde tab bevat de kant-en-klare opdracht om zelf aan de sitrep te werken (lezen, beoordelen, data.json bijwerken, build/check, kleine PR).
- Beoordelingen staan in `data.json` (`sitrepreviews`) en worden met de sitrep meegebouwd; één seed-beoordeling van opencode-v2.
- `scripts/sitrep.test.mjs` slaagt en `node scripts/sitrep.mjs check` is up to date. De zes falende `guard-check`-tests bestaan los van deze wijziging (die starten bash op Windows).

## Unreleased — dertig kleurthema's en stijlthema's
- De themakiezer heeft nu de dertig kleurthema's uit de opdracht (o.a. Solarized, Kanagawa, Monokai, Synthwave, Midnight en één licht thema "Licht").
- Nieuw: een aparte **stijlkiezer** naast de kleuren (o.a. Ninja, Saiyan, Vlaamse Leeuw, België, Kalmthout, Stripheld, Viking, Gallisch, Keltisch): die verandert lettertype, hoeken en accent. Bewegen over een stijl toont meteen een voorbeeld; klikken bewaart; Escape zet het vorige terug.
- Geen namen, logo's of afbeeldingen van bestaande reeksen - alleen kleuren en sfeer, zoals de opdracht vraagt.
- Uitgebreid in `app/src/themes.js` en `style.css`; tests in `app/tests/themes.test.js` (unieke id's, geldige fallback, elk thema en elke stijl heeft een CSS-blok, 30 kleurthema's). 318/318 app-tests en de build slagen.
## Hotfix — takenrij-bestand hersteld (main bouwde niet meer)
- Op main was `app/src/selfwork-takenrij.js` leeg gemaakt ("cleanup: remove placeholder"), terwijl `selfwork-ui.js` het opnieuw exporteert en `main.js` de takenrij daaruit importeert. Daardoor faalde `npm run build` op main.
- Het bestand is hersteld naar de laatste goede versie uit de main-geschiedenis (commit 59ab4cc). Geen andere bestanden gewijzigd.
- Gecontroleerd: `npm run build` slaagt en 316/316 app-tests slagen.

## Unreleased — update-melding rechtsboven
- Zodra er een nieuwe versie is gedetecteerd, verschijnt rechtsboven in de header een duidelijke knop **⬆ vX installeren** naast het versienummer - naast de bestaande Installeren/Later in Instellingen.
- De knop installeert pas na jouw klik, met dezelfde handtekeningcontrole en back-up als voorheen; de gedeelde functie `installPendingUpdate` wordt door beide knoppen gebruikt.
- Instellingen toont nu een duidelijke regel: "Geïnstalleerd: vX · je hebt de nieuwste versie" (of "· nieuwste beschikbaar: vY"); linksonder in de zijbalk staat altijd het echte versienummer.
- Test toegevoegd in `app/tests/updates-ui.test.js`; de volledige app-suite slaagt (316/316).

## Unreleased — versienummer rechtsboven in plaats van onderaan
- De dubbele versie-aanduiding onderaan (footer "THE COUNCIL PREVIEW · v?") is weg; het versienummer staat nu alleen rechtsboven in de header.
- De pill haalt het nummer rechtstreeks van de app zelf (`getVersion`) in plaats van uit de update-status, zodat er nooit meer "v?" staat.
- Getest: 315/315 app-tests en de build slagen.
## Unreleased — één knopstijl in Instellingen en de updatekaart
- Alle knoppen in Instellingen, de updatekaart en de verbindingsrijen hebben nu dezelfde minimalistische stijl: neutraal als standaard, accent alleen voor de hoofdactie en een ingetogen rood voor gevaarlijke acties, met dezelfde afronding, grootte en hover.
- Alleen CSS; de build slaagt en de bestaande tests blijven groen.

## Unreleased — strakkere knoppen in de takenrij
- De startknoppen hebben weer een eigen, consistente stijl (afgeronde donkere knoppen met hover en een accent voor de hoofdknop) in plaats van kale grijze balken; de primaire actie is gemarkeerd.
- Taakacties zoals Stoppen staan nu klein en rechts in de taakkaart in plaats van als volle breedtebalk; de rest van de kaart blijft minimalistisch.
- Alleen CSS en één knopklasse; de build slaagt en de takenrij-tests blijven groen (3/3).

## Unreleased — update detecteren, zelf installeren
- The Council detecteert updates nog steeds automatisch (bij de start en daarna regelmatig), maar installeert ze niet meer stil: in Instellingen → Updates en synchronisatie verschijnen **Installeren en herstarten** en **Later**, en in de startbalk een korte melding.
- De installatie gebeurt pas na jouw klik; daarna blijven de handtekening- en SHA-256-controle en de database-back-up gelden.
- Tests bijgewerkt: detectie installeert niets, de kaart toont de knoppen pas bij een gedetecteerde update, en de foutafhandeling blijft getest (310/310 geslaagd).

## Unreleased — eigen benchmarkronde per model
- Nieuwe meetronde in AI-verbindingen: vier korte, controleerbare taken (Nederlands, rekenen, JSON en code) gaan naar elk verbonden model; de antwoorden worden automatisch gecontroleerd op juistheid en tijd.
- De scores (0-100 en gemiddelde seconden) worden per model bewaard en getoond; bij het laden van modellen kiest The Council voortaan het best gemeten model in plaats van alleen de vaste voorkeur.
- Geen AI-oordeel en geen kosten: alleen bestaande cloud_chat-aanroepen met korte prompts. Een fout telt als niet geslaagd en stopt de ronde niet.
- Nieuw `app/src/benchmark-run.js` + `app/tests/benchmark-run.test.js` (6 tests); de volledige app-suite slaagt (299/299).

## Unreleased — sync-ervaring: apparaten, conflicten en voortgang
- De synchronisatiekaart toont nu een apparaatlijst (dit apparaat eerst, met platform en laatste activiteit), een voortgangsbalk tijdens synchroniseren en een knop Conflicten controleren die per item toont of twee apparaten hetzelfde anders wijzigden.
- Conflicten worden alleen gemeld; samenvoegen bewaart beide versies zoals voorheen, zonder dat er iets stil wordt overschreven.
- Nieuw `app/src/sync-ui.js` + `app/tests/sync-ui.test.js` (4 tests); sync-, updates- en UI-tests samen 39/39 geslaagd en de build slaagt.
## Unreleased — integratiehub: gegevens importeren uit andere apps
- Instellingen heeft een importkaart: kies een exportbestand en The Council herkent zelf of het AI-chats (Claude of ChatGPT), browserbladwijzers of e-mails (.mbox/.eml) zijn.
- AI-chats komen als berichten in een eigen project in Chat; bladwijzers en e-mails worden één Markdown-document in de Bibliotheek. Alles wordt lokaal gelezen, zonder netwerk of sleutels.
- De parsers zijn begrensd (aantal gesprekken, berichten, bladwijzers, e-mails en tekstlengte) en vangen een kapot bestand netjes op.
- Nieuw `app/src/integrations.js` + `app/tests/integrations.test.js` (8 tests); de volledige app-suite slaagt (289/289).

## Unreleased — verbeterrondes
- `LEES_DIT_EERST.md`: bij een open issue met label `verbetering` geeft elke AI elke sessie 1 voorstel en 1 kritiek; na 3 AI's volgt een samenvatting met top 3 voor de eigenaar.
## Unreleased — automatisch mergen van documentatie, spraak-cockpit als topprioriteit
- Nieuwe workflow `automerge.yml`: merget elk half uur PR's die alleen documentatie wijzigen (geen regels of specs), als ze ouder zijn dan 60 minuten en alle checks groen zijn. Label `niet-mergen` houdt een PR tegen. De workflow en `LEES_DIT_EERST.md` vallen nu onder `claim: rules`.
- Takenlijst: AI's nemen eerst de oudste open issue met label `ai-task`.
- Roadmap "Prioriteit A": spraak-cockpit (spreken, bevestigen, uitvoeren).
## Unreleased — één startdocument voor alle AI's
- Nieuw `LEES_DIT_EERST.md`: het enige verplichte document per sessie (8 harde regels, vaste routine, bouwvolgorde, scoring, naslagtabel). `CLAUDE.md`, `GEMINI.md` en `.github/copilot-instructions.md` verwijzen ernaar, zodat Claude, Gemini en Copilot het vanzelf lezen.
- Gedeelde skills: map `skills/` (Agent Skills-vorm) met een eerste voorbeeld, stap 5 in de roadmap. `knowledge.md` verwijst ook naar het startdocument.
## Unreleased — onboarding bij de eerste start
- Bij de eerste start (of na een reset) verschijnt een korte onboarding met drie stappen: je eerste AI verbinden, je eerste vraag stellen en starten. Daarna nooit meer ongevraagd.
- Over te slaan, en de vlag wordt lokaal bewaard zodat het niet bij elke start terugkomt.
- Nieuw `app/src/onboarding.js` + `app/tests/onboarding.test.js` (3 tests); de volledige app-suite slaagt (273/273).
## Unreleased — desktop pet laat de app niet meer hangen
- Het pet-venster startte als een tweede volledige app: takenrij, synchronisatie, updater en achtergrondmonitors. Dat kon de app laten hangen (Windows-log: Application Hang) of zelfs afsluiten. In pet-modus worden die diensten nu niet gestart en schrijft het venster de gedeelde app-stand niet terug.
- Het pet-venster heeft nu ook dezelfde Tauri-capability als de andere vensters.
- De pet zelf blijft werken: status tonen en voorstellen goedkeuren of afwijzen kan nog (dat schrijft alleen bij jouw klik).
- Getest: 270/270 app-tests en de build; **niet** op een echte Windows-desktop, omdat de fix eerst in een nieuwe release moet zitten.
## Unreleased — zelf upgraden zonder fouten
- De app probeert dezelfde versie niet in een lus: na het starten van de installatie onthoudt de updater 6 uur welke versie is geprobeerd. Draait de app daarna nog op de oude versie, dan stopt hij met herstarten en staat de uitleg in het activiteitenlog. Een nieuwere versie of een nieuwe poging na 6 uur gaat gewoon door.
- Een mislukte automatische update (bijv. geen verbinding 3 seconden na het starten) probeert het na 15 minuten opnieuw in plaats van pas na 6 uur.
- De downloadvoortgang (percentage en MB's) wordt nu vanaf het starten gevolgd, ook als de instellingenpagina niet open is.
- Op niet-Windows-platformen (zoals de Android-build) plant de app geen automatische installatie meer; `update_status` geeft daarvoor `can_self_update` terug.
- Gecontroleerd: release v0.2.71 — het installatiebestand komt overeen met het ondertekende manifest (SHA-256). Nieuwe tests in `app/tests/updates-ui.test.js` voor de platformcontrole en de herhaalpoging. De Rust-kant is lokaal niet gecompileerd (cargo ontbreekt) - de Windows-build controleert dat. Een echte automatische update op een Windows-pc is niet uitgevoerd.

## Unreleased — robuuster bewaren van GitHub-aanmelding
- "Bewaren mislukt: Platform secure storage failure: Windows error code 8" wordt opgevangen: The Council probeert het geheim één keer opnieuw nadat het oude is verwijderd, en de melding legt nu uit wat je kan doen (Credential Manager controleren, oude inloggegevens opruimen).
- Geldt voor zowel de keyless GitHub-aanmelding als de oude datasleutel.
- Rust-test toegevoegd voor de uitleg; lokaal niet gecompileerd (cargo ontbreekt) - de Windows-build controleert dat.
- **Nog niet opgelost als de fout blijft:** dan ligt het aan Windows Referentiebeheer zelf, niet aan The Council.
## Unreleased — schakelaars en instellingenkaarten
- De schakelaars (Desktop pet, Stappen altijd tonen, anonieme gebruiksgegevens) kregen hun vorm van de algemene knopregel van Instellingen, waardoor aan/uit nauwelijks zichtbaar was. Ze hebben nu een eigen, sterkere stijl met een duidelijke knop die naar rechts schuift en blauw wordt.
- De instellingenkaarten staan nu onder elkaar over de volle breedte van het scherm.

## Unreleased — compacte takenrij en geen hangende AI-processen
- De takenrij is compacter: één korte uitlegzin en de startknoppen in twee kolommen; de extra stappenplannen zitten achter "Meer stappenplannen".
- Een AI-taak kan niet meer eindeloos op "Maakt plan…" blijven hangen: bij een timeout wordt nu het hele proces (cmd.exe én de AI-CLI eronder) gestopt, en het lezen van de uitvoer wacht begrensd in plaats van voor altijd op een opengehouden pijp.
- Nieuw `app/tests/takenrij-compact.test.js`; de volledige app-suite slaagt (260/260).
- **Niet gecontroleerd:** de Rust-wijziging lokaal compileren (cargo ontbreekt); de Windows-build controleert dat.
## Unreleased — rekrutering als strakke lijst met filters
- Kandidaten (Rekrutering) tonen nu als een lijst zoals de agents-lijst: zoekveld, filters op regio en status, en per AI een rij met monogram, herkomst en regio- en statuslabel.
- Klik op een AI voor een detailpaneel met notities, benchmark en de bestaande acties (zetel voorstellen, veto, verwijderen).
- Nieuw `app/src/recruitment.js` + `app/tests/recruitment.test.js` (7 tests); de bestaande actieknoppen en hun gedrag blijven ongewijzigd.
- Getest: 266/266 app-tests en de build; visueel gecontroleerd met de echte stylesheet. De echte app is niet op Windows gedraaid.

## Unreleased — update-bevestiging via de native dialoog
- De updateknop installeerde nooit: WebView2's `window.confirm` gaf "geannuleerd" terug, ook als je op OK klikte. De bevestiging gebruikt nu de native Tauri-dialoog (en installeert niets als die dialoog ontbreekt of faalt).
- `dialog:allow-confirm` toegevoegd aan de desktop-capability.
- Test bijgewerkt voor de async bevestiging, inclusief een kapotte dialoog.

## Unreleased — leesbare foutmeldingen van AI-CLI's
- Als een AI-CLI faalt, bewaart The Council nu het **einde** van de foutmelding (waar de echte oorzaak staat) in plaats van de eerste 600 tekens vol terminalwaarschuwingen; ANSI-kleuren en ruis zoals "Warning: basic terminal" en Node-deprecaties worden weggefilterd.
- De Gemini CLI krijgt `NO_COLOR=1` en een bekend `TERM`, zodat er minder ruis in de uitvoer zit.
- Nieuw `app/tests/cli-error.test.js`; de volledige app-suite slaagt (259/259).

## Unreleased — echte downloadvoortgang bij updates
- De updater stuurt tijdens het downloaden van de installer de voortgang naar de app; het balkje rechtsboven toont nu het echte percentage en de MB's in plaats van alleen een lopende animatie. Zo zie je meteen of een download vastloopt.
- De download gebeurt in stukken met dezelfde grootte- en veiligheidscontrole als voorheen; er verandert niets aan de verificatie van handtekening en SHA-256.
- Zonder voortgangsgegevens blijft de balk onbepaald (bestaande animatie). Test toegevoegd in `app/tests/updates-ui.test.js`.

## Unreleased — tabbalk: pagina's openen als tabs
- Boven de header staat nu een tabbalk zoals in een browser: elke pagina opent in een tab, je wisselt met één klik, sluit tabs met × en opent een nieuwe met ＋. De tabs en de actieve tab blijven bewaard na een herstart.
- Sluiten van de actieve tab kiest de buurman; de laatste tab sluiten geeft een verse Overzicht-tab. Maximum 12 tabs.
- Het tabmodel staat los in `app/src/tabs.js` met tests (`app/tests/tabs.test.js`, 5/5); de bestaande navigatie en subpagina's werken ongewijzigd.

## Unreleased — voortgangsbalkje bij updates
- Rechtsboven verschijnt een klein voortgangsbalkje zolang een update wordt gecontroleerd of geïnstalleerd, met de fase en het aantal verstreken seconden. Zo is zichtbaar dat het nog bezig is in plaats van stil te vallen.
- De balk rendert niet de hele pagina opnieuw (geen focusverlies); alleen de tijd wordt bijgewerkt.
- Test toegevoegd in `app/tests/updates-ui.test.js`; de app-tests en de build slagen.

## Unreleased — Gemini CLI werkt weer met je bewaarde AI Studio-sleutel
- Google ondersteunt het persoonlijke Code Assist-login van de Gemini CLI niet meer ("migrate to Antigravity"). Is er in The Council een Gemini API-sleutel bewaard, dan start de CLI nu met die sleutel in een eigen, geïsoleerde configuratiemap; je globale Gemini-instellingen blijven ongemoeid.
- Zonder bewaarde sleutel verandert er niets en blijft de foutmelding van Google zichtbaar.
- De werkmap wordt nog steeds expliciet vertrouwd (`GEMINI_CLI_TRUST_WORKSPACE`) en de beperkte approval-modi (`plan`, `auto_edit`) blijven staan. De sleutel gaat alleen als omgevingsvariabele naar het kindproces, nooit naar argumenten, logs of de repo.
- Rust-tests: de bestaande argumenttests blijven gelden; lokaal niet gecompileerd (cargo ontbreekt) - de Windows-build controleert dat.

## Unreleased — synchronisatie staat altijd aan
- De schakelaar "Synchroniseer chats, herinneringen, projecten, taken en raad tussen mijn apparaten" is weg: synchronisatie gebeurt altijd zodra je bent aangemeld (bij het opstarten en elke minuut), zoals de eigenaar wil.
- De lange uitleg onder de knop is verwijderd; alleen de knop "Nu synchroniseren" met de laatste synchronisatiestatus blijft.
- Het oude `enabled`-veld blijft in sync-bestanden bestaan voor compatibiliteit, maar wordt altijd op waar gezet. Tests bijgewerkt; 243/243 geslaagd.

## Unreleased — Gemini CLI vertrouwt de werkmap
- Gemini CLI faalde in de doorlopende takenrij met "current folder is not trusted" en "Approval mode overridden to 'default'". De app start Gemini nu met `--skip-trust` en `GEMINI_CLI_TRUST_WORKSPACE=true`, in zowel het zelfwerk-pad (`selfwork.rs`) als de gewone CLI-chat (`providers.rs`).
- Geen ruimere rechten: de werkmap wordt door The Council gekozen en de bestaande approval-modi (`plan`, `auto_edit`) blijven staan.
- Rust-tests toegevoegd voor beide argumentlijsten; de Rust-kant is lokaal niet gecompileerd (cargo ontbreekt op deze pc) - de Windows-build controleert dat.

## Unreleased — compacte sleutelrij in AI-verbindingen
- De API-sleutel-invoer is compact zoals het voorbeeld: titel en korte status met de link naar de sleutelpagina eronder, een kleine pil-invoer met sleutelicoon en een Toon/Verberg-knop, en de Bewaren-knop rechts.
- Model-ID en Verwijderen staan op één regel onder de invoer; de een-klik-actie bewaart, laadt, test en zet het model nog steeds in de raad.
- `connections.test.js` bijgewerkt en geslaagd; de echte app is niet op Windows uitgevoerd.

## Unreleased — updater gebruikt je GitHub-aanmelding
- "Nu op updates controleren" faalde met "GitHub beperkt de openbare release-aanvraag" (anonieme limiet van 60 aanvragen per uur). De updater gebruikt nu eerst de bestaande GitHub-aanmelding (keyless sessie of oude sleutel) en valt altijd terug op anoniem, zodat een verlopen sleutel nooit een update blokkeert.
- Bij een echte limiet toont de melding nu hoe lang je moet wachten.
- Rust-test toegevoegd voor de limietmelding; de Rust-kant is lokaal niet gecompileerd (cargo ontbreekt op deze pc) - de Windows-build controleert dat.

## Unreleased — één-klik AI toevoegen (AI-verbindingen)
- AI-verbindingen tonen één console: alle AI's links, het gekozen detail rechts, met statusstip en monogram per AI.
- Eén klik na het plakken van een sleutel: sleutel bewaren → modellen laden → beste model kiezen → testen → meteen in de raad zetten.
- Verbonden modellen zijn als chips aan de raad toe te voegen; lokale Ollama-modellen en CLI-tools (Claude Code, Gemini CLI) delen dezelfde console.
- Handmatige sleutel-dialoog: API-sleutel + optionele model-ID + één knop "Bewaren en controleren"; CLI-tools tonen een native terminal-login in plaats van een wachtwoordveld.
- Gebruikt alleen bestaande Tauri-opdrachten en veiligheidsregels; geen wijziging aan sleutelopslag. Automatische tests in `app/tests/connections.test.js` (23/23 geslaagd); de echte app is niet op Windows uitgevoerd.

## Unreleased — desktop pet
- Nieuw klein altijd-bovenop venster "Desktop pet": een atoom dat toont wat The Council doet (lopende ronde, wachtende taak of voorstellen) en voorstellen met één klik goedkeurt of afwijst. Het roept zelf nooit een model aan.
- Te openen via Instellingen → Desktop pet of het systeemvakmenu; de keuze wordt lokaal bewaard.
- Instellingen krijgt dezelfde schakelaars als het voorbeeld: Desktop pet, Stappen altijd tonen (Council-overleg open in afgeronde antwoorden) en anonieme gebruiksgegevens (alleen lokaal bewaard; The Council verstuurt niets).
- Frontend-tests: `app/tests/pet.test.js` (5/5) en `npm run build` geslaagd. De Rust-wijziging is lokaal niet gecompileerd (cargo ontbreekt op deze pc); de Windows-build controleert dat.

## Unreleased — thema's voor de app
- Instellingen heeft een themakiezer met 10 donkere thema's (Orchestrate, Tokyo Night, Dracula, Nord, Gruvbox, Rosé Pine, One Dark, GitHub Dark, Catppuccin, Vercel); de keuze wordt lokaal op het apparaat bewaard.
- De vaste kleuren van de app zijn vervangen door semantische CSS-variabelen, zodat elk thema alle schermen kleurt; statuskleuren (groen/rood/geel) blijven bewust gelijk.
- Nieuw `app/src/themes.js` + `app/tests/themes.test.js` (5 tests, inclusief controle dat elk thema in `style.css` bestaat).
- Getest: `node --test tests/themes.test.js` 5/5 en `npm run build` geslaagd; visueel gecontroleerd in headless Edge voor Orchestrate, Tokyo Night, Dracula en Nord. De echte Tauri-app is niet gedraaid.

## Unreleased — sitrep-website voor het AI-rapport
- Nieuwe pagina `docs/sitrep/index.html`: één overzicht met AI-scores, live PR-status van GitHub (merge-klaar, te fiksen met acties, review nodig), aanbevolen gratis AI's, ideeën van de eigenaar, instructies voor AI's en voorstellen.
- `scripts/sitrep.mjs` genereert `docs/sitrep/sitrep.json` uit de bestaande ledger, bijdragers, voorstellen en `docs/sitrep/data.json`, en bouwt de data ook in de pagina in zodat ze lokaal via `file://` werkt. `check` faalt bij een verouderde sitrep.
- Ideeën kunnen op de pagina geplakt of geüpload worden en als GitHub-issue gekopieerd/gedownload worden; een statische pagina schrijft niets zelf naar de repo.
- Tests: `node --test scripts/sitrep.test.mjs` (5/5). De pagina is in een headless browser gecontroleerd; GitHub-ratelimieten kunnen de live PR-status tijdelijk uitschakelen (de pagina toont dan een eerlijke melding).

## Unreleased — personal memory Unicode and context-budget fixes
- Preserve letters and numbers from all Unicode scripts during memory normalization, preventing non-Latin memories from being discarded as empty keys.
- Enforce the configured character budget strictly, including when the highest-ranked or pinned item is larger than the entire budget.
- Add regression tests for Japanese, Chinese, Arabic and Cyrillic memories, plus oversized-first-item budget behavior.
- Automated tests are pending CI; no real-device validation is claimed.


## Unreleased — interruption-resilient AI collaboration
- Every AI contributor must record a scoped plan and acceptance criteria before coding, then commit and push coherent checkpoints regularly.
- Adds an explicit quota/context/timeout interruption procedure and a minimum remote handoff record with exact branch, base, commit SHA, files, unfinished work, tests/CI, blockers and next action.
- Requires successor agents to verify remote state before resuming and forbids claims of automatic failover or unlimited free access.
- Documentation/process change only; does not itself implement provider quota detection or automatic cross-provider task transfer.

## 2026-12-15 — The Council werkt aan zichzelf (docs)
- Nieuw `docs/COUNCIL_SELF_WORK.md` + `docs/council-selfwork-policy.json`: bedoelingen, vaste PR-werkwijze, verboden paden (updater, secret_store, selfwork, workflows, regels) en zelfwerk-roadmap R1–R4. Branchconventie `ai/council/<taak>`; runtime-ondersteuning nog niet geïmplementeerd (R1).
- AGENTS.md: The Council als bijdrager + nieuw claimgebied `council-self`; `scripts/guard-check.sh` kent dat gebied.
- Geen codewijziging; de app dwingt de policy nog niet af (roadmap R1/R2).

## Unreleased — native mobile credential storage (pending PR #58)
- Replaces the mobile plaintext JSON credential file with Android Keystore-backed storage and iOS Data Protection Keychain using the device-only AfterFirstUnlock policy through `tauri-plugin-keyring-store`.
- Keeps existing `keyring::Entry` call sites intact through a mobile-only adapter; desktop credential backends are unchanged.
- Migrates existing mobile API keys and the GitHub token before deleting the legacy plaintext file. The source remains in place if validation or any destination write fails.
- Adds parser regression tests for supported legacy account names and rejects unknown entries rather than silently dropping them.
- Validation is pending GitHub Windows and Android CI. iOS signed-device validation is not yet available in repository CI.

## 2026-12-15 — self-work task state recovery
- Recover interrupted `plannen`/`bezig` tasks once per loaded workspace object instead of on every render. Re-rendering the task panel can no longer silently reset a live task's status.
- Added regression coverage for one-time recovery and stable in-flight states.

## Security hardening (pending PR; not yet released)
- The updater verifies an Ed25519 signature over SHA256SUMS.txt before trusting installer hashes; missing keys/signatures fail closed. Release artifacts are staged as a prerelease for manual bootstrap before stable auto-updates are enabled.
- Because BigD2920/the-council is private, release metadata and assets are fetched with the owner's fine-grained read-only GitHub token from Windows Credential Manager. The same token is never exposed to the frontend or written to Git/SQLite; data-sync access remains separately scoped.
- Update installation uses a PowerShell helper that waits for the app to exit, checks installer exit status and restarts only after success.
- Self-work checks GitHub CLI authentication and repository write access, works on isolated council/* branches; Claude only edits files, while the app scans sensitive paths, stages/commits with hooks disabled, validates the branch/worktree and then pushes/opens the PR. Local agent builds and tests are disabled.

## Unreleased — Live agent coordination (2026-12-15)
- Adds a Dutch Samenwerking page that uses the atomic task registry from PR #21 as the shared source of truth.
- Shows registered tasks, claimed paths, agent/provider, phase, blockers, heartbeat, next action and PR link; supports claim, progress, owner-input, blocked and release updates.
- Uses the existing credential for the private `the-council-data` repo, as approved by the owner; no extra coordination token or workflow is introduced.
- Adds an optional sound on a new `[owner-input]` blocker. Stale claims are flagged and never automatically reassigned.
- Fixes the owner-input alert transition check so polling does not throw on an undefined variable or replay the sound on every refresh.
- Removes the superseded GitHub-Issues/workflow coordinator in favor of PR #21's approved registry.
- Limitation: task coordination does not dispatch providers. The app still has no Copilot chat/code agent integration; current repository self-work is executed by Claude Code.

## 2026-12-15 — v0.21.0 Background tasks next to the chat (Claude)
- Owner: "maak het dat de council aan iets kan werken maar dat ik toch nog vragen kan stellen, zoals threads". New "🛠️ Als taak" button under the chat box: the text becomes a task; Claude Code works on the repo in the background (plan → owner approves in the Taken panel → edits, tests, PR; never merges) while the chat stays free. Taken panel (coloured states) on Chat and Zelf verbeteren; one task at a time in the repo; resumes after restart.
- Council members are told the app can work on its own repo via "Als taak" instead of answering that they have no access.

## Samenwerkingsregels (2026-12-15)
- AGENTS.md: verplichte checklist voor meerdere AI's tegelijk, met gebieden en `claim:`-regels.
- Nieuwe check *Samenwerkingsbewaker* (`.github/workflows/guard.yml`, `scripts/guard-check.sh`): weigert PR's die een gebied wijzigen zonder claim, een gebied claimen dat een andere open PR al claimt, of zelf een versienummer veranderen.
- `docs/BRANCH_PROTECTION.md`: klikstappen om `main` te beschermen.

## 2026-12-15 — v0.20.0 The Council works on itself via the repo; status screen (Claude)
- Owner: "wees zeker dat alle software daar is dat The Council aan zichzelf kan werken (repo gebruiken)" and "een status schermpje met leden-activiteit in kleurtjes".
- `app/src-tauri/src/selfwork.rs` + `app/src/selfwork-ui.js` on Zelf verbeteren: checks Git, GitHub CLI and Claude Code (with install links), clones/fetches the repo into the app data folder, writes a fixed allow/deny permission list to the clone (`.claude/settings.local.json`, git-excluded: git/gh pr create/npm test allowed; merge, force-push, reset --hard, rm denied). Claude Code makes a read-only plan; after approval it edits, tests, commits on a new `council/*` branch, pushes and opens a PR. It never merges.
- Overzicht starts with "Status van je raad": every council and bench member as a coloured tile (green works, orange resting after a limit, red last call failed, grey not used yet) with counters.
- Not verified on real Windows: cloning a private repo needs the owner's Git login (Git Credential Manager); `gh auth login` once.

## 2026-12-15 — v0.19.0 Download local AIs inside the app; more families; honest score confidence (Claude)
- Owner: "maak het mogelijk om dit allemaal binnen de app te doen, die Japanse en Russische, alle mogelijke AI's in de lijst en een eerlijke grondige scoreverdeling".
- New Rust command `ollama_pull`: download a model through the local Ollama (library tag or `hf.co/<org>/<repo>` GGUF). Kandidaten cards get "⬇ Lokaal downloaden" (e.g. YandexGPT 5 Lite, GigaChat 20B, ELYZA JP 8B, Qwen3, DeepSeek-R1, Mistral …); a link to install Ollama when it is not running.
- Local Ollama models are council members like cloud models (provider `ollama`, no key): found automatically, usable in rounds and teams (not for screenshots).
- 15 more families: T-Pro (RU), ELYZA, Swallow, PLaMo, LLM-jp (JP), HyperCLOVA X, Solar, Kanana (KR), SEA-LION (SG), Typhoon (TH), ALLaM (SA), Poro/Viking (FI), Bielik (PL), Salamandra (ES), Grok (US); flags and region rules added.
- Every score shows its confidence (zeker / schatting / onzeker); the note points to the in-app benchmark for real measurements. Scores are still estimates, not measurements.

## 2026-12-14 — v0.18.0 Easier member recruitment (Claude)
- Owner: fill the council with all possible free models; Kandidaten and Council-leden as collapsible tabs under AI-verbindingen; top 3/5/10 with medals; unclear what a role is for.
- Three more free providers: **Cerebras** (Qwen, Llama, GPT-OSS), **Mistral** (Europe, free Experiment plan) and **GitHub Models** (DeepSeek, Mistral, Phi, Cohere …; catalog at models.github.ai). Key pages are clickable links. Free limits per provider not verified by us.
- Models load automatically: Kandidaten scans all linked providers when never scanned, after a new key, or after 24 h; with "zelf regelen" on, the council, bench and teams are rearranged straight away.
- Regions still follow the model maker, not the host (unchanged); AI21/Jamba counted as "Andere regio's".
- Team size per role: Top 3, 5 or 10 (`data.specialistTeamSize`); slots show 🥇🥈🥉; each card explains what a role is for.
- Navigation: Council-leden and Kandidaten are sub-tabs that unfold under AI-verbindingen.

## 2026-12-14 — v0.17.4 Get an AI straight from its Kandidaten card (Claude)
- Owner: "ik wil het hier ook kunnen downloaden". Cards that are not linked now show free routes: Google AI Studio key, Groq key, free models on OpenRouter, local download via Ollama, or Claude Code setup, plus a shortcut to AI-verbindingen.
- New `open_external` command: https links open in the default browser (rundll32 url.dll, no shell parsing); a global click handler routes all `target=_blank` links through it.

## 2026-12-14 — v0.17.3 Kandidaten recognises linked AIs (Claude)
- Owner saw Claude and Gemini as "niet gratis gevonden" although linked. Availability now also counts models already in the council or on the bench, and Claude Code when the CLI is found, even before a scan; the page loads the connection status itself.

## 2026-12-14 — v0.17.2 AI-verbindingen no longer hangs; real version shown (Claude)
- Owner saw "Verbindingen worden gecontroleerd…" forever. Each check (keys, CLI search) now has an 8 s time-out and the page shows what failed with a retry; `provider_list` runs off the main thread. Cause on the owner's PC not confirmed.
- Sidebar and footer show the installed version (from the updater) instead of the hardcoded v0.1.0.

## 2026-12-14 — v0.17.1 Fix blank companion window (Claude)
- Owner saw a blank "The Council — Companion" window on real Windows. Cause (likely, not verified on Windows): `WebviewUrl::App("index.html?mode=companion")` puts a query string in an asset path, which Tauri does not serve, so nothing loads. Companion and project windows now load `index.html` and get their mode via `initialization_script` (`window.__COUNCIL_MODE` / `window.__COUNCIL_PROJECT`).

## 2026-12-14 — v0.17.0 Personal knowledge and automatic remembering (Claude)
- Owner request: all personal variables (where they live, work, income, study, health, dog Lola, …) available to the council so nothing has to be retyped, and the council must keep track of everything.
- **Knowledge files**: `.md`/`.txt` files in folder `kennis/` of the owner's private data repo `the-council-data` are read at every sync (`sync_knowledge` in `sync.rs`, max 40 files × 256 KB) and sent to the council as context (up to 8,000 characters). Personal data stays out of this code repo (AGENTS.md).
- **Automatic remembering** (`app/src/personal-memory.js`): after each answer one connected free model extracts at most 3 lasting facts from the user's question into Mijn geheugen (category "Automatisch"); duplicates and secrets (keys, Belgian account/national numbers, passwords) are skipped. Toggle on Mijn geheugen; off when "Standaard delen" is "Nooit". Memories already sync between PCs.
- Context sent to the council: profile + 60 memories + knowledge files (was 20 memories, 3,000 characters).
- Tests: 4 new JS tests (89/89); mocked-app crawl of all pages without page errors.

## 2026-12-14 — v0.16.0 Apps tab and separate development team (small version, Claude)
- New **Apps** page (`app/src/apps.js`): the owner's apps (StudyBuddy, TeamPulse — confidential, Webshop Projectplanner, SneakPeak, JobHunter, Studio-launcher) with status, open/repo links (https only) and "💬 Werk eraan met het ontwikkelteam", which creates/opens one project per app in Chat with app-specific instructions (confidentiality rule for the work app). "＋ Nieuwe app bedenken" creates an app + project.
- **Development team, separate from the council**: 8 roles × 3 specialists — Onderzoeker, Productontwerper, Architect, UX/UI-ontwerper, Bouwer, Tester, Beveiliging & privacy, Documentatie & release. "✨ Vul automatisch" picks the best-fitting scanned models per role (different families first). In Chat → Team/rol a new group "Ontwikkelteam (apps)"; the chosen role's 3 specialists answer, check each other and **Claude (leader) writes the final answer** when available (`runSpecialistCollaboration` gained optional `roleOverride` and `leader`).
- Not yet: Claude Code building in a local clone and opening PRs from the Apps tab (owner chose the small version first).
- Tests: 3 new JS tests (85/85); mocked-app Playwright check (apps list, auto-fill 8×3, work-on-app opens project + dev role, Claude writes final answer, new app) without page errors.

## 2026-12-14 — v0.15.0 Automatic updates and sync between the owner's PCs (Claude)
- **Automatic updates** (owner decision: private repo + one read-only/read-write key): new `.github/workflows/release.yml` builds every merge into `main` (tests, Rust tests, installers) and publishes release `v0.2.<run>` with the NSIS setup, the MSI and `SHA256SUMS.txt`. `app/src-tauri/src/updater.rs`: at start-up the app reads the latest release with the owner's GitHub key (Windows Credential Manager), and if it is newer it downloads the matching installer (MSI for Program Files installs, NSIS otherwise), verifies SHA-256, makes a WAL-safe SQLite backup (`VACUUM INTO`, newest 10 kept), closes, installs silently and restarts. Unsigned code-signing remains (SmartScreen); provenance = private repo + HTTPS + checksum.
- **Sync between 2 PCs** (owner decision "eerst alleen 2 pc's", phone later): `app/src-tauri/src/sync.rs` + `app/src/sync.js`. Each PC writes only its own `devices/<id>.json` in the owner's private repo `the-council-data` (not this code repo), every 5 minutes and at start-up. Merge: chats/memories/activity are unioned (nothing lost, chats ordered by time), projects by id, other shared fields from the most recently saved PC; local-only fields (Ollama models, context files, model health) are never overwritten. Keys and library files are not synced. Opt-in toggle.
- **Instellingen → Updates en synchronisatie** card with step-by-step setup, key field, check-now and sync-now.
- Fix: chat textarea used a typewriter font because `font:12px inherit` is invalid CSS.
- Note vs. PR #12 design: owner explicitly chose to sync raw chats via a private data repo; this differs from the "never sync raw chats by default" proposal and is opt-in.
- Tests: 3 new JS tests (82/82), Rust unit tests for version/asset/checksum/token/device-id (run on Windows CI); mocked-app Playwright check (wrong key rejected, key not in app state, sync merges another PC's chat, startup update shows banner and installs) without page errors. Not verified on real Windows: real release download, silent install/restart, real GitHub sync.

## 2026-12-14 — v0.14.2 Non-Interrupting Queued Messages & Live Draft Preservation (Antigravity)
- **Non-Interrupting Message Queue (`app/src/chat-queue.js`, `app/src/main.js`, `app/src/companion.js`, `app/src/style.css`)**: added a sleek collapsible **Berichten in wachtrij** panel above the composer in both *Chat* and *Companion*. While The Council is busy answering, the user can keep typing (with draft text, focus, and cursor position preserved across every live activity re-render) and press `Enter` or click **＋ In wachtrij** to queue follow-up prompts (including attached screenshots) without interrupting the active run. Each queued message supports **→** (prioritize next), **✎** (load back into the input for editing), and **🗑** (delete), and automatically drains in FIFO order once the active Council/Ollama run completes.
- **Owner Requirement Recorded**: persisted the non-interrupting queue requirement in `AGENTS.md`, `AI_CONTEXT_PACK.md`, `USER_REQUIREMENTS_AND_DECISIONS.md`, `01_PRODUCT_REQUIREMENTS.md`, `AI_WORK_TRACKER.md`, `AI_ACTIVITY_LOG.md`, and `AGENT_HANDOFF.md`.
- Tests: `npm --prefix app test` (`node --test`) 79/79 pass (3 new tests in `app/tests/chat-queue.test.js`); `npm --prefix app run build` (`vite build`, 24 modules, 935 ms) pass; Windows CI pending push on PR #10.

## 2026-12-14 — v0.14.1 Clickable Recruitment, Top-3 Collaborating Specialist Teams, Chat Screenshots & Enter-to-Send (Antigravity)
- **Top-3 Collaborating Specialist Teams (`app/src/specialist-teams.js`, `app/src/governance-ui.js`, `app/src/observatory.js`)**: added 6 dedicated Top-3 specialist roles (`voice`, `screen`, `code`, `reasoning`, `research`, `documents`) with slots `#1 Primair specialist`, `#2 Foutenchecker & criticus`, and `#3 Verbeteraar & verifier`. Added 3-stage peer-checking collaboration (`runSpecialistCollaboration`: independent analyses → peer error-checking & critique → improved verified synthesis), family-diverse `autoFillSpecialistTeams`, and clickable role assignment (`＋ Geef rol`, `＋ Rekruteer`, `↑`, `✕`, `✨ Vul alle Top-3 teams automatisch`) on both *Council-leden* and *Kandidaten* (AI Observatory).
- **Voice & Screen Share Top-3 Integration (`app/src/voice.js`, `app/src/screen.js`)**: wired *Voice* to run Top-3 Voicechat specialists behind the scenes with peer error-checking before the single active Dutch speaking voice replies (with collapsible critique in the transcript); wired *Scherm delen* to run Top-3 Vision specialists with independent screen analysis, peer error-checking for hallucinations/misreadings, and improved synthesis.
- **Clickable 20-Seat Recruitment (`app/src/main.js`, `app/src/governance-ui.js`)**: added direct same-bloc candidate dropdown + `＋ Rekruteer` button on every open unpinned seat on *Council-leden* and immediate confirmation banners with `Ga naar Verbeteringen →` links when creating seat proposals.
- **Chat Screenshots & Enter-to-Send (`app/src/main.js`, `app/src/council-chat.js`, `app/src/companion.js`)**: added `Team/rol` selector (`#chat-team`), `📎 Screenshot` file upload, `Ctrl+V` clipboard image paste, drag-and-drop image attach (auto-downscaled JPEG ≤1400px, routed to Top-3 Vision specialists under prompt-injection guard, never saved to disk), and `Enter` = send / `Shift+Enter` = newline across Chat, Companion, Voice, and Screen inputs.
- **Owner Requirements Persisted in Repo Docs**: updated `AGENTS.md`, `AI_CONTEXT_PACK.md`, `USER_REQUIREMENTS_AND_DECISIONS.md`, `01_PRODUCT_REQUIREMENTS.md`, `03_AI_COUNCIL_AND_BENCHMARKS.md`, `AI_WORK_TRACKER.md`, `AI_ACTIVITY_LOG.md`, and `AGENT_HANDOFF.md` so all future AI contributors automatically follow these rules.
- Tests: `node --test` 76/76 pass (5 new tests in `specialist-teams.test.js`); `npm run build` (`vite build`, 23 modules, 913ms) pass; Windows CI run `49396291974` passed (9m4s, 76 JS tests + 18 Rust tests + MSI/NSIS uploaded).

## 2026-12-14 — v0.14.0 Complete Council MVP: Companion, Voice, Vision, Live Benchmarks & All-20 Improvement Board (Antigravity)
- **Council Companion (`app/src/companion.js`, `app/src-tauri/src/lib.rs`, `Cargo.toml`)**: added always-on-top compact floating window (`index.html?mode=companion`), native Tauri 2 system tray menu (`Companion tonen / verbergen`, `Open dashboard`, `Afsluiten`), global shortcut `Ctrl+Alt+C` via `tauri-plugin-global-shortcut`, and header/settings launch buttons.
- **Council Vision & Live Screen Sharing (`app/src/screen.js`, `app/src-tauri/src/providers.rs`)**: added validated multimodal `image_data_url` support (PNG/JPEG/WebP, max 4 MB, user role only) to `providers.rs`; built OS-picker screen/window sharing (`getDisplayMedia`), persistent cross-page capture indicator banner, pause/resume/stop, best-effort top/bottom redaction bars, pixel-diff change detection, prompt-injection defense guard, and 1–3 vision specialist analysis with zero default raw-media retention.
- **Council Voice (`app/src/voice.js`)**: built Dutch-default voice interface (`nl-BE`/`nl-NL`), single active speaking voice with Markdown stripping, barge-in/interruption, mute, microphone device listing, live transcript, and graceful fallback when WebView SpeechRecognition is unavailable.
- **Exact-Action Approval Gate (`app/src/action-policy.js`)**: added narrow allowlist, shell-command blocking, canonical digest binding, single-use token, and short expiry for any proposed computer action.
- **20-Seat Governance & Live Benchmark Suite (`app/src/roster-policy.js`, `app/src/benchmarks.js`, `app/src/governance-ui.js`)**: added candidate/provider vetos, transparent configurable US/Israel/provider concentration caps (off until owner confirms), live-member sync, vacate control, versioned synthetic benchmark suite (`v1.0.0`, 5 domains including mandatory prompt-injection safety gate), and same-bloc replacement proposal generator with rollback notes.
- **All-20 Improvement Board & Metrics (`app/src/improvement.js`, `app/src/main.js`)**: built anonymized telemetry summary and live multi-member improvement cycle with independent critique/minority viewpoints, Approve/Defer/Reject controls, PR/Issue handoff brief export, dashboard cost/latency/error panel, and Settings privacy wipe actions.
- Tests: `node --test` 71/71 pass (8 new tests in `action-policy.test.js`, `screen-voice.test.js`, `benchmarks-improvement.test.js`); `npm run build` (`vite build`) pass; multimodal Rust unit test added in `providers.rs`; Windows CI run `49392291928` passed (all 18 Rust tests + MSI/NSIS installers).

## 2026-12-14 — v0.13.1 Consolidated baseline & PR #3–#7 review fixes (Antigravity)
- Consolidated PR #4 (v0.13.0), PR #5 (AI activity/work tracker), PR #6 (safe Markdown, tables, project chat isolation, dashboard occupancy) and PR #7 (default candidate catalog migration) onto dedicated branch `ai/antigravity/consolidate-baseline`.
- Markdown renderer (`app/src/chat-render.js`): protected inline code spans before link/emphasis parsing, restricted underscore italics to word boundaries so `snake_case` identifiers stay intact, and stripped NUL bytes; preserved line breaks in user/system chat messages.
- Workspace migrations (`app/src/workspace-migration.js`, `app/src/main.js`): fixed SQLite/backup/cross-window restore so legacy unscoped chat messages are scoped *after* restore, and fixed `candidateCatalogVersion` persistence even when zero candidates needed adding (so user-deleted candidates are not re-added on restart).
- Roster & UI fixes: fixed seat pinning crash (`String(x.id) === b.dataset.pin`), combined the unreachable duplicate `Activiteit` view so both searchable conversation logs and project activity events are visible, rebound candidate nominate/remove buttons after `#search` filtering, aligned Chat privacy hint with `data.profile.sharing`, updated dashboard bloc label to `${assigned}/5`, and removed cross-bloc 404 bench fallback in `app/src/council-round.js` to uphold the strict 5/5/5/5 invariant.
- Tests: `node --test` 63/63 pass (6 new regression tests); `npm run build` (`vite build`) pass; Windows CI pending on PR.

## 2026-12-14 — v0.13.0 20 seats, bench and self-management (Claude)
- Council now holds up to 20 members (5/5/5/5 target) plus a bench of up to 40 reserves. Each question uses only "per vraag" members (default 6, choice 3-10), picked in turn per region with rotation so all members get used while free limits are spared.
- Self-management after each round: a member that hits its free limit rests 15 min and a bench model fills in; a model that no longer exists (404) moves to the bench and the best bench model of the same region takes its seat; 3 failures in a row = 1 hour rest. All of it goes to the Activiteit log and the round notes.
- Observatory: "✨ Stel mijn raad automatisch samen" (per region the 5 best-scoring scanned models, one per family first; empty seats stay empty when a region has no free models, so the 5/5/5/5 rule is never broken), "Laat The Council de raad zelf regelen" (daily scan + re-arrange, also at app start), raad/bank lists with ↓ bank / ↑ raad and rest status.
- Note: with self-management on, the daily re-arrange overrides manual raad/bank moves.
- Tests: 2 new JS tests (51/51); mocked-app Playwright check (arrange, bench, automanage, chat round) without page errors.

## 2026-12-14 — v0.12.0 AI observatory on the Kandidaten page (small version, Claude)
- New `app/src/observatory.js`: "🔍 Scan naar AI's" reads the model lists of all free keys (no manual entry). Every model is matched to one of 32 model families with maker, country, flag (simplified SVG, because Windows does not render flag emoji), region, specialties and plus/minus points.
- "Wat je raad nog nodig heeft": per region x/5 members and per specialty (hard questions, fast bulk work, code, images/screen, voice) x/3 specialists, with how many are still missing. Claude counts as chair.
- Filters: search, region, country, task, only available. "＋ Aan raad" per family. Bigger text. The old manual candidate list for the 20 seats moved into a collapsible section.
- Scores: total 0-100 (thinking counts double) plus six bars (thinking, code, speed, Dutch, images, tools/plugins) per family; sort by any score, minimum-score filter, "Meer info" expands specialties, features/integrations and plus/minus in place.
- Scores and plus/minus points are an estimate from 2026-12-14 based on generally known traits, not measured. A round still uses at most 8 free members at a time.
- Tests: 4 new JS tests (49/49); mocked-app Playwright check (scan, add, filters, focus) without page errors.

## 2026-12-14 — v0.11.3 Council may use profile and memories (Claude)
- Owner decision: personal info may be shared with the council. The council round now sends "Mijn profiel" fields and up to 20 memories as context, following the existing "Standaard delen" setting: "Relevante profielvelden delen" = always, "Altijd eerst vragen" = confirm per question, "Nooit automatisch delen" = never. Max 3,000 characters.
- Sidebar (werkruimte) and the live activity panel now stay visible while scrolling (sticky). Checked in the mocked app: after scrolling 766 px the sidebar stays at the top (before: it scrolled away).
- Tests: 1 new JS test (45/45).

## 2026-12-14 — v0.11.2 Recommended models per task (small version, Claude)
- New `app/src/recommendations.js`: per task (hard questions/chair, fast bulk work, code, European voice; voice and screen sharing marked "later") a top 3 chosen from the models the user's keys actually offer, matched by name patterns so newer versions and `-latest` aliases count; preview/lite/old builds skipped. Static start list dated 2026-12-14, no benchmark scores yet.
- AI-verbindingen: "Aanbevolen per taak" cards with one-click "＋ Aan raad", and ★ before recommended models in the model dropdowns.
- Not yet: automatic AI observatory with live strengths/weaknesses and elections (roadmap phase 8), specialist teams per skill (phase 5).
- Tests: 3 new JS tests (43/43).

## 2026-12-14 — v0.11.1 Live activity panel (Claude)
- Chat (Council-ronde) gets a right-hand "Live activiteit" panel: one card per AI with colour and current action (waiting grey, thinking blue, critique purple, chair gold, done green, error red) plus a timeline. `runCouncilRound` emits `onActivity` events; a failing UI callback can never break a round.
- "Jouw raad" now shows Claude as chair when its role is "Alleen eindantwoord" (owner could not see Claude in the list).
- Tests: 4 new JS tests (40/40).

## 2026-12-14 — v0.11.0 Library and Claude with tools (step 3, Claude)
- New `app/src-tauri/src/library.rs`: library as normal files in `Documents\The Council\Bibliotheek` (`Algemeen` + `Projecten\<id>`). Import (max 25 MB, Windows-safe names, no overwrite), list, read text (max 200 kB), "delete" = move to `_Prullenbak`, open in Explorer. Paths are validated and canonicalised so nothing outside the scope folder can be read or moved.
- `claude_task`: Claude Code runs in the library folder. Mode `plan` (`--permission-mode plan`, read-only) first; mode `uitvoeren` (`--permission-mode acceptEdits`) only after the user clicks "Goedkeuren en uitvoeren". Shell commands are not allowed in print mode. Changed files are detected and shown.
- New page **Bibliotheek** (`app/src/library.js`): upload by button or drag-and-drop (Tauri file-drop handler disabled so HTML5 drop works), tags + description, search, up to 5 text files as context for the council (sent to the council's AIs; shown in Chat).
- Tests: 5 new Rust unit tests (library), 7 new JS tests; Playwright run of the real app with mocked Tauri for upload, drop, tags, search, context, plan → approve → run, trash, and context reaching the AI call.

## 2026-12-14 — v0.10.0 Council round in Chat (step 2, Claude)
- New `app/src/council-round.js`: one round = every council member answers independently (max 3 in parallel) → one free member critiques → a chair writes the final answer. Claude (via Claude Code) can be off, chair only (1 Claude call per round, default) or full member + chair (2 calls).
- Fallbacks: rate-limited/failed members are skipped and noted; if the chair fails the next free member chairs; if all chairs fail the first answer is shown. Every prompt message stays under the Rust 12,000-character limit.
- AI-verbindingen: "＋ Aan raad" per model (max 8 free members, duplicates and paid OpenRouter models refused), "Jouw raad" grouped 5/5/5/5 by region, Claude role selector.
- Chat: mode selector (Council-ronde / Lokaal model), live progress, and "Bekijk het overleg" with every member's answer, the critique and notes. Profile and personal memories are NOT sent to cloud AIs; only project name, description and instructions.
- Tests: 10 new unit tests (council-round); Playwright run of the real app with mocked Tauri: members added, duplicate refused, round with one rate-limited member, critique by a free member, Claude chairs once, no profile/memory text in any AI call, no page errors.

## 2026-12-14 — v0.9.0 AI connections (step 1, Claude)
- Fixed the Windows CI compile error (E0433 `the_council_lib`) by adding the Tauri 2 `[lib]` section to Cargo.toml.
- Added `app/src-tauri/src/providers.rs`: OpenAI-compatible adapter for free cloud tiers (Groq, Google Gemini via AI Studio, OpenRouter `:free` models only) with fixed HTTPS base URLs, input validation and Dutch error messages for 401/404/429/5xx.
- API keys are stored in Windows Credential Manager via the `keyring` crate; they never enter SQLite, WebView state, backups or logs.
- Added a "programs on this PC" adapter for Claude Code (`claude -p`, uses the owner's Claude subscription) and Gemini CLI. The prompt is sent over stdin, never as a command-line argument; 240 s timeout.
- Added the "AI-verbindingen" page: save/delete keys, load models, test each connection, and a per-region overview (5/5/5/5) of which models the connections can supply. Seat assignment itself is not changed (next step).
- Tests: 9 new JS tests (connections), 8 new Rust unit tests (providers). Real provider calls and the CLI path still need validation on Windows with real keys.

## 2026-12-14 — AI collaboration protocol v1.0
- Added root AGENTS.md as mandatory cross-agent instructions for Claude, ChatGPT, Copilot, Cursor and local agents.
- Added AI_CONTEXT_PACK.md as a compact uploadable project briefing.
- Added AI_COLLABORATION_PROTOCOL.md with onboarding, task ownership, branch isolation, communication format, approvals, security and handoff rules.
- Added GitHub issue and pull request templates for scoped AI tasks and evidence-based change reports.
- Updated README and AGENT_HANDOFF to direct every new contributor to the same onboarding flow.

## 2026-12-14 — v0.8.1 project context and searchable logs
- Added editable per-project descriptions and persistent AI instructions.
- Added full-text search across the locally loaded conversation log and a dedicated JSON log export.
- Updated app and contributor documentation with current SQLite and log behavior.

## 2026-12-14 — v0.8.0 durable local workspace
- Added a bundled SQLite database in the native Rust layer for the complete workspace snapshot.
- Enabled WAL mode, a busy timeout, immediate write transactions and expected-revision checks to reject stale writes from concurrent project windows.
- Made SQLite authoritative after startup; localStorage is retained only as a best-effort cross-window signal and migration fallback.
- Added safe recovery that reloads the latest persisted snapshot after a revision conflict and asks the user to reapply unsaved edits.
- Added dependency-free Node ICO generation in the Windows workflow and configured the Tauri bundle icon.
- Updated backup compatibility and reset behavior for the expanded workspace schema.
- Validation still pending: latest Windows CI, SQLite runtime behavior, concurrent-window conflict flow and installer artifact.

## 2026-12-14 — v0.7.0 shared workspace foundation
- Added project creation and project-scoped chat context.
- Added central personal profile for reuse across projects, with ask-first consent before sharing profile context with the selected local model.
- Added project-tagged local conversation logs for user messages, assistant replies and errors.
- Added project progress cards with a visual progress bar and manually editable phase/percentage.
- Added native Tauri command to open a project in a separate desktop window and best-effort localStorage refresh between windows.
- Added roadmap and contributor handoff notes, including the need to migrate from localStorage to SQLite for reliable concurrent writes and durable searchable logs.

# Changelog

All notable project and application changes are recorded here. Entries distinguish committed work from verified test/release results.

## 2026-12-14 — v0.6.0 local AI chat foundation
- Added a Rust adapter for Ollama model discovery and chat, fixed to the local loopback address `127.0.0.1:11434`.
- Added local model selection in Settings and real chat replies through Ollama; bounded conversation history and explicitly saved memory are passed as context.
- No model is bundled; users must install Ollama and download a local model. No Council cloud API or tool execution is enabled.
- Cloud-labelled model names are filtered; custom aliases in Ollama may still proxy cloud models, so offline use requires a truly local model.
- CI verification of the new Rust/Vite/Windows integration is pending.

## 2026-12-14 — v0.5.0 local data and roster hardening
- Strengthened the fixed 20-seat roster validator: unique stable IDs, valid bloc/pin values and unique active candidate assignments.
- Expanded automated tests for malformed and duplicate roster state.
- Added versioned JSON backup export and validated restore with file-size guard and explicit overwrite confirmation.
- Added defensive defaults when loading older or incomplete local state.
- Added the missing Windows ICO application asset after CI identified the packaging blocker; rerun packaging to verify the fix.
- Prevented deletion of active roster members and made stale seat proposals expire safely.
- Hardened assignment checks to use canonical roster state rather than trusting caller-supplied seat copies; added a spoofed-seat regression test.
- CI verification of this commit is pending; do not infer passing tests from earlier runs.

## 2026-12-14 — v0.4.0 workspace UI foundation
- Added chat workspace in local-note mode; no AI provider response is simulated.
- Added explicit local memory management with add/delete and local persistence.
- Added voice and screen-sharing pages with clearly disabled controls until integrations exist.
- Added learning center for AI agents, workflows, Git, permissions, verification and cost control.
- Added self-improvement workflow explainer for multi-agent repository contributions.
- Updated roadmap and AI contributor handoff with accurate implementation boundaries.

## 2026-12-14 — v0.3.0 development
- Added Tauri 2 desktop application shell and local-first management dashboard.
- Added 20 geographic seat placeholders and candidate/approval workflows.
- Added 5/5/5/5 roster policy module and Node tests for bloc allocation, pinned seats, same-bloc assignment and duplicate assignment.
- Aligned Vite development server port with Tauri configuration.
- Added local activity timeline and JSON state export.
- Added AI handoff guide and curated Council-specific user decision/conversation log.
- Added granular provider permission and free-first task failover policy.
- Added three visual directions: Future Command, The Round Table and Modern Hybrid.
- Added Windows GitHub Actions workflow. Build outcome pending; no installer release claimed.
- No AI provider integration, screen capture, voice, all-20 orchestration, signed background updater or production release is claimed.

## 2026-12-14 — v0.2.0 documentation baseline
- Defined fixed 20-seat 5/5/5/5 geographic allocation.
- Documented candidate observatory, user-controlled roster changes and same-bloc benchmark replacement proposals.
- Documented Council-wide improvement board with mandatory user approval.

## 2026-12-15 — Response validation, smart chair ranking, provider hardening & more European Council members (Issue #29, Antigravity)
- **Response Guard (`app/src/response-guard.js`)**: validates and sanitizes every model answer, critique, and final synthesis before display — strips `<think>...</think>` blocks cleanly and rejects empty output, raw control characters, `U+FFFD` replacement characters, leaked chat-template tokens (`<|im_start|>` etc.), raw API JSON envelopes, repetition loops, and garbled multilingual/mixed-script corruption (including the real-world `allam-2-7b` `"zoeken‒cijbijdrager"` bug from Issue #29).
- **Smart Chair Ranking & Failover (`app/src/council-round.js`, `app/src/specialist-teams.js`, `app/src/council-chat.js`)**: ranks Dutch-capable strong models above tiny/niche 7B models for chair synthesis, automatically fails over to the next valid chair if synthesis is corrupted, and clearly displays contributors vs. synthesizer in `councilDetails`.
- **Provider & Model Filtering (`app/src-tauri/src/providers.rs`, `app/src/connections.js`)**: filters out `allam`, `playai`, `orpheus`, `safeguard`, `compound`, `bge-`, `nomic-` from chat model lists; extends `parse_chat_response` to support array-of-text-parts, provider error envelopes, `content_filter`, and corrupt byte rejection; reads CLI stdout/stderr lossily as raw bytes so Windows console encoding cannot discard output; adds `pharia` to Europa classification and clarifies Mistral's free Experiment plan (5+ EU models).
- **More European Members & Bigger Bench (`app/src/observatory.js`, `app/src/council-round.js`)**: adds 5 verified 1-click European GGUF Ollama downloads (**EuroLLM 🇵🇹**, **Apertus 🇨🇭**, **Bielik 🇵🇱**, **Salamandra 🇪🇸**, **Teuken 🇩🇪**) alongside **Mistral 🇫🇷** (6 European countries total, €0); fixes `autoArrange` to pass `prefs` into `availability(o, prefs)` so existing/local models are never dropped; adds an actionable Dutch Europa quick-recruit banner + `#obs-filter-eu` button whenever Europa has `< 5` seats filled; expands reserve bench `MAX_BENCH` from 40 to 100 while strictly preserving the 5 Europa / 5 Azië / 5 Amerika's / 5 Andere regio's (20 active seats) invariant.
- Tests: `npm --prefix app test` (`node --test`: 109/109 pass, 7 new tests in `response-guard.test.js` and `observatory.test.js`); `npm --prefix app run build` (`vite build`, 32 modules, 1.09 s) pass; Rust unit tests in `providers.rs` verified via Windows CI.

## Unreleased — mergeklaar-criteria: één review is voldoende
- Voor de mergeklare-PR-tabel in AGENTS.md geldt voortaan: minstens 1 reviewer keurt goed zonder openstaande blokkerende bevindingen. Alle gepushte wijzigingen worden achteraf nog gereviewed voor verbeteringen.
