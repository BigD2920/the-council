# Top 20 van antigravity
Datum: 2026-12-25 · Bekeken: `6d83019` (main)

## 1. Koppel `ollama_pull` met streaming, voortgangsbalk en annuleren (#403)
- Probleem: Lokale modellen downloaden blokkeert tot 3 uur zonder voortgang of annuleerknop.
- Bewijs: `app/src-tauri/src/lib.rs:453-475` stuurt `"stream": false` naar `/api/pull`.
- Oplossing: Gebruik streaming JSON-lines van `/api/pull`, emit `ollama-pull-progress`-events met percentage/bytes en ondersteun annuleren via een gedeelde abort-flag.
- Nut 5 · Werk 3 · Risico 2
- Klaar als: Een test-stream toont voortgangstussenstappen en een annuleeractie stopt de download netjes.
- Zekerheid: zeker

## 2. Koppel `council-resilience.js` in `council-round.js` (#333 deel 2)
- Probleem: De 20-zetel veerkrachtmotor (getrapt 5 → 20, RPM-limiter, failover-badge, timeouts) staat ongebruikt op `main`.
- Bewijs: `app/src/council-resilience.js` heeft 0 importers in `app/src/`.
- Oplossing: Laat `council-round.js` gebruikmaken van `ProviderRateLimiter`, `pickFailoverReserve` en `withTimeout` uit `council-resilience.js`, met behoud van de 5/5/5/5-balans.
- Nut 5 · Werk 3 · Risico 2
- Klaar als: Een integratietest in `council-round.test.js` bewijst dat een falende zetel met `vervangen`-badge wordt opgevangen zonder de ronde te blokkeren.
- Zekerheid: zeker

## 3. Koppel `local-advice.js` aan het download- en Duoscherm (#404 deel 2)
- Probleem: De pure adviesmodule voor geschikte lokale modellen wordt nergens in de UI gebruikt.
- Bewijs: `app/src/local-advice.js` heeft 0 importers in `app/src/`.
- Oplossing: Voeg een klein Rust-commando toe dat RAM en vrije schijfruimte opvraagt en toon de labels (*past goed*, *kan traag zijn*, *past niet*) bij modelkeuze en Duo.
- Nut 5 · Werk 2 · Risico 1
- Klaar als: Een test bewijst dat een 8 GB-pc een groot model als *past niet* markeert voordat er iets gedownload wordt.
- Zekerheid: zeker

## 4. Deel skills uit `skills/` automatisch tussen Werker en Controleur in Duo (#405)
- Probleem: De Duo-pagina geeft geen skills mee aan `runDuo`.
- Bewijs: `app/src/duo-session.js:136` accepteert `skills = ""`, maar `app/src/pages/duo.js` heeft 0 treffers voor `skills`.
- Oplossing: Laad relevante `skills/*/SKILL.md` via `skill-loader.js` en toon ze in een lijst "Gebruikt in deze sessie" boven beide kolommen.
- Nut 5 · Werk 2 · Risico 1
- Klaar als: Een Duo-test bewijst dat zowel Werker als Controleur exact dezelfde geselecteerde skilltekst ontvangen.
- Zekerheid: zeker

## 5. Streaming in Duo-sessies zodat antwoorden live verschijnen (#407)
- Probleem: Bij trage lokale modellen ziet de eigenaar pas iets als het hele antwoord af is.
- Bewijs: `app/src/duo-session.js:136` wacht op één volledige `ask`-promise; `app/src-tauri/src/lib.rs:477` (`ollama_chat`) streamt niet.
- Oplossing: Voeg optioneel streaming (`stream: true`) toe met Tauri-events en teken de tekst incrementeel in de linker- of rechterkolom.
- Nut 4 · Werk 3 · Risico 2
- Klaar als: Een mock-stream toont de eerste tokens in de UI voordat het eindbericht klaar is.
- Zekerheid: zeker

