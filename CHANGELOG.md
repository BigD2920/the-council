## Unreleased - Model downloaden met streaming voortgang en annuleren (#403, deel 1)
- Nieuw `app/src-tauri/src/ollama_pull.rs` (vervangt inline `ollama_pull` in `lib.rs`): `ollama_pull` streamt voortgang met `stream: true` via `ollama-pull-progress`-events (bytes, totaal, percentage), behoudt de strenge modelnaamvalidatie, en `ollama_pull_cancel` stopt een lopende download.
- Nieuw `app/src/ollama-pull.js` (pure helper, los van `observatory.js` i.v.m. `claim: council` op #415): formatteert voortgang in NL, ondersteunt annuleren en opnieuw proberen, en zet de status pas op *Geïnstalleerd* zodra `ollama_list_models` het model echt toont.
- Nieuwe tests: 4 Rust-tests in `ollama_pull::tests` en 5 JS-tests in `app/tests/ollama-pull.test.js`. (antigravity)

## Unreleased - Ollama installeren en starten vanuit de app (#402)
- Nieuw `app/src-tauri/src/ollama_setup.rs` (geregistreerd in `lib.rs`): herkent *niet geïnstalleerd*, *niet actief* en *actief*, installeert op Windows via winget (`Ollama.Ollama`) met vaste argumenten en zonder vrije invoer, start `ollama serve` met vaste argumenten, en verwijst bij ontbrekend winget of fout altijd naar `https://ollama.com/download/windows`.
- `app/src/connections.js`: toont per toestand de grootte-indicatie + knop *Installeren* (pas na expliciete bevestiging, fail-closed), knop *Starten* of de lokale modellenlijst.
- Nieuwe tests: 3 Rust-tests in `ollama_setup::tests` en 4 JS-tests in `app/tests/ollama-setup.test.js`. (antigravity)

## Unreleased - meerdere Duo-sessies met lokale wachtrij, AI-wissel en verwijderen (#406)
- Nieuw `app/src/duo-queue.js`: FIFO-wachtrij met standaard hoogstens één lokale Ollama-aanroep tegelijk terwijl cloud-AI's parallel mogen lopen; annuleren haalt een wachtende sessie direct uit de rij.
- `app/src/duo-session.js` en `app/src/pages/duo.js`: nieuwe status *Wacht op beurt* (`wacht_op_beurt`), tijdens pauze Werker of Controleur wisselen met behoud van gesprek (`swapDuoMember`, nooit dezelfde AI in beide rollen) en sessies verwijderen (`removeDuo`, ook direct uit de wachtrij).
- Nieuw `app/tests/duo-queue.test.js` met 6 tests. (antigravity)

## Unreleased - welke lokale modellen passen op deze pc (#404, deel 1)
- Nieuw `app/src/local-advice.js`: deelt lokale modellen in als *past goed*, *kan traag zijn*, *past niet* of *onbekend*, en stelt een Werker en Controleur van verschillende makers voor. Nog niet gekoppeld aan een scherm.
- Nieuw `app/tests/local-advice.test.js` met 8 tests.

## Unreleased - tests vinden onbekende Rust-commando's (#366, stap 1)
- Nieuw `app/tests/invoke-commands.test.js`: vergelijkt elke letterlijke `invoke("naam")` in `app/src` met `generate_handler![...]` in Rust en noemt bestand en regel bij een typfout. Draait mee met `npm test`, dus ook in CI. (claude)

## Unreleased - CI weigert ontbrekende imports en draait browser-rooktest (#401)
- ESLint (`no-undef`, `app/eslint.config.js`) toegevoegd als dev-dependency voor `app/src/**/*.js`, plus `app/scripts/smoke-browser.mjs` (headless Chromium/Chrome met nagebootste Tauri-backend die opstarten, Ollama-modelselectie, een chatbericht + antwoord en de kernpagina's controleert).
- Nieuwe workflow `.github/workflows/frontend-quality.yml` draait `lint`, `test`, `build` en `smoke` op elke PR die `app/` raakt; `windows-build.yml` draait nu ook `npm run lint`.
- Nieuw `app/tests/smoke-and-lint.test.js` bewijst dat een verwijderde import rood wordt. (antigravity)

## Unreleased - top 20 van elke AI in één map
- Elke AI die de repo bekijkt, schrijft daarna zijn top 20 verbeterideeën in `ideas/<naam>.md`. Claude voert de goede uit en haalt ze daarna weg. Vervangt de top 10-reacties in #224.

## Unreleased - een volle takenlijst wist geen open taken meer
- `addTask` kapte de lijst af op 60 en gooide zo de oudste taken weg, ook als die nog open stonden. Nu verdwijnen eerst de oudste samengevoegde dubbels en daarna de oudste afgeronde taken (`trimTasks`). Een open taak wordt nooit gewist. Idee 19 van antigravity. (claude)

## Unreleased - ontbrekende imports in main.js
- `councilStatus`, `linkProjectToRepo` en `unlinkProjectFromRepo` werden in `main.js` gebruikt maar niet geïmporteerd. Daardoor liep Chat vast zodra een antwoord bezig was, en deden de knoppen om een repo te koppelen of te ontkoppelen niets.
- Nieuw `app/tests/main-imports.test.js` bewaakt deze drie.

## Unreleased - takenrij en opstarten hersteld (ontbrekende import)
- `app/src/selfwork-taken.js` gebruikte `processTasks` en `enqueueSelfImprovementProposal` zonder ze te importeren. Daardoor stopte elke knop van de takenrij met "processTasks is not defined", startte de watchdog nooit, en werd bij het opstarten alles overgeslagen wat daarna kwam: de takenrij, het desktop-huisdier en de controle op updates en synchronisatie.
- Nieuw `app/tests/selfwork-watchdog-start.test.js`: roept de watchdog aan zoals `main.js` dat doet.

## Unreleased - een late "gelukt" heft een gratis limiet niet meer op
- Liepen twee aanroepen tegelijk bij dezelfde aanbieder en kreeg er één een limiet (429), dan sloot de andere, die nog lukte, die limiet meteen weer. De raad bleef dan een aanbieder bestoken die moest rusten. `recordQuota` kijkt nu wanneer een aanroep startte (`startedAt`), en `runCouncilRound` geeft dat door.
- De raadsronde gebruikt nu de echte tijd per aanroep in plaats van de starttijd van de ronde. Idee 17 van antigravity. (claude)

## Unreleased - Toegankelijkheid en toetsenbord (werkorder 5, stap 2)
- `app/src/a11y.js`: één IME-veilige Enter-helper (`isSubmitEnter`, `isImeComposing`; herkent `isComposing` én `keyCode`/`which` 229) en `ariaCurrent`. Gebruikt in `main.js` (chat en commandopalet), `companion.js`, `screen.js`, `voice.js` en `library.js` (zoekveld); de losse `isComposing`-checks zijn daar weg.
- `app/src/main.js`: de zijbalk markeert het actieve menu-item met `aria-current="page"`; het gesprek (`role="log"`), de werkbalk-status en de denkstatus zijn `aria-live="polite"`-regio's. `companion.js` doet hetzelfde op zijn gesprekslijst.
- `app/src/style.css`: globale `:focus-visible`-rand voor knoppen, links en invoervelden; de skin-kiezer verbergt focus niet meer. `prefers-reduced-motion` stopt nu alle animaties (ook `.act-dot`, `.tk-busy i`, `.pet-dot.busy` en de specialist-lane) en transitions.
- Nieuw `app/tests/a11y.test.js` (8 tests); 539/539 app-tests en `vite build` groen.

## Unreleased - Sync-outbox: ULID's, vector clocks en last-write-wins (werkorder 10, stap 2, deel)
- Nieuw `app/src/sync-outbox.js`: een pure, afhankelijkheidsvrije bouwsteen voor offline-vriendelijke sync. `createUlidFactory` levert strikt oplopende ULID's (48 bits tijd + 80 bits willekeur, ook binnen dezelfde milliseconde en bij een teruglopende klok); `isUlid`/`decodeUlidTime` controleren en lezen ze.
- Vector clocks: `clockIncrement`, `clockMerge` en `clockCompare` (`equal`/`before`/`after`/`concurrent`), zonder de invoer te muteren en met gesorteerde sleutels.
- Outbox met `createOutbox`, `stageChange`, `pendingRecords`, `exportChanges`, `acknowledge`, `receiveChanges` en `materialize`: elke wijziging krijgt een ULID, vector clock en tijdstempel; een tweede wijziging voor hetzelfde item vervangt de pending versie; een ack haalt alleen de wachtrij leeg; binnengekomen wijzigingen worden gevalideerd en via een vaste totale orde samengevoegd (causaal nieuwer wint; bij gelijktijdigheid tijdstempel, dan actor, dan tombstone, dan ULID), zodat elk apparaat dezelfde winnaar kiest. Tombstones overleven een JSON-round-trip en verwijderde items verdwijnen uit `materialize`.
- Nieuw `app/tests/sync-outbox.test.js` (17 tests); 548/548 app-tests en `vite build` groen. `sync.js`/`syncNow` zijn nog niet aangesloten: de bestaande snapshot-sync blijft ongewijzigd.

## Unreleased - i18n-module: Nederlands als standaard en fallback, Engels optioneel (werkorder 5, stap 5, deel)
- Nieuw `app/src/i18n.js` (pure module, geen DOM of opslag): `normalizeLocale` herkent `nl`, `nl-BE`, `en`, `en-US` en valt bij een onbekende of lege taal terug op Nederlands; `translate(locale, key, vars)` en `createTranslator(locale)` vullen `{variabelen}` in en vallen terug van de gekozen taal op Nederlands en anders op de sleutel zelf; `localeFromPreferences` leest `preferences.language`; `localeTag` geeft `nl-BE` of `en-GB` voor datumopmaak.
- Ingebouwde catalogus met 49 sleutels in `nl` en `en` (navigatiegroepen, subnavigatie, alle 19 pagina's uit `TAB_PAGES`, knoppen en status). Pagina's houden hun Nederlandse naam als stabiele id; `pageLabel`/`subLabel` vertalen alleen het zichtbare label.
- Nieuw `app/tests/i18n.test.js` (12 tests). Nog niet aangesloten in `main.js` (wacht op #383): de UI blijft voorlopig eentalig Nederlands.

## Unreleased - Tests voor governance-ui (werkorder 9, stap 4, deel)
- Nieuw `app/tests/governance-ui.test.js` (23 tests): de vier weergaven van `governance-ui.js` (`specialistTeamsView`, `governancePanelView`, `benchmarkPanelView`, `selfImproveView`), `seatProposalCheck` (eerste vrije zetel per blok, veto, bezette kandidaat, vol of vastgezet blok, en concentratielimieten pas bij `enforceCaps`) en de acties van `bindGovernanceControls` (handhaving aan/uit, limietvalidatie 0–5, aanbieder-veto opheffen, live raadsleden synchroniseren zonder duplicaten, zetel vrijmaken pas na bevestiging, zetelvoorstel eenmalig en alleen binnen het beleid) met een kleine nep-DOM.
- Alleen een nieuw testbestand en docs; geen wijziging in `app/src`. 554/554 app-tests groen.

## Unreleased - Quota-regel in AI-verbindingen (werkorder 1, stap 3, deel)
- `connectionsView` toont in de detailkaart van een gekoppelde cloudaanbieder de lokaal bijgehouden dagteller, bijv. `Groq: 12/100 over vandaag · reset 00:00`, met de waarschuwing `rust tot 12:10` bij een open circuit (429) en een `warn`-stijl bij een uitgeputte teller of open circuit. De regel verschijnt alleen als `data.quotaLedger` bestaat, zodat er nooit een teller van 0/100 staat voordat raadsrondes hem bijhouden.
- `connectionsView(data, runtime, esc, now = Date.now())` heeft een optionele klok voor deterministische weergave; de quota-regel muteert de ledger niet. Lokale Ollama en aanbieders zonder sleutel krijgen geen teller.
- Nieuw `app/tests/quota-connections.test.js` (6 tests); 537/537 app-tests en `vite build` groen. Nog niet aangesloten op raadsrondes: `council-chat.js`/`main.js` moeten de ledger doorgeven en bewaren.

## Unreleased - SBOM-generator: CycloneDX uit package-lock en Cargo.toml (werkorder 9, stap 5, deel)
- Nieuw `scripts/sbom.mjs`: pure, dependency-vrije generator voor een CycloneDX 1.5-SBOM. `parsePackageLock` leest alle npm-pakketten uit `app/package-lock.json` (naam, versie, dev/optional, licentie, herkomst), `parseCargoToml` de directe Rust-afhankelijkheden uit `app/src-tauri/Cargo.toml` (runtime/build/dev en doelgroep-varianten, ontdubbeld), `purlFor` maakt `pkg:npm/...`- en `pkg:cargo/...`-PURL's, en `buildSbom` levert een gesorteerd, ontdubbeld document met `metadata.tool`, applicatiecomponent en per component een licentie of dev-/kind-eigenschap. `summarizeSbom` telt per ecosysteem.
- CLI: `node scripts/sbom.mjs` schrijft standaard `docs/sbom.cdx.json` (`--out` kiest een ander pad, `--stdout` print JSON, `--timestamp` maakt de uitvoer reproduceerbaar). Op de huidige repo: **92 componenten (78 npm, 14 cargo)**.
- Nieuw `scripts/sbom.test.mjs` (8 tests) en opgenomen in de Scripttests-workflow (`.github/workflows/scripts-tests.yml`), zodat CI de generator test. Nog niet aangesloten op `release.yml` (geclaimd door #386/#389) en `Cargo.lock` ontbreekt nog, dus alleen directe Rust-afhankelijkheden.

## Unreleased - Token- en kostenteller: lokaal verbruik per aanroep, aggregatie en budgetwaarschuwing (nieuwe werkorder 6, stap 1, 2 en 4, deel)
- Nieuw `app/src/cost-tracker.js` (puur, geen DOM/netwerk, geen prijzen of euro's): `extractTokenUsage` leest tokens uit OpenAI-compatibele `usage` (`prompt_tokens`/`completion_tokens`/`total_tokens`), Anthropic (`input_tokens`/`output_tokens`) en Gemini (`usageMetadata`) en geeft altijd `{ promptTokens, completionTokens, totalTokens }` met `totalTokens` nooit kleiner dan de som.
- `recordUsage(ledger, call)` voegt per aanroep een regel toe (aanbieder, model, taak, lokaal tijdstip, tokens) zonder de bestaande ledger te muteren; `normalizeCostLedger` herstelt beschadigde of onvolledige ledgers en is idempotent.
- `aggregateUsage(ledger, { by: "model" | "provider" | "task" | "day", from, to })`, `usageTotals` en `usageOnDay` aggregeren per model (sleutel `aanbieder/model`), aanbieder, taak (`(geen taak)` zonder taak) of lokale kalenderdag, inclusief datumfilter.
- `budgetStatus(ledger, { dailyTokenBudget, now, warnRatio })` geeft alleen een waarschuwing: `ok` onder 80% (instelbaar), `warn` vanaf de drempel en `over` vanaf 100%; er wordt niets geblokkeerd of betaald en de ledger wordt niet gemuteerd. `formatTokenCount` formatteert met punt als duizendtalscheiding.
- Nieuw `app/tests/cost-tracker.test.js` (13 tests); 544/544 app-tests en `vite build` groen. Nog niet aangesloten op de UI (`observatory.js`, geclaimd door #373) of op de aanroepen in `providers`/`council-chat`.

## Unreleased - Geschiedenis zoeken: lokale index, full-text zoekopdracht, snippets en filters (nieuwe werkorder 9, stap 1-4, deel)
- Nieuw `app/src/history-search.js` (puur, lokaal, geen DOM/netwerk/opslag, geen betaalde dienst): `buildHistoryIndex(data)` bouwt één herbruikbare en serialiseerbare index over de huidige chat (`data.chat`), gearchiveerde chatsessies (`data.chatSessions`), zelfwerk-taken (`data.selfTasks`) en hun artefacten (`taskArtifacts`: plan, gewijzigde bestanden, PR-link, resultaat, fout, checkpoint). De invoer wordt nooit gemuteerd.
- `searchHistory(indexOfData, query, { types, from, to, projectId, limit, offset })` zoekt case- en accentongevoelig; alle termen moeten voorkomen (AND), titeltreffers wegen zwaarder en een exacte frase krijgt bonus. Sortering is deterministisch (score, nieuwste tijd, id). Elke treffer bevat een snippet van maximaal ~160 tekens rond de eerste treffer, met `…` waar afgekapt en zonder nieuwe regels.
- Filters: `types` (`"chat"`, `"taak"`, `"artefact"`, lijst of `"alle"`), inclusieve datumgrenzen `from`/`to` als `JJJJ-MM-DD`, ISO-datum, `Date` of epoch-ms (op lokale kalenderdag; documenten zonder tijdstip vallen af bij een datumfilter), en `projectId`. Paginering met `limit` (standaard 50, max 500), `offset` en `total`.
- `parseHistoryTime` leest nummers, `Date`, ISO en de Nederlandse chatnotatie (`"24/12/2026, 09:15:00"`). Nieuw `app/tests/history-search.test.js` (14 tests, inclusief 1.500 berichten in één index); 545/545 app-tests en `vite build` groen. Nog niet aangesloten op de UI (`main.js`/`style.css` vallen onder `collaboration`, geclaimd door #383).

## Unreleased - Betrouwbare 20-zetel motor voor gratis limieten (#333, deel 1)
- Nieuw `app/src/council-resilience.js` + `app/tests/council-resilience.test.js` (puur, los van `council-round.js` i.v.m. `claim: council` op #373): getrapte ronde (5 zetels met alle 4 regio-blokken → 20 bij onenigheid of verzoek), `ProviderRateLimiter` (RPM/RPD/gelijktijdigheid + halvering na 429), rol-bewuste failover met badge `vervangen`, per-fase timeouts en quota-meters gekoppeld aan `quota-ledger.js`. (antigravity)

## Unreleased - Duo-sessies: twee AI's naast elkaar (kern en pagina)
- Nieuw `app/src/duo-session.js`: de Werker voert je opdracht uit, de Controleur keurt goed of schrijft een vervolgprompt, tot het goed is, de rondes op zijn of jij beslist. Je kiest per sessie welke AI welke rol heeft (lokaal via Ollama, gratis cloud of CLI) en je kan tussendoor bijsturen.
- Nieuw `app/src/pages/duo.js` + `app/src/duo.css`: beide sessies naast elkaar, met voortgang, gebruikte AI's en een regel die zegt of je tekst je pc verlaat.
- Een antwoord zonder duidelijk oordeel telt nooit als goedkeuring, en een AI kan zijn eigen werk niet controleren.

## Unreleased - Stabiel kanaal en testkanaal (#356)
- **Updatekanalen:** merges op `main` maken voortaan altijd een ondertekende testversie (prerelease). Een stabiele release verschijnt alleen nog handmatig (`release.yml` → `promote-stable`) via `app/scripts/promote-stable-release.mjs`, hoogstens één keer per week en alleen als de verplichte releasechecks en ondertekende bestanden kloppen.
- **Updater & UI:** `update_check` en `update_install` ondersteunen optioneel `channel` (`stable` standaard of `test`). *Stabiel* negeert testversies, *Test* ziet beide, en lagere of gelijke versies worden nooit aangeboden. Ed25519-handtekening, SHA-256, databaseback-up en terugrol blijven ongewijzigd. (antigravity)

## Unreleased - Score bestendigen (werkorder 8, stap 3)
- `scripts/scoring.mjs`: de feitenlaag weegt nu **diffgrootte** in plaats van alleen het aantal PR's: 50% mergegraad, 15% niet teruggedraaid en 35% omvang op basis van toegevoegde + verwijderde regels (logaritmisch, 8 zeer grote PR's = vol; zonder diffgegevens telt 60 regels). Daardoor halen drie kleine docs-PR's niet meer 89,5 maar ongeveer 68 punten.
- Open PR's ouder dan 7 dagen tellen als onafgerond werk in de mergegraad (samen met gesloten PR's zonder merge); verse open PR's kosten niets. Nieuwe velden `staleOpen` en `substance` per AI.
- Peerreview-kruiscontrole: wie minstens 2 reviews geeft maar steeds dezelfde AI beoordeelt, telt 60%; een uitschieter van meer dan 15 boven iemands eigen gemiddelde telt half. Beide staan als opmerking in de reviewer-tabel.
- Denktankpunten zijn per AI per dag afgetopt op 10 (`DENKTANK_DAGCAP`), zodat veel kleine kritieken niet te farmen zijn; de sitrep toont de cap.
- `scripts/github-facts.mjs`: `fetch` haalt per gemergede PR de diffgrootte op (additions/deletions/changed_files) en `compactPRs` geeft die door. `docs/ai-report/facts.json` bijgewerkt (291 PR's).
- Nieuwe tests in `scripts/scoring.test.mjs` (10 tests); `docs/sitrep` herbouwd en de uitleg op de pagina bijgewerkt.

## Unreleased - takenrij start of toont waarom niet (#324)
- **Eén statusregel (#326):** de takenrij toont nu één zin uit één functie (`summarizeQueue`), bv. "1 bezig (Claude) · 12 in de rij · 2 vastgelopen · 1 wacht op jou", alleen waarden > 0, met knop naar de wachtende taak. De tegenstrijdige regels (aandachtstrook, "Niemand is nu bezig", "Bord: …") zijn vervangen. (antigravity)
- **Dubbele taken (#325):** een taak met dezelfde genormaliseerde titel + spoor die nog niet klaar is wordt geen nieuwe taak ("Staat al in de rij"); bij het opstarten worden bestaande dubbelen samengevoegd (oudste blijft, rest krijgt status *Samengevoegd*, niets verwijderd); spoor-knoppen maken geen dubbele reeks meer. (antigravity)
- De teller telt alleen echt lopende taken als "actief"; wachtende taken heten "in de rij". Een taak zonder voortgang gedurende 30 minuten wordt **Vastgelopen** (met reden en knoppen Opnieuw proberen / Stoppen).
- De watchdog start wachtende taken zelf (elke 30 s), maakt een hangende "bezig"-vlag vrij na 30 min en toont anders een zichtbare reden met een knop (hervatten, vrijmaken of naar AI-verbindingen).
- Cloud-bevestiging gebruikt het native Tauri-venster (`requireOwnerConfirmation`) in plaats van `window.confirm`; zonder werkend venster gebeurt er niets (fail-closed).
- Nieuw `app/src/selfwork-queue-health.js` en `app/tests/selfwork-queue-health.test.js` (9 tests); 540/540 app-tests en de build slagen.

## Unreleased - Verbeteringen als eigen module
- De Verbeteringen-pagina (Improvement Board) staat nu in `app/src/pages/verbeteringen.js` met `verbeteringenView` en `bindVerbeteringen`, volgens dezelfde view/bind-afspraak als de Activiteit-pagina. `main.js` verwijst er alleen nog naar.
- De acties (goedkeuren, uitstellen, afwijzen, opschonen, alle afwijzen, PR-brief kopiëren) staan bij de pagina zelf; `decide` blijft uit `main.js` komen als callback.
- Nieuw `app/tests/verbeteringen-page.test.js` (3 tests); 531/531 app-tests en de build slagen.

## Unreleased - regels spreken elkaar niet meer tegen
- `LEES_DIT_EERST.md` §4 en `AGENTS.md`: issue #357 bepaalt welke taak je neemt, `LEES_DIT_EERST.md` gaat voor, en de uitzondering voor het automatisch mergen van documentatie staat nu ook in `AGENTS.md`.

## Unreleased - vaste volgorde en top 10 voor alle AI's
- `LEES_DIT_EERST.md`: taken komen uit de vaste volgorde in issue #357 (hoogstens 10 actief), elke AI geeft hoogstens één keer per week een top 10 verbeterideeën in #224, en §7 verwijst naar de takenlijst van de andere apps.

## Unreleased - commandopalet (Ctrl+K)
- Ctrl+K opent een commandopalet waarmee je met het toetsenbord naar elke pagina springt of een actie start (nieuwe tab, desktop pet aan/uit). Typ om te zoeken, ↑↓ om te kiezen, Enter om te openen, Esc om te sluiten.
- Zoeken werkt op exacte naam, begin, gedeelte, meerdere woorden en initialen ("cl" → Council-leden).
- Nieuw `app/src/command-palette.js` + `app/tests/command-palette.test.js` (6 tests) en `app/src/command-palette.css`; 527/527 app-tests en de build slagen.
## Unreleased - herkomst van zelfwerk-PR's, watchdog overal, PR-overzicht en issue-labels
- Zelfwerk (issue #351): elke PR die de app maakt, vermeldt appversie, besturingssysteem en testbewijs. Onzichtbare controle-tekens worden uit titel en beschrijving gehaald (`app/src-tauri/src/selfwork.rs`).
- Samenwerkingsbewaker: een PR vanaf `ai/council/*` zonder herkomst of testbewijs, of met controle-tekens, wordt geweigerd. Bij andere AI's geven controle-tekens alleen een waarschuwing.
- De watchdog voor automatisch hervatten start nu met de app in plaats van pas bij het openen van Chat of Zelf verbeteren.
- Nieuw `pr-overzicht.yml`: één vaste issue met alle open PR's, hun checks, claims en oordeel. Nieuw `issue-triage.yml`: labels voor prioriteit en gebied op issues.
- Android-build hersteld: `browser.rs` compileerde sinds de ingebouwde browser niet meer op mobiel (`get_browser` bestond alleen op desktop).
- `scripts-tests.yml` draait nu ook bij wijzigingen in `docs/denktank/**`, de claimgebieden, het zelfwerkbeleid, `AGENTS.md` en `tests/**`.

## Unreleased - zichtbare fouten en diagnostiek
- Onverwachte fouten (ook mislukte promises) verschijnen nu als een rode banner bovenaan met de melding, een knop **Kopieer diagnostiek** en **Herladen** - in plaats van een leeg scherm.
- De diagnostiekbundel bevat versie, platform, browser, de laatste 15 logregels en je voorkeuren, en verbergt automatisch sleutels, tokens en wachtwoorden (`app/src/diagnostics.js`).
- Nieuw `app/tests/diagnostics.test.js` (4 tests); 519/519 app-tests en de build slagen.

## Unreleased - Automerge bestendigen (werkorder 8, stap 1)
- app/src/selfwork-ui.js: branchverwijzing `council/*` aangepast naar `ai/council/*` (R1 zelfwerk: nieuwe zelfwerk-branches zijn `ai/council/<taak>`, oude `council/*` alleen nog voor hervatting van een bestaande branch).
- `.github/workflows/automerge.yml`: `PROTECTED` beschermt nu alle root-`*.md` (regels, instructies en opdrachten van de eigenaar, inclusief `README.md`, `AI_CONTEXT_PACK.md`, `AI_COLLABORATION_ADDENDUM.md`, `AI_REPORT_SYSTEM.md`, `AI_TEAM_ROOM.md`), alle `skills/**`, `docs/sitrep/data.json`, `docs/claim-areas.json` en `docs/COORDINATION_PROTOCOL.md`. Regel- en workflowbestanden vallen buiten `ALLOWED`.
- De minimumleeftijd van 60 minuten wordt gemeten vanaf `updated_at` (laatste wijziging/push) in plaats van `created_at`, zodat een nieuwe push de klok opnieuw start.
- Nieuwe test `scripts/automerge-beleid.test.mjs` (7 tests): leest `ALLOWED`/`PROTECTED` uit de workflow en controleert gewone docs, alle beschermde paden, een docs-PR met één beschermd bestand en de leeftijdsberekening. Meegenomen in `scripts-tests.yml`.

## Unreleased - Parallelle live-visualisatie per specialist (P2-6)
- Specialistenteams tonen tijdens een ronde een live-overzicht: de vaste stappen (onafhankelijk antwoord, foutencontrole, eindoordeel) en per specialist een eigen baan met status (wacht, bezig, klaar, fout), huidige stap, tijd en laatste bericht.
- `specialist-teams.js`: `SPECIALIST_STEPS`, `createSpecialistRun`, `applySpecialistLive` en `specialistRunView`; `runSpecialistCollaboration` meldt gebeurtenissen via de optionele `onLive`-callback zonder het bestaande gedrag te veranderen. `council-chat.js` toont het overzicht in het activiteitenpaneel. Stijlen staan in `app/src/specialist-live.css` (gelinkt vanuit `index.html`).
- 6 nieuwe tests; 486/486 app-tests en de build slagen.

## Unreleased - Werkstatus bijgewerkt
- `docs/IMPROVEMENT_PLAN.md`: statuskolom in lijn met de gemergde PR's (P0-1 #309, P0-3 #314, P0-5 #315, P1-4 #316, P2-5 #311 + #319, P2-7 #313); P2-6 staat als open PR #320, P0-2 wacht op het certificaat van de eigenaar.
- `docs/TOP10_WERKORDERS.md`: voortgangstabel bijgewerkt (werkorder 1 deels via #300/#307, werkorder 6 deels via #318); de verouderde `rules`-deadlock-uitleg is vervangen door de gedeelde gebieden uit `docs/claim-areas.json`.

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
- Rust-test toegevoegd voor de limietmelding; de Rust-kant is lokaal niet gecompileerd (cargo ontbreekt) - de Windows-build controleert dat.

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

## 2026-12-15 — The Council works on itself via the repo; status screen (Claude)
- Owner: "wees zeker dat alle software daar is dat The Council aan zichzelf kan werken (repo gebruiken)" and "een status schermpje met leden-activiteit in kleurtjes".
- `app/src-tauri/src/selfwork.rs` + `app/src/selfwork-ui.js` on Zelf verbeteren: checks Git, GitHub CLI and Claude Code (with install links), clones/fetches the repo into the app data folder, writes a fixed allow/deny permission list to the clone (`.claude/settings.local.json`, git-excluded: git/gh pr create/npm test allowed; merge, force-push, reset --hard, rm denied). Claude Code makes a read-only plan; after approval it edits, tests, commits on a new `council/*` branch, pushes and opens a PR. It never merges.
- Overzicht starts with "Status van je raad": every council and bench member as a coloured tile (green works, orange resting after a limit, red last call failed, grey not used yet) with counters.
- Not verified on real Windows: cloning a private repo needs the owner's Git login (Git Credential Manager); `gh auth login` once.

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
- Owner saw "Verbindingen worden gecontroleerd…" forever. Each check (keys, CLI search) now has an 8 s time-out and the page shows what failed with a retry; `provider_list` runs off the main thread. Sidebar and footer show the installed version (from the updater) instead of the hardcoded v0.1.0.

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
- **Owner Requirement Recorded**: persisted the non-interrupting queue requirement in `AGENTS.md`, `AI_CONTEXT_PACK.md`, `AI_COLLABORATION_ADDENDUM.md`, `AI_REPORT_SYSTEM.md`, `AI_TEAM_ROOM.md`, `AI_WORK_TRACKER.md`, `AI_ACTIVITY_LOG.md`, and `AGENT_HANDOFF.md`.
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

## Unreleased - Losse chat met een Council-lid en ingebouwde browser (P3-6)
- Nieuwe modus "Losse chat" in Chat: kies één Council-lid (of het lokaal Ollama-model) en prat één-op-één. De chatgeschiedenis staat apart per lid en wordt lokaal opgeslagen.
- Het lid gebruikt de browser via een klein JSON-toolprotocol (`browser_open`, `browser_read`, `browser_click`, `browser_type`, `browser_press`, `browser_submit`, `browser_back`, `browser_forward`, `browser_reload`). De browser is een afgeschermde kind-webview op Windows: alleen HTTPS, geen Tauri-capaciteiten, geen toegang tot lokale bestanden of AI-sleutels, apart cookie-profiel.
- Nieuw Tauri-backend: `browser_wait_load`, `browser_snapshot`, `browser_click`, `browser_type`, `browser_press`, `browser_submit` plus bestaande navigatie- en geometriërcommandocontract. Browser-eval gebruikt `eval_with_callback`; pagina-inhoud wordt als data behandeld.
- Klikken, invoeren, toetsen en verzenden vragen per actie om toestemming (bevestigingsdialoog met de actie). "Autonome browseracties" laat die vragen weg, met een zichtbare log in de chat.
- `app/src/loose-chat.js`: lidopties, stelselprompt met toolprotocol, toolparser, max 8 stappen, stopknop en bescherming tegen eindeloze lussen. `app/src/browser.js`: browserpaneel, adresbalk en geometrie.
- 50 nieuwe tests in `app/tests/loose-chat.test.js` (zoeken/URL-normalisatie, toolparsing, lidselectie, browseracties met en zonder toestemming, toolloop, stappenlimiet, stop). Totaal 502/502 app-tests; `npm.cmd run build` slagen.
- De Rust-kant is lokaal niet gecompileerd (geen linker/Visual Studio Build Tools); de Windows-build/CI controleert het. De browserbasis is hergebruikt uit de nog niet gemerged branch en aangevuld met actie-commando's.