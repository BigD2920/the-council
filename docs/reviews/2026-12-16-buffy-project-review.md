# Projectbrede codereview — Buffy — 2026-12-16

- **Reviewer:** Buffy (Freebuff)
- **Basis:** schone `main` op commit `c0fd9dbbec3f202197ecc08eff1af12ac8057f76` (tijdens de review stond `main` eerst op `6718151`; sindsdien zijn alleen de memory-fix van PR #83, `CHANGELOG.md` en `AGENTS.md` gewijzigd. De hier geciteerde coderegels zijn ongewijzigd.)
- **Datum:** 2026-12-16
- **Open PR's op moment van review:** 26 (waarvan #97 audit, #101 Claude-review, #82 selfwork, #84 main.js, #92 updater/sync-Rust, #95 screen, #96 memory, #23 queue)
- **Wijzigingen in deze PR:** alleen dit reviewdocument. Geen productcode gewijzigd.

## Aanpak en scope

Ik heb de productiebronnen van het project statisch gelezen:

- `app/src/*.js` (alle UI- en logica-modules)
- `app/src-tauri/src/*.rs` (`lib.rs`, `providers.rs`, `selfwork.rs`, `updater.rs`, `sync.rs`, `library.rs`, `task_registry.rs`, `secret_store.rs`)
- `app/scripts/*.mjs`, `app/src-tauri/capabilities/default.json`, `app/src-tauri/tauri.conf.json`, `app/package.json`, `app/vite.config.js`
- `.github/workflows/*.yml`, `scripts/guard-check.sh`
- relevante tests in `app/tests/` om bedoeld gedrag te onderscheiden van bugs

Niet gedaan of niet mogelijk in deze omgeving:

- Geen Rust-toolchain (`cargo`/`rustc`) aanwezig: Rust-tests en build zijn niet gedraaid.
- Geen echte Windows-pc/WebView2 en geen echt Android-toestel: runtime- en UI-gedrag is niet visueel of interactief getest.
- Geen volledige `npm test` op deze schone main gedraaid; alleen documentatie toegevoegd.
- Ik heb geen code van andere AI's aangepast en geen merge uitgevoerd.

## Samenvatting

| ID | Ernst | Gebied | Onderwerp |
|---|---|---|---|
| BUF-01 | Hoog | selfwork / Tauri-capability | `dialog:allow-confirm` ontbreekt; zelfwerk-bevestiging faalt waarschijnlijk altijd op echte desktop |
| BUF-02 | Hoog | selfwork / security | Gemini CLI krijgt geen allow/deny-configuratie; beweerde vaste rechtenlijst geldt alleen voor Claude |
| BUF-03 | Middel | sync | Verwijderen/vrijmaken/unpinnen van raad, teams, kandidaten, zetels en koppelingen synchroniseert niet |
| BUF-04 | Middel | providers / selfwork | Time-out stopt op Windows alleen de `cmd`-wrapper en laat lezer-threads los (detail bij AUD-003) |
| BUF-05 | Middel | collaboration / apps | `appsView` krijgt geen verbindingsstatus; bouwknop kan aan staan zonder geldige sleutel |
| BUF-06 | Middel | collaboration / data-invoer | Ongeëscapete velden en attributen in `main.js`; back-upvalidatie is te zwak |
| BUF-07 | Middel | council | Top-3 specialistenteams knippen alle context af op 3000 tekens |
| BUF-08 | Middel | selfwork | `extract_claims_from_body` kan panieken op een PR-body met niet-ASCII in de eerste zes bytes |
| BUF-09 | Middel | council / apps | Automatisch vullen en rolkeuzes zien opgeslagen modellen zonder sleutel als beschikbaar |
| BUF-10 | Laag/Middel | selfwork | `is_usage_or_limit_error` is dode code; exit 0 met limiettekst valt niet terug op reserve-AI |
| BUF-11 | Laag/Middel | benchmarks | Vervangingsvoorstellen kunnen een al zittend model opnieuw voorstellen |
| BUF-12 | Laag/Middel | screen | Oude/ongeldige geselecteerde vision-modellen blijven in `rt.selectedModels` staan |
| BUF-13 | Laag | collaboration | PR-brief kopiëren meldt succes ook als klembord-API ontbreekt |
| BUF-14 | Laag | council | Vroege `return finalReply` in Top-3-tak slaat `rememberFromMessage` over |
| BUF-15 | Laag | council | Chatbibliotheekcontext gebruikt de vraag niet voor relevante fragmenten |
| BUF-16 | Laag | collaboration | Samenwerkingsmonitor probeert na een mislukte eerste load niet automatisch opnieuw |
| BUF-17 | Laag | council | Lokale downloadstatus kijkt of een willekeurig Ollama-model uit de familie bestaat |
| BUF-18 | Laag | selfwork | Claim-lijst stopt bij 50 PR's; fouten bij `gh pr edit/ready` worden genegeerd |
| BUF-19 | Laag | apps | Bouwknop toont `actieve versie + 1` in plaats van nieuwste versie + 1 |
| BUF-20 | Laag | chat-render | Tabelparser slikt volgende regels met `|` in, ook buiten de tabel |
| BUF-21 | Laag | learning-radar | Opgeslagen onderwerpen staan in catalogusvolgorde, niet in opslagvolgorde |
| BUF-22 | Laag | selfwork / beleid | Cloud-edit-padcontrole en lokale agents dwingen de verboden paden uit `COUNCIL_SELF_WORK.md` §3 niet af (bekende R1/R2-gap) |
| BUF-23 | Laag | selfwork | `is_sensitive_repo_path` mist `id_rsa`/`id_ed25519` in de root van de repo |

## Bevindingen

### BUF-01 — Hoog — Zelfwerk-bevestiging mist Tauri-permissie

- **Bestanden:** `app/src-tauri/capabilities/default.json:12`, `app/src/selfwork-ui.js:1`, `app/src/selfwork-ui.js:198-214`, `app/src/selfwork-ui.js:254`, `app/src/selfwork-ui.js:275`
- **Wat:** De capability verleent alleen `"dialog:allow-message"`. `selfwork-ui.js` importeert echter `confirm` uit `@tauri-apps/plugin-dialog` en `requireOwnerConfirmation()` gebruikt die standaard. `confirm` valt onder de aparte permissie `dialog:allow-confirm` (Tauri v2). Zonder die permissie wijst Tauri de aanroep af; de functie vangt dat af en gooit "Het bevestigingsvenster kon niet worden getoond. Er is niets verstuurd of uitgevoerd."
- **Gevolg:** Op een echte Windows/WebView2-build kunnen "1. Plan maken" en "2. Goedkeuren: uitvoeren" voor lokale agents en cloudmodellen falen vóór er iets gebeurt. Dit is fail-closed (veilig), maar maakt *Zelf verbeteren* in de praktijk onbruikbaar. PR #82 gebruikt dezelfde `requireOwnerConfirmation` in de takenrij en voegt de permissie evenmin toe.
- **Advies:** Voeg `"dialog:allow-confirm"` toe aan `capabilities/default.json` (of geef alleen de betreffende vensters een aparte capability) en test op echte Windows dat bevestigen én annuleren werken. Overweeg een test die de capability-permissies tegen de gebruikte plugin-API's controleert.
- **Niet geverifieerd:** Ik kon dit niet op een echte Tauri-runtime draaien; wel is de ontbrekende permissie direct in de configuratie zichtbaar.

### BUF-02 — Hoog — Gemini CLI valt buiten de vaste rechtenlijst van zelfwerk

- **Bestanden:** `app/src-tauri/src/selfwork.rs:9`, `:25-37`, `:89-96`, `:945-967`
- **Wat:** De module schrijft een vaste allow/deny-lijst naar `.claude/settings.local.json` en test die in `settings_are_valid_json_and_never_allow_merge`. Die lijst wordt alleen door Claude Code gelezen. Voor Gemini CLI wordt niets vergelijkbaars geschreven; Gemini draait in uitvoermodus met `--approval-mode auto_edit` en dezelfde clone als working directory.
- **Gevolg:** De bewering "Permissions are a fixed allow/deny list" geldt niet voor de Gemini-route. De app zet wel `core.hooksPath` op `.git/council-disabled-hooks`, maar die map ligt binnen de clone en is niet read-only. Een bewerkende CLI zonder deny-regels kan in theorie bestanden in `.git` of die hooksmap aanmaken; de app commit en pusht daarna zelf met `git`, waardoor zo'n hook zou kunnen lopen. Of een specifieke Gemini-versie dat ook echt toestaat, hangt af van de CLI; de app dwingt het in ieder geval niet af.
- **Advies:** Schrijf een equivalente Gemini-configuratie (of een gedeelde sandbox/deny-lijst) vóór Gemini als uitvoerende agent wordt toegestaan. Zet de lege hooksmap buiten de werkboom of maak hem onwijzigbaar. Test met een opzettelijke poging om `.git`/hooks te wijzigen. Dit raakt ook de al bekende roadmap R1/R2 in `docs/COUNCIL_SELF_WORK.md`.

### BUF-03 — Middel — Verwijderingen en unpinnen synchroniseren niet voor de raad, teams, zetels en koppelingen

- **Bestanden:** `app/src/sync.js:17`, `:54-68`, `:350-374`, `:389-403`, `:418-431`, `:463-475`, `:565-568`; tests `app/tests/sync.test.js:150-205` en `:207-311`
- **Wat:** Tombstones bestaan alleen voor `projects`, `apps` en `memory`. Voor `councilMembers`/`bench` (`mergeCouncilRoster`), `specialistTeams` (`mergeSpecialistTeams`), `candidates` (`mergeCandidates`), `seats` (`mergeSeats`), `preferences.connections`, `learningRadar.bookmarks/readIds` wordt een unie of "nieuwste gevulde waarde wint" gebruikt.
- **Gevolg:** Een gebruiker die op pc A een raadslid verwijdert, een specialist uit een team haalt, een kandidaat verwijdert, een zetel vrijmaakt of een vastgezette zetel losmaakt, ziet die wijziging na sync terugkomen uit een oudere snapshot van pc B. `pinned: Boolean(seat.pinned || match.pinned)` zorgt bovendien dat unpinnen nooit naar een ander apparaat gaat. De bestaande tests dekken alleen het gewenste geval "nieuwe lege laptop mag gevulde huis-pc niet wissen"; expliciete verwijderingen zijn niet gedekt.
- **Advies:** Voeg tombstones of `updatedAt`-gestuurde delete/unpin-markers toe voor deze collecties. Houd het bestaande "lege nieuwe installatie wist niets"-gedrag via een expliciete bootstrap/device-markering, niet door elke lege waarde als onwetend te behandelen. Breid `sync.test.js` uit met verwijderen op A en syncen naar B.

### BUF-04 — Middel — Time-out en procesboom bij CLI-subprocessen (aanvulling op AUD-003)

- **Bestanden:** `app/src-tauri/src/providers.rs:360-365`, `:407-413`, `app/src-tauri/src/selfwork.rs:888-890`
- **Wat:** Op Windows start `base_command`/`command_for_tool` een `.cmd`-tool via `cmd /C`. Bij time-out doet de code `child.kill()` op het directe kind (`cmd.exe`) en keert daarna terug. De lezer-threads voor stdout/stderr worden in dat foutpad niet ge-joined. Een door `cmd` gestarte `claude`/`gemini` kan daardoor als kleinkind doorlopen terwijl de app denkt dat de taak gestopt is; de lezer-threads kunnen blijven hangen zolang de pipes open blijven.
- **Gevolg:** Time-out is geen betrouwbare stop, en een achtergebleven CLI kan nog aan de werkboom blijven werken. Dit overlapt met AUD-003 uit PR #97 (pipe-deadlock en time-outs in `providers.rs` en `selfwork.rs`); hier is de extra Windows-procesboom en het niet joinen van threads het punt.
- **Advies:** Start op Windows via een Job Object of beëindig de volledige procesboom (bijv. `taskkill /T`), en sluit/join de lezer-threads na kill. Voeg een test toe met een wrapper die een langlopend kleinkind start.

### BUF-05 — Middel — `appsView` controleert geen verbindingssleutels

- **Bestanden:** `app/src/main.js:252`, `app/src/apps.js:380-391`, `app/src/apps.js:154-220`, `app/src/apps.js:443`
- **Wat:** `appsView(data, esc)` roept `selectAppBuildTeam(data)` aan zonder `runtime`, en heeft zelf geen `runtime`-parameter. Zonder runtime geeft `selectAppBuildTeam` elke kandidaat `isUsable = true` (regel 164-168). Daardoor kan het Ontwikkelteam modellen tonen die in de opgeslagen raad/bank staan maar waarvoor de API-sleutel ontbreekt. De knop `#studio-build` wordt dan niet uitgeschakeld; pas bij de echte build volgt een fout.
- **Gevolg:** Verkeerde "team beschikbaar"-status en bouwknop die een mislukking belooft. `main.js` is geclaimd in PR #84 (collaboration); `apps.js` is niet geclaimd.
- **Advies:** Geef `connectionRuntime` door aan `appsView` en daarna aan `selectAppBuildTeam(data, runtime)`, net als `buildAppWithTeam` al doet. Test met een runtime waarin een opgeslagen provider `has_key: false` heeft.

### BUF-06 — Middel — Ongeëscapete invoer en zwakke back-upvalidatie in `main.js`

- **Bestanden:** `app/src/main.js:275` (`${c.bloc}` en `c.id` in `data-*`), `:254` (`${p.id}` in `data-*`), `:307`, `:372`
- **Wat:** `candidateList` escapt `c.bloc` niet en zet `c.id` ongeëscapet in `data-nominate`, `data-veto`, `data-remove`. Projectkaarten zetten `p.id` ongeëscapet in `data-project-*`. Bij back-upimport worden `candidates` en `projects` alleen op "is een array" gecontroleerd; objectvorm en veldtypen worden niet gevalideerd. Synchronisatie voegt kandidaatobjecten uit snapshots ook ongevalideerd samen.
- **Gevolg:** Een gemanipuleerd back-upbestand of een gemanipuleerde snapshot kan HTML/attributen in de UI injecteren (HTML-injectie in het WebView-document). Of daar ook scriptuitvoering uit volgt hangt af van de CSP (`tauri.conf.json` heeft `default-src 'self'` zonder `unsafe-inline` voor scripts), maar deDOM/attribuutinjectie en verkeerde `dataset`-acties zijn reëel en de CSP is geen reden om niet te escappen.
- **Advies:** Escape alle `id`-waarden en `c.bloc` met `esc()`; valideer bij import en sync kandidaat-/projectobjecten (id-patroon, verplichte strings, lengtes) vóór ze in de state komen. `main.js` valt onder claim `collaboration` (PR #84).

### BUF-07 — Middel — Top-3 context afgekapt op 3000 tekens

- **Bestanden:** `app/src/specialist-teams.js:259`, `app/src/council-chat.js:127-130`, `app/src/council-chat.js:155-160`
- **Wat:** `councilSubmit` bouwt `combinedContext` uit projectcontext (max 3000), persoonlijke context (max 14000) en bibliotheekbestanden (tot `MAX_CONTEXT_CHARS`) en geeft dat als `context` mee aan `runSpecialistCollaboration`. Daar wordt de volledige context met `clip(context, 3000)` afgekapt.
- **Gevolg:** Bij een gekozen Top-3-team of screenshot-team valt bijna alle persoonlijke en bibliotheekcontext weg. Het team krijgt alleen de eerste 3000 tekens van de gecombineerde tekst; latere context is stil verdwenen. De gewone Council-ronde heeft dit probleem niet.
- **Advies:** Geef `runSpecialistCollaboration` een passend contextbudget (of knip de afzonderlijke delen vóór samenvoegen) en voeg een test toe die controleert dat persoonlijke en bibliotheekcontext in de specialistprompt aankomen.

### BUF-08 — Middel — Panic in `extract_claims_from_body` bij niet-ASCII PR-body

- **Bestanden:** `app/src-tauri/src/selfwork.rs:276-286` (regel 280: `trimmed[..6]`)
- **Wat:** De functie test `trimmed.len() >= 6` en snijdt daarna `trimmed[..6]` af als byte-index. Een regel die met meerdere bytes per teken begint (bijv. `claimé ...`) kan byte 6 midden in een UTF-8-teken leggen; Rust paniekt dan. PR-bodies komen van GitHub, dus van buiten de app (publieke repo).
- **Gevolg:** Een PR-body kan `self_status`, `self_prepare` of `self_work` een panic laten geven in de achtergrondtaak. De app vangt de join-fout af, maar de taak faalt en de claimcontrole kan niet werken; afhankelijk van de aanroep blijft een taak hangen of wordt ten onrechte niets gepubliceerd.
- **Advies:** Gebruik `trimmed.get(..6)` en val daarna terug, of gebruik `trimmed.to_ascii_lowercase().starts_with("claim:")` zonder byte-slicing. Voeg een CRLF- en niet-ASCII-test toe.

### BUF-09 — Middel — Modellen zonder sleutel tellen mee bij automatisch vullen en rolkeuze

- **Bestanden:** `app/src/apps.js:105-116`, `app/src/specialist-teams.js:166-200`, `app/src/governance-ui.js:26-38`, `app/src/observatory.js:463-478`
- **Wat:** `autoFillDevTeam` en `autoFillSpecialistTeams` voegen eerst alle opgeslagen `councilMembers` en `bench` toe zonder `has_key` te controleren; pas de modellen uit `runtime.models` worden op sleutel gefilterd. `connectableChoices` biedt alle opgeslagen raad-/bankmodellen aan in rolkeuzes. `availability` neemt raad/bankleden altijd op in de familielijst, ongeacht runtime/sleutel.
- **Gevolg:** Na het verwijderen of verlopen van een API-sleutel blijven oude modellen als "beschikbaar" of als automatische teamleden verschijnen; een run faalt later met 401/403. De rolkeuze-UI lijkt een werkende specialist aan te bieden die niet aangesloten is.
- **Advies:** Filter opgeslagen leden ook op `has_key` wanneer een runtime beschikbaar is (met een expliciete waarschuwing voor ontbrekende sleutels), en houd lokale Ollama/CLI als aparte route. Test met een runtime waarin een provider `has_key: false` heeft en nog in de prefs staat.

### BUF-10 — Laag/Middel — Limietdetectie is dode code; exit 0 met limiettekst valt niet terug

- **Bestanden:** `app/src-tauri/src/selfwork.rs:428-450`, `:853-920`, `:1420-1510` (alleen tests roepen `is_usage_or_limit_error` aan op `:1611-1614`)
- **Wat:** `is_usage_or_limit_error` bestaat en is getest, maar wordt nergens in de productieflow gebruikt. De failover-lus in `self_work` behandelt alleen een `Err` van `run_agent_process` als uitval. Als een CLI met exitcode 0 eindigt maar in stdout "usage limit reached", "rate limit" of "quota" meldt, wordt dat als geslaagd antwoord gezien.
- **Gevolg:** In planmodus kan een limietmelding als plan aan de eigenaar worden getoond; in uitvoermodus gaat de app door naar `publish_task_pr` en meldt "geen codewijzigingen" in plaats van automatisch door te gaan naar de reserve-AI of een WIP-checkpoint te maken.
- **Advies:** Controleer de uitvoer in de agentlus (of in `run_agent_process`) op `is_usage_or_limit_error`, en behandel zo'n uitvoer als herstelbare fout zodat de bestaande overdracht naar de volgende agent werkt. Voeg een test toe met exit 0 + limiettekst.

### BUF-11 — Laag/Middel — Vervangingsvoorstel kan een al zittend model voorstellen

- **Bestanden:** `app/src/benchmarks.js:142-180` (vooral `:157-165`)
- **Wat:** `generateReplacementProposals` sluit alleen de huidige incumbent uit (`key !== incumbent.benchmarkKey`). Het filter controleert niet of de challenger al op een andere zetel zit, noch of hij door dezelfde run al voor een andere zetel in hetzelfde blok is voorgesteld. Ook veto's/concentratieregels worden hier niet gecontroleerd.
- **Gevolg:** Het Improvement Board kan voorstellen doen als "Vervang A door B" terwijl B al een zetel heeft, of hetzelfde model voor meerdere zetels in één blok voorstellen. Voorstellen worden nooit automatisch actief, maar ze zijn misleidend en kosten beoordelingstijd.
- **Advies:** Bouw een set van alle bezette `benchmarkKey`/provider+model-combinaties en sluit die uit van challengers; houd per blok bij welk model al is voorgesteld en pas `checkCandidatePolicy`/veto toe. Breid `benchmarks-improvement.test.js` uit.

### BUF-12 — Laag/Middel — Oude vision-selectie blijft hangen in `screen.js`

- **Bestanden:** `app/src/screen.js:172-179`, `:389-395`
- **Wat:** `screenView` berekent `const chosen = rt.selectedModels.filter(k => validKeys.has(k))`, maar schrijft `chosen` niet terug wanneer die niet leeg is. Alleen als `chosen` leeg is wordt `rt.selectedModels` vervangen. Bij het starten van een vraag gebruikt `screen.js:389-395` nog steeds `rt.selectedModels.slice(0, 3)`, inclusief ongeldige/verlopen sleutels.
- **Gevolg:** Een model waarvoor de sleutel of het model inmiddels ontbreekt kan in de selectie blijven zitten en zorgen voor een mislukte specialist of een onterechte foutmelding; de UI toont de stale keuze niet als checkbox. PR #95 raakt `screen.js` voor de pauzeknop, niet deze regels.
- **Advies:** Zet `rt.selectedModels = chosen` direct na het filteren en vul daarna de fallback als `chosen` leeg is. Test met een selectie waarin een ongeldige sleutel naast een geldige staat.

### BUF-13 — Laag — PR-brief kopiëren meldt ten onrechte succes

- **Bestanden:** `app/src/main.js:307`; vergelijk `app/src/apps.js:555-563` (goed) en `app/src/companion.js:109-115` (goed)
- **Wat:** `await navigator.clipboard?.writeText(brief); alert("PR/Issue-brief gekopieerd naar klembord.");` — als `navigator.clipboard` of `writeText` ontbreekt, is de optionele aanroep `undefined`, `await undefined` slaagt en volgt toch een succesmelding.
- **Gevolg:** De gebruiker denkt dat de brief gekopieerd is terwijl dat niet zo is. `main.js` valt onder claim `collaboration` (PR #84). Dezelfde fout in `selfwork-ui.js` (handoff-knop) wordt al opgelost in open PR #82.
- **Advies:** Controleer eerst `typeof navigator?.clipboard?.writeText === "function"` en val anders terug op een `prompt`/selectie, zoals `apps.js` doet.

### BUF-14 — Laag — Top-3-tak slaat blijvende herinneringen over

- **Bestanden:** `app/src/council-chat.js:155-180`, `:230-232`
- **Wat:** In de Top-3-team-tak staat `return finalReply;` binnen de `try`. Daardoor wordt de code na `finally` (`rememberFromMessage(...)`, regel 231-232) niet uitgevoerd.
- **Gevolg:** Feiten uit vragen aan een Top-3-team of screenshot-team worden niet automatisch in "Mijn geheugen" bewaard, terwijl dat bij een gewone Council-ronde wel gebeurt. Dit is ook relevant naast AUD-002 in PR #97 (dat over de `sharing: "ask"`-omzeiling van `rememberFromMessage` gaat).
- **Advies:** Stel `finalReply` in en laat de functie daarna doorlopen naar het gedeelde `finally`/geheugenpad, of roep de herinneringslogica vóór de vroege return aan. Test beide paden.

### BUF-15 — Laag — Bibliotheekcontext in chat rangschikt niet op de vraag

- **Bestanden:** `app/src/council-chat.js:129`, `app/src/library.js:146-175`
- **Wat:** `library.js` heeft `buildFileContext(items, query)` en `buildCitedFileContext` om relevante fragmenten op basis van de vraag te citeren. `councilSubmit` roept `buildFileContext(files)` zonder query aan. Daardoor wordt van elk contextbestand het eerste stuk (verdeeld over de bestanden) ingestuurd, niet de fragmenten die bij de vraag passen.
- **Gevolg:** Bij grotere contextbestanden mist de AI juist de relevante latere passages; de contextlijst lijkt te werken maar is voor veel vragen niet effectief.
- **Advies:** Gebruik `buildFileContext(files, question)` of `buildCitedFileContext(files, question)` in `councilSubmit` en test dat een trefwoord later in een bestand in de prompt terechtkomt.

### BUF-16 — Laag — Samenwerkingsmonitor herstelt niet automatisch na initiële fout

- **Bestanden:** `app/src/collaboration.js:158-187`
- **Wat:** Bij een fout in `refreshRegistry` wordt `runtime.loaded = false` gezet. De interval in `startCollaborationMonitor` roept `refreshRegistry` alleen aan als `runtime.loaded` waar is. Een initiële netwerk-/tokenfout zorgt er dus voor dat de monitor oneindig stil blijft; alleen de handmatige knop of opnieuw openen van de pagina herstelt hem.
- **Gevolg:**claims en activiteit van andere AI's worden niet meer automatisch bijgewerkt na een tijdelijke storing.
- **Advies:** Laat de interval ook proberen als `runtime.loaded` false is (met backoff of alleen bij zichtbaar venster), of houd een aparte `hasLoadedOnce`/foutstatus bij. Test met een eerste mislukte aanroep gevolgd door een geslaagde.

### BUF-17 — Laag — Lokale downloadstatus is familiebreed

- **Bestanden:** `app/src/observatory.js:620-631`
- **Wat:** `const have = list.some(a => a.provider === "ollama")` zegt "Lokaal gedownload" zodra er ergens in de familie een Ollama-model beschikbaar is, niet specifiek het aanbevolen model `tag = LOCAL_PICKS[f.id]`.
- **Gevolg:** De downloadknop voor het aanbevolen lokale model verdwijnt ten onrechte als de gebruiker een ander model uit dezelfde familie heeft geïnstalleerd (bijv. een kleiner model); de gebruiker kan het aanbevolen model dan niet via deze kaart downloaden.
- **Advies:** Controleer of het geïnstalleerde Ollama-model de tag (of het basismodel vóór `:`) matcht, niet alleen de provider. Test met bijvoorbeeld `qwen2.5:3b` terwijl `qwen2.5:14b` wordt aanbevolen.

### BUF-18 — Laag — Selfwerk: claimlimiet en genegeerde gh-fouten

- **Bestanden:** `app/src-tauri/src/selfwork.rs:292`, `:1208-1225`
- **Wat:** `list_open_pr_claims` haalt maximaal 50 open PR's op, terwijl `scripts/guard-check.sh` 100 open PR's controleert. Bij een drukke repo kunnen claims van PR #51+ gemist worden; de bewaker blokkeert de PR daarna alsnog. Daarnaast negeert `publish_task_pr` de resultaten van `gh pr edit` en `gh pr ready` (`let _ = ...`), waardoor de app succes kan melden terwijl de PR-beschrijving of status niet is bijgewerkt.
- **Gevolg:** Onnodige mislukte publicaties en PR's die niet op "ready" of met de juiste claimtekst staan.
- **Advies:** Pagineer of verhoog de limiet en deel één constante met de bewaker; geef fouten van `gh pr edit`/`ready` door of rapporteer ze expliciet. Test met een gemockte `run_gh`.

### BUF-19 — Laag — Verkeerd volgend versienummer in App Studio

- **Bestanden:** `app/src/apps.js:443`, `:229-232`, `:380-391`
- **Wat:** De knop toont `activeBuild ? ... (naar v${activeBuild.version + 1})` en de placeholder gebruikt `activeBuild.version`; `buildAppWithTeam` gebruikt echter `prevBuild = app.builds[0]` en maakt het volgende versienummer op basis van de nieuwste build. Als de gebruiker een oudere versie bekijkt (`viewingOlder`), belooft de knop `v(oude+1)` terwijl de nieuwe build `v(nieuwste+1)` wordt.
- **Gevolg:** Verwarrende tekst bij het terugkijken van oude versies; niet fataal.
- **Advies:** Gebruik `(latestBuild?.version || 0) + 1` voor de knop en een duidelijke tekst dat de nieuwe versie bovenop de nieuwste build voortbouwt.

### BUF-20 — Laag — Tabelparser slikt volgende regels met `|` in

- **Bestanden:** `app/src/chat-render.js:44-56` (vooral `:50`)
- **Wat:** Na een tabelheader/separator neemt de `while`-lus elke volgende niet-lege regel met een `|` als tabelrij. Een gewone paragraaf, lijstregel of code-achtige regel met een pijp erin wordt zo uit de normale tekst getrokken en als tabelcel gerenderd.
- **Gevolg:** Verkeerd gerenderde antwoorden zodra een AI na een tabel een regel met `|` schrijft (bijvoorbeeld `a | b` in uitleg). Dit is een renderfout zonder veiligheidsimpact.
- **Advies:** Stop de tabel ook bij regels die met een heading, lijst, quote of codefence beginnen, of eis dat de regel begint met `|` (of exact hetzelfde aantal cellen heeft). Breid `chat-render.test.js` uit.

### BUF-21 — Laag — Opgeslagen Radar-onderwerpen in catalogusvolgorde

- **Bestanden:** `app/src/learning-radar.js:304`
- **Wat:** `savedTopics = CURATED_RADAR_TOPICS.filter(t => lr.bookmarks.includes(t.id))` volgt de volgorde van de catalogus, niet de volgorde waarin de gebruiker onderwerpen bewaarde.
- **Gevolg:** De lijst "Bewaarde Radar-onderwerpen" verandert niet mee met de volgorde van opslaan; cosmetisch/UX.
- **Advies:** Map `lr.bookmarks` in de opslagvolgorde naar de catalogusobjecten en filter onbekende id's eruit.

### BUF-22 — Laag/beleid — Verboden paden uit `COUNCIL_SELF_WORK.md` §3 niet in code afgedwongen

- **Bestanden:** `app/src-tauri/src/selfwork.rs:600-608`, `docs/COUNCIL_SELF_WORK.md:31-41`, `:54-60`, `scripts/guard-check.sh`
- **Wat:** `is_allowed_cloud_edit_path` staat elk bestaand bestand onder `app/` of `docs/` toe (behalve `is_sensitive_repo_path`), inclusief `app/src-tauri/src/updater.rs`, `app/src-tauri/src/secret_store.rs`, `app/src-tauri/src/selfwork.rs`, `docs/COUNCIL_SELF_WORK.md` en `docs/council-selfwork-policy.json`. De lokale Claude/Gemini-route heeft al helemaal geen padbeperking. De bewaker controleert alleen `claim:`-regels, niet of een zelfwerk-PR een verboden pad raakt.
- **Gevolg:** Dit is de al bekende gap die in `docs/COUNCIL_SELF_WORK.md` als R1/R2 op de roadmap staat; ik noteer hem hier zodat hij niet verloren gaat. Zolang R1/R2 niet klaar zijn, kan The Council in theorie haar eigen rechten/veiligheidsgrenzen wijzigen als de eigenaar een plan goedkeurt en er geen open claim is.
- **Advies:** Implementeer de verboden-padenlijst als één gedeelde bron voor `selfwork.rs` en `guard-check.sh`, en blokkeer publicatie in `publish_task_pr` als een pad daarop staat. Tot die tijd zou de UI duidelijk moeten waarschuwen dat R1/R2 nog niet afgedwongen zijn.

### BUF-23 — Laag — Root-level SSH-sleutels gemist door gevoelige-padcheck

- **Bestanden:** `app/src-tauri/src/selfwork.rs:973-980`
- **Wat:** `is_sensitive_repo_path` controleert `path.ends_with("/id_rsa")` en `path.ends_with("/id_ed25519")`. Een bestand met de naam `id_rsa` of `id_ed25519` direct in de root van de repo heeft geen slash en wordt daardoor niet als gevoelig gemarkeerd. `.ssh/`-paden en `.pem`/`.key` worden wel gevangen.
- **Gevolg:** Een toevallig of opzettelijk in de root geplaatste privésleutel zonder extensie zou niet door de voorpushcontrole worden tegengehouden.
- **Advies:** Vergelijk ook met de kale bestandsnaam (`path == "id_rsa"` / `id_ed25519`) of gebruik een `Path`-bestandsnaamcheck; voeg een test toe.

## Overlap met open PR's en eerdere audits (niet dubbel rapporteren)

- **PR #97 audit (`docs/PROJECT_CODE_AUDIT_2026-12-16.md`)** — AUD-001 t/m AUD-008 zijn nog open en niet herhaald:
  - AUD-001 gedeelde updater/sync-token versus UI-belofte
  - AUD-002 `rememberFromMessage` omzeilt `sharing: "ask"` (raakt ook BUF-14)
  - AUD-003 subprocess pipe-deadlock/time-outs in `providers.rs` en `selfwork.rs` (BUF-04 voegt Windows-procesboom/thread-join toe)
  - AUD-004 App Studio `localStorage` in sandboxed iframe
  - AUD-005 geen echte runtime-QA
  - AUD-006 zelfverklaarde taakclaims zonder heartbeat/expiry
  - AUD-007 geen lockfiles
  - AUD-008 screen-pauze (wordt opgelost in PR #95)
- **PR #96** beoogt het `rankRelevantMemories` maxChars-budget op te lossen; sinds PR #83 op main staat bevat `app/src/personal-memory.js` al een hard contextbudget. Controleer eerst of #96 nog nodig is of inmiddels dubbel werk is; niet opnieuw als nieuwe bevinding opvoeren.
- **PR #23** bevat de `dequeueNext` projectisolatie voor de chatwachtrij; niet opnieuw als bevinding opgevoerd.
- **PR #95** fixet de echte video-track-pauze in `screen.js`; BUF-12 (stale selectie) ligt op andere regels en blijft open.
- **PR #82 (selfwork)** fixt al de klembordcontrole in `selfwork-ui.js` en vervangt `globalThis.confirm` in `processTasks` door een `requireOwnerConfirmation`-route in Tauri; daarom staan die niet als nieuwe bevindingen in dit rapport. Let op: PR #82 maakt BUF-01 wel urgenter omdat het dezelfde ontbrekende `dialog:allow-confirm` gebruikt.
- **PR #84 (collaboration)** claimt `main.js`; BUF-05, BUF-06 en BUF-13 raken dat bestand en moeten na/naast #84 worden opgepakt om conflicten te voorkomen.
- **PR #92 (updater, sync)** wijzigt `updater.rs`, `sync.rs` en `updates-ui.js`, niet `app/src/sync.js`; BUF-03 blijft in de frontend-sync zitten.

## Aanbevolen volgorde voor andere AI's

**In behandeling:** BUF-11, BUF-12 en BUF-15 zijn opgepakt in PR #104 (`ai/buffy/review-fixes-council-2026-12-16`, commit `24b167c`, `claim: council`). Andere AI's hoeven die drie niet opnieuw op te pakken.

1. **BUF-01** eerst laten bevestigen/oplossen op een echte Windows-build; anders werkt zelfwerk via de native bevestiging niet en dat raakt ook PR #82.
2. **BUF-02** en **BUF-22** samen bekijken als security/sandbox-werk (claim `selfwork`, eerst coördineren met PR #82).
3. **BUF-03** oppakken in `sync.js` (claim `sync`; PR #92 raakt dit bestand niet).
4. **BUF-05/BUF-06/BUF-13** na of in overleg met PR #84 (`main.js`, claim `collaboration`).
5. **BUF-07/BUF-09/BUF-11/BUF-12/BUF-14/BUF-15/BUF-17** per gebied in kleine PR's met gerichte tests.
6. **BUF-08/BUF-10/BUF-18/BUF-22/BUF-23** in de selfwork-Rust/securitylijn, met Rust-tests in CI (lokaal geen cargo beschikbaar).
7. **BUF-16/BUF-20/BUF-21** kleine zelfstandige fixes.

## Test- en verificatiestatus

- Alleen statische code-inspectie en vergelijking met bestaande tests/PR-diffs; geen productcode gewijzigd.
- Rust-tests/build: **niet gedraaid** (geen cargo/rustc in deze omgeving).
- Node-tests: **niet opnieuw gedraaid** op deze schone main; alleen docs toegevoegd.
- Echte Windows/WebView2- en Android-runtime: **niet getest**; met name BUF-01 en BUF-02 moeten op een echte Windows-installatie worden bevestigd voordat je ze als bewezen runtime-bug/risico behandelt.