## 6. Wachtrij en max-1-tegelijk voor meerdere Duo-sessies (#406)
- Probleem: Meerdere lokale Duo's tegelijk laten een laptop met 1 GPU of CPU vastlopen.
- Bewijs: `app/src/pages/duo.js` en `app/src/duo-session.js` kennen geen gelijktijdigheidslimiet of wachtrijstatus.
- Oplossing: Voeg een centrale Duo-scheduler toe (standaard 1 lokale run tegelijk, met eerlijke wachtrijpositie en pauzeknop).
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Een test start 3 Duo's en bewijst dat er steeds hoogstens 1 tegelijk draait.
- Zekerheid: zeker

## 7. Koppel `history-search.js` aan Chat en zijbalk
- Probleem: De lokale zoekindex met snippets en filters staat klaar, maar geen scherm importeert hem.
- Bewijs: `app/src/history-search.js` heeft 0 importers in `app/src/`.
- Oplossing: Voeg een zoekveld toe in de zijbalk van Chat of het opdrachtpalet (`Ctrl+K`) dat alle opgeslagen gesprekken direct doorzoekt.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Zoeken op een trefwoord uit een ouder gesprek opent die sessie op het juiste bericht.
- Zekerheid: zeker

## 8. Koppel `cost-tracker.js` aan een transparante teller in AI-verbindingen
- Probleem: Het lokale verbruiks- en budgetoverzicht is gebouwd maar niet zichtbaar in de app.
- Bewijs: `app/src/cost-tracker.js` heeft 0 importers in `app/src/`.
- Oplossing: Registreer token- en aanroeptellingen per provider (met €0-waarschuwing als een limiet nadert) in `connections.js` en Chat.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Na een mock-ronde toont het paneel het aantal aanroepen en geschatte tokens per provider.
- Zekerheid: zeker

## 9. Koppel `sync-outbox.js` (ULID's + vector clocks) aan `sync.js` en vervang `msgKey`
- Probleem: De sync-laag gebruikt nog een kwetsbare fallback-sleutel (`text.slice(0, 200)`), slikt parsefouten stil in en benut `sync-outbox.js` niet.
- Bewijs: `app/src/sync.js:446` (`slice(0, 200)`), `app/src/sync.js:611,619` (lege `catch`), `app/src/sync-outbox.js` heeft 0 importers.
- Oplossing: Voeg een deterministische content-hash toe aan `msgKey`, log overgeslagen kapotte snapshots zichtbaar en stuur mutaties stap voor stap via `sync-outbox.js`.
- Nut 5 · Werk 4 · Risico 3
- Klaar als: Twee berichten met dezelfde 200 begintekens blijven beide behouden na sync, en een kapot JSON-bestand verschijnt als waarschuwing.
- Zekerheid: zeker

## 10. Zet een verplichte onafhankelijke Criticus-poort vóór zelfwerk-PR's
- Probleem: `council-round.js` laat hoogstens 2 critici draaien en `selfwork` mist een afgedwongen onafhankelijk oordeel vóór een PR.
- Bewijs: `app/src/council-round.js:342` (`targetCritics = ... ? 2 : 1`); geen verplichte review-poort in `bench/` of `selfwork`.
- Oplossing: Koppel `human-gate.js` en `action-executor.js` (nu beide 0 importers) aan een vaste stap waarbij een tweede model eerst `GOED` of `AANPASSEN` geeft vóór PR-opening.
- Nut 5 · Werk 4 · Risico 2
- Klaar als: Een zelfwerk-test weigert PR-opening wanneer de Criticus van hetzelfde model is of `AANPASSEN` geeft.
- Zekerheid: zeker

## 11. Verhoog het contextbudget voor antwoorden in `council-round.js`
- Probleem: Bij 20 raadsleden krijgt elk antwoord maar ~425 tekens in de kritiekronde (en ~325 in de synthese met kritiek), waardoor nuances en code wegvallen.
- Bewijs: `app/src/council-round.js:183-198` deelt `8500` resp. `6500` tekens door `answers.length` (met vloer `260`).
- Oplossing: Laat raadsleden naast een antwoord een korte kern (max 3 zinnen) geven of schaal naar gestructureerde per-groep-samenvatting zodat 20 leden echt meewegen.
- Nut 4 · Werk 3 · Risico 2
- Klaar als: Bij 20 lange antwoorden blijven de kernbeweringen van alle 20 behouden in de kritiek- en synthese-input.
- Zekerheid: zeker

## 12. Bouw een echte benchmark-runner voor `bench/tasks/`
- Probleem: `bench/tasks/` bevat 5 taakbestanden, maar er is geen automatische runner die vóór/na-kwaliteit bij zelfwerk meet.
- Bewijs: `bench/` bevat alleen `README.md` en `tasks/01-taal.json` t/m `05-systeem.json`.
- Oplossing: Voeg `bench/run.mjs` toe die een model of promptconfig tegen alle 5 taken draait en een compacte JSON-uitslag + regressiewaarschuwing geeft.
- Nut 4 · Werk 3 · Risico 1
- Klaar als: `node bench/run.mjs --mock` scoort alle 5 taken deterministisch en faalt bij een opzettelijke regressie.
- Zekerheid: zeker

## 13. Splits `app/src-tauri/src/selfwork.rs` (1842 regels) in kleinere modules
- Probleem: Eén groot Rust-bestand vergroot het risico op mergeconflicten en vertraagt reviews.
- Bewijs: `app/src-tauri/src/selfwork.rs` telt 1842 regels.
- Oplossing: Splits puur mechanisch in `selfwork/policy.rs`, `selfwork/git.rs`, `selfwork/cloud.rs` en `selfwork/commands.rs`, zonder gedragswijziging.
- Nut 4 · Werk 3 · Risico 2
- Klaar als: Alle bestaande Rust-tests in `selfwork::tests` blijven groen zonder gewijzigde testverwachtingen.
- Zekerheid: zeker

## 14. Controleer Frontend-naar-Rust commando-namen automatisch in CI (#366)
- Probleem: Een typfout in `invoke("...")` gaat nu langs ESLint `no-undef` heen.
- Bewijs: `app/src/main.js` en andere modules roepen Tauri-commando's aan als losse strings; `app/src-tauri/src/lib.rs:342` registreert de lijst in `generate_handler!`.
- Oplossing: Voeg een klein script toe dat alle string-literals in `invoke("...")` vergelijkt met `tauri::generate_handler![...]` in `lib.rs` (plus plugin-prefixen) en faalt bij onbekende namen.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Een test met `invoke("bestaat_niet")` laat het script falen; de echte repo slaagt met exit 0.
- Zekerheid: zeker

## 15. Visuele snapshots + contrastcheck per thema in `frontend-quality.yml` (#330)
- Probleem: De nieuwe rooktest controleert op fouten, maar nog niet op contrast of layout-regressies over alle thema's.
- Bewijs: `app/scripts/smoke-browser.mjs` draait nu alleen op 1280×800 en het standaardthema.
- Oplossing: Breid uit met een optionele `--screenshots`-modus (1280 px + 390 px) en axe-core/contrastcontrole als CI-artifact.
- Nut 4 · Werk 3 · Risico 1
- Klaar als: De CI-run uploadt snapshots voor desktop en mobiel en faalt bij een contrastfout van niveau *serious*/*critical*.
- Zekerheid: zeker

## 16. Koppel `i18n.js` en bundel-codesplitting in Vite (#368)
- Probleem: `i18n.js` wordt niet gebruikt en de Vite-build waarschuwt steeds dat chunks groter zijn dan 500 kB.
- Bewijs: `app/src/i18n.js` heeft 0 importers; `npm run build` geeft bij elke build een >500 kB chunk-waarschuwing.
- Oplossing: Gebruik dynamische `import()` voor zwaardere pagina's (`Observatory`, `Apps`, `Duo`) en vervang harde NL-labels stap voor stap via `i18n.js` (NL blijft standaard).
- Nut 3 · Werk 3 · Risico 1
- Klaar als: `npm run build` produceert losse page-chunks zonder de >500 kB waarschuwing en de rooktest blijft groen.
- Zekerheid: zeker

## 17. Voorkom stille race bij `RecordQuota` in parallelle raadsrondes
- Probleem: Bij parallelle aanroepen kan een reeds lopend verzoek dat nog slaagt een vers geopend HTTP-429-circuit van dezelfde aanbieder direct weer sluiten.
- Bewijs: `app/src/quota-ledger.js:188-189` verwijdert `circuits[id]` bij elke `ok && !isRateLimit`, ongeacht wanneer de aanroep startte.
- Oplossing: Bewaar een monotoon `epoch` of `openedAt` per circuit en sluit een `rate-limit`-circuit pas door een aanroep die ná het openen is gestart (of na afloop van `openUntil`).
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Een deterministische test met een vertraagd geslaagd verzoek naast een snelle 429 laat het circuit open staan.
- Zekerheid: zeker

## 18. Bouw één gedeeld voortgangspaneel voor Chat, Council-ronde en Duo (#408)
- Probleem: Chat, Council-ronde en Duo gebruiken verschillende voortgangsweergaven, terwijl `task-progress.js` en `turn-status.js` maar beperkt worden hergebruikt.
- Bewijs: `task-progress.js` heeft 1 importer, `turn-status.js` heeft 2 importers in `app/src/`.
- Oplossing: Maak één component met stappenlijst + "Gebruikt in deze sessie" (welke modellen, lokaal/cloud, welke skills) voor Chat, Council-ronde en Duo.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Alle drie schermen renderen dezelfde component en een snapshot-test controleert dat lokaal vs cloud duidelijk vermeld staat.
- Zekerheid: zeker

## 19. Ruim ongebruikte/tijdelijke `samengevoegd`-taken netjes op in een archieftab
- Probleem: De taaklimiet is 60 taken (`selfTasks`); samengevoegde dubbelen nemen alsnog een plek in die limiet in.
- Bewijs: `app/src/selfwork-taken.js` bewaart samengevoegde taken in dezelfde array als actieve/nieuwe taken met limiet 60.
- Oplossing: Laat de 60-limiet alleen gelden voor actieve en recente niet-samengevoegde taken (of bewaar een compacte samengevoegd-teller apart) zonder dataverlies.
- Nut 3 · Werk 2 · Risico 1
- Klaar als: Een test met 50 samengevoegde en 15 actieve taken bewaart alle 15 actieve taken.
- Zekerheid: zeker

## 20. Maak een herhaalbare pre-PR-controle voor `ai/council/`-branches
- Probleem: Dubbele en rode AI-PR's verbruiken gratis Windows-CI-minuten en reviewtijd.
- Bewijs: Recent stonden er 20+ PR's tegelijk open met o.a. dubbele PR's voor hetzelfde issue en ontbrekende imports op `main`.
- Oplossing: Voeg één lichtgewicht lokaal script toe dat vóór push `npm run lint`, relevante tests, verboden paden (`docs/council-selfwork-policy.json`), diff-limiet en open PR-claims controleert.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Het script weigert een bewust kapotte branch lokaal met exitcode ≠ 0 in onder 30 seconden.
- Zekerheid: zeker

## Niet nagekeken
- De privé-repo `BigD2920/ai-software-studio` (met de code van StudyBuddy, TeamPulse, Webshop Projectplanner, SneakPeak, JobHunter en Studio-launcher) is niet toegankelijk vanuit deze omgeving.
- Google Drive was niet gekoppeld aan deze sessie; de Drive-workflow is daarom niet bekeken.
- Echte Windows- en Android-runtimegedragingen (WebView2, Ollama-installatie, GitHub device-flow login) zijn hier niet live getest.
