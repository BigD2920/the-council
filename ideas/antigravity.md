# Top 20 van antigravity
Datum: 2026-12-25 · Bekeken: `1949105` (main)

## 1. Capability-manifest en onderlinge taakdelegatie tussen AI's (A2A-patroon)
- Probleem: Duo-sessies wisselen alleen platte tekst uit; een AI die een taak of tool niet kan uitvoeren (zoals browser, bestanden of een andere CLI) kan geen deeltaak overdragen aan een collega-AI die dat wél kan.
- Bewijs: `app/src/duo-session.js:136-169` kent alleen een vaste Werker → Controleur-tekstronde zonder tool- of delegatieprotocol; open PR #418 bevestigt dat een Duo-sessie zelf geen acties kan uitvoeren.
- Oplossing: Voeg per AI-lid een expliciet capability-manifest toe (`lokaal`, `browser`, `bestanden`, `cli`, `mcp`) en een gestructureerd delegatiebericht (`{ target, capability, task }`, geïnspireerd door Agent2Agent/A2A), waarbij gevoelige acties altijd één bevestiging van de eigenaar vragen en het resultaat terugkomt in de hoofdchat.
- Nut 5 · Werk 4 · Risico 2
- Klaar als: Een test met twee nep-AI's (AI A zonder browser/tool, AI B mét tool) laat AI A een deeltaak delegeren, weigert bij afgewezen toestemming en verwerkt het resultaat van AI B bij goedkeuring.
- Zekerheid: zeker

## 2. Gedeelde lokale MCP-toolhub voor alle AI's in de app (uitbreiding op #338)
- Probleem: Elke externe AI-client heeft eigen, losse koppelingen; een model zonder eigen desktop- of tooltoegang kan geen gedeelde lokale tools gebruiken.
- Bewijs: Issue #338 beschrijft alleen een losse MCP-client en staat op *later*; op `main` bestaat nog geen MCP-laag (`app/src/loose-chat.js:11-21` kent alleen 9 ingebouwde browsercommando's).
- Oplossing: Beheer gratis lokale MCP-servers centraal in The Council (met per-tool toestemming en auditlog), zodat zowel lokale Ollama-modellen als cloud- en CLI-AI's via één veilige router dezelfde tools kunnen aanroepen.
- Nut 5 · Werk 4 · Risico 2
- Klaar als: Een test met een nep-MCP-server laat zowel een lokaal als een cloud-model dezelfde geregistreerde tool aanroepen na toestemming, en blokkeert een niet-toegestane tool.
- Zekerheid: zeker

## 3. Live skill-synchronisatie met open `SKILL.md`-mappen op de pc (vervolg op #405)
- Probleem: PR #418 bundelt alleen de map `skills/` tijdens het bouwen (`import.meta.glob`, nu 1 skill), waardoor skills uit lokale mappen van andere AI-tools niet live meedoen of gedeeld worden.
- Bewijs: `skills/` bevat op `main` alleen `skills/sitrep-bijwerken/SKILL.md`; `app/src/pages/duo.js` heeft geen live bestandsscan op de pc.
- Oplossing: Voeg een optionele, expliciet door de eigenaar gekozen skillmap toe (open `agentskills.io` `SKILL.md`-formaat, bv. een gedeelde `.agents/skills/`-map) die The Council live inleest en met dezelfde tekstgrens beschikbaar maakt voor elke gekoppelde AI.
- Nut 5 · Werk 3 · Risico 2
- Klaar als: Een nieuw `SKILL.md`-bestand in een testmap verschijnt zonder herbuild in de skillkiezer en ongeldige frontmatter of pad-traversal wordt veilig genegeerd.
- Zekerheid: zeker

## 4. Multi-pane en multi-monitor cockpit voor parallelle AI-sessies (vervolg op #406)
- Probleem: `app/src/pages/duo.js` toont steeds maar één actief duo op het scherm (via tabs), waardoor twee of meer AI-werkstromen niet tegelijk naast elkaar of op een tweede monitor te volgen zijn.
- Bewijs: `app/src/pages/duo.js:65-72` rendert alleen `activeDuo(data)`; open issue #406 regelt de wachtrij maar nog geen gelijktijdige multi-pane of pop-out weergave.
- Oplossing: Voeg een split-weergave (2 tot 4 actieve sessiepanelen naast elkaar, geïnspireerd door cmux/Paradev/Nimbalyst) en een pop-out knop per sessie (`WebviewWindow` in Tauri) toe, gekoppeld aan de lokale wachtrij uit #406.
- Nut 5 · Werk 3 · Risico 2
- Klaar als: Een UI-test toont minstens 2 actieve sessiepanelen tegelijk op een breed scherm met onafhankelijke statusupdates en zonder invoerverlies in het bijstuurveld.
- Zekerheid: zeker

## 5. Volledige CLI-bridge met Codex, sessiehervatting en gestructureerde uitvoer
- Probleem: `cli_chat` ondersteunt alleen losse één-shot prompts voor `claude` en `gemini`; `codex` ontbreekt in de allowlist en er is geen sessiehervatting of streaming.
- Bewijs: `app/src-tauri/src/providers.rs:47,442-446` (`CLI_TOOLS = &["claude", "gemini"]`), terwijl `codex` wel al in `AI_CLI_TOOLS` op regel 65 staat.
- Oplossing: Ondersteun ook `codex` (vaste argumenten zonder vrije shell-invoer), voeg optionele sessie-ID/hervatting per Duo- of chatpaneel toe en lees `stdout`/`stderr` streamend uit tijdens het wachten.
- Nut 4 · Werk 3 · Risico 2
- Klaar als: Rust-tests bewijzen dat `cli_args("codex")` slaagt, onbekende tools geweigerd blijven en grote uitvoer (>200 KB) niet vastloopt.
- Zekerheid: zeker

## 6. Geïsoleerde `git worktree` en live diff-paneel bij parallel codewerk (koppeling #343 en #341)
- Probleem: Zodra meerdere AI's tegelijk aan code in dezelfde repo werken, overschrijven ze elkaars bestanden als ze dezelfde werkmap delen.
- Bewijs: Issue #343 staat op *later*; op `main` heeft Duo (`app/src/duo-session.js`) nog geen werkmap-isolatie of diff-weergave (standaardpatroon bij Vibe Kanban, Orca en Nimbalyst).
- Oplossing: Geef elke code-taak een eigen `git worktree` op branch `ai/<agent>/<taak>` en toon een leesbare diff naast het Duo-overleg voordat de eigenaar iets goedkeurt.
- Nut 5 · Werk 4 · Risico 2
- Klaar als: Een test start twee gelijktijdige werktaken op een tijdelijke git-repo zonder elkaars bestanden te raken en ruimt beide worktrees netjes op.
- Zekerheid: zeker

## 7. Koppel `council-resilience.js` in `council-round.js` (#333 deel 2)
- Probleem: De 20-zetel veerkrachtmotor (getrapt 5 → 20, RPM-limiter, failover-badge, timeouts) staat ongebruikt op `main`.
- Bewijs: `app/src/council-resilience.js` heeft 0 importers in `app/src/`.
- Oplossing: Laat `council-round.js` gebruikmaken van `ProviderRateLimiter`, `pickFailoverReserve` en `withTimeout` uit `council-resilience.js`, met behoud van de 5/5/5/5-balans.
- Nut 5 · Werk 3 · Risico 2
- Klaar als: Een integratietest in `council-round.test.js` bewijst dat een falende zetel met `vervangen`-badge wordt opgevangen zonder de ronde te blokkeren.
- Zekerheid: zeker

## 8. Koppel `local-advice.js` aan het download- en Duoscherm (#404 deel 2)
- Probleem: De pure adviesmodule voor geschikte lokale modellen wordt nergens in de UI gebruikt.
- Bewijs: `app/src/local-advice.js` heeft 0 importers in `app/src/`.
- Oplossing: Voeg een klein Rust-commando toe dat RAM en vrije schijfruimte opvraagt en toon de labels (*past goed*, *kan traag zijn*, *past niet*) bij modelkeuze en Duo.
- Nut 5 · Werk 2 · Risico 1
- Klaar als: Een test bewijst dat een 8 GB-pc een groot model als *past niet* markeert voordat er iets gedownload wordt.
- Zekerheid: zeker

## 9. Streaming in Duo-sessies zodat antwoorden live verschijnen (#407)
- Probleem: Bij trage lokale modellen ziet de eigenaar pas iets als het hele antwoord af is.
- Bewijs: `app/src/duo-session.js:136` wacht op één volledige `ask`-promise; `app/src-tauri/src/lib.rs` (`ollama_chat`) streamt niet.
- Oplossing: Voeg optioneel streaming (`stream: true`) toe met Tauri-events en teken de tekst incrementeel in de linker- of rechterkolom, zonder het bijstuurveld te wissen.
- Nut 4 · Werk 3 · Risico 2
- Klaar als: Een mock-stream toont de eerste tokens in de UI voordat het eindbericht klaar is, en het oordeel wordt pas na het einde geparset.
- Zekerheid: zeker

## 10. Wachtrij en max-1-tegelijk voor meerdere Duo-sessies (#406)
- Probleem: Meerdere lokale Duo's tegelijk laten een laptop met 1 GPU of CPU vastlopen.
- Bewijs: `app/src/pages/duo.js` en `app/src/duo-session.js` kennen geen gelijktijdigheidslimiet of wachtrijstatus.
- Oplossing: Voeg een centrale Duo-scheduler toe (standaard 1 lokale run tegelijk, cloud/CLI parallel, met eerlijke wachtrijstatus, AI-wissel in pauze en verwijderknop).
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Een test start 3 lokale Duo's en bewijst dat er steeds hoogstens 1 tegelijk draait.
- Zekerheid: zeker

## 11. Koppel `loose-chat.js` aan Chat en naast Duo (#409)
- Probleem: De losse chat met ingebouwde browser staat compleet getest op `main`, maar is nergens bereikbaar in de UI.
- Bewijs: `app/src/loose-chat.js` (303 regels) heeft geen koppeling in `app/src/main.js` of `app/src/pages/duo.js`.
- Oplossing: Maak losse chat kiesbaar in Chat én naast een Duo-sessie, met expliciete bevestiging vóór klikken, typen en verzenden in de browser.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Een test bewijst dat een geweigerde browseractie nooit wordt uitgevoerd en de gekozen AI direct reageert.
- Zekerheid: zeker

## 12. Koppel `history-search.js` aan Chat en zijbalk
- Probleem: De lokale zoekindex met snippets en filters staat klaar, maar geen scherm importeert hem.
- Bewijs: `app/src/history-search.js` heeft 0 importers in `app/src/`.
- Oplossing: Voeg een zoekveld toe in de zijbalk van Chat of het opdrachtpalet (`Ctrl+K`) dat alle opgeslagen gesprekken direct doorzoekt.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Zoeken op een trefwoord uit een ouder gesprek opent die sessie op het juiste bericht.
- Zekerheid: zeker

## 13. Koppel `cost-tracker.js` aan een transparante teller in AI-verbindingen
- Probleem: Het lokale verbruiks- en budgetoverzicht is gebouwd maar niet zichtbaar in de app.
- Bewijs: `app/src/cost-tracker.js` heeft 0 importers in `app/src/`.
- Oplossing: Registreer token- en aanroeptellingen per provider (met €0-waarschuwing als een gratis limiet nadert) in `connections.js` en Chat.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Na een mock-ronde toont het paneel het aantal aanroepen en geschatte tokens per provider.
- Zekerheid: zeker

## 14. Koppel `sync-outbox.js` (ULID's + vector clocks) aan `sync.js` en vervang `msgKey`
- Probleem: De sync-laag gebruikt nog een kwetsbare fallback-sleutel (`text.slice(0, 200)`), slikt parsefouten stil in en benut `sync-outbox.js` niet.
- Bewijs: `app/src/sync.js:446` (`slice(0, 200)`), `app/src/sync.js:611,619` (lege `catch`), `app/src/sync-outbox.js` heeft 0 importers.
- Oplossing: Voeg een deterministische content-hash toe aan `msgKey`, log overgeslagen kapotte snapshots zichtbaar en stuur mutaties stap voor stap via `sync-outbox.js`.
- Nut 5 · Werk 4 · Risico 3
- Klaar als: Twee berichten met dezelfde 200 begintekens blijven beide behouden na sync, en een kapot JSON-bestand verschijnt als waarschuwing.
- Zekerheid: zeker

## 15. Zet een verplichte onafhankelijke Criticus-poort vóór zelfwerk-PR's
- Probleem: `council-round.js` laat hoogstens 2 critici draaien en `selfwork` mist een afgedwongen onafhankelijk oordeel vóór een PR.
- Bewijs: `app/src/council-round.js:342` (`targetCritics = ... ? 2 : 1`); geen verplichte review-poort in `bench/` of `selfwork`.
- Oplossing: Koppel `human-gate.js` en `action-executor.js` aan een vaste stap waarbij een tweede model eerst `GOED` of `AANPASSEN` geeft vóór PR-opening.
- Nut 5 · Werk 4 · Risico 2
- Klaar als: Een zelfwerk-test weigert PR-opening wanneer de Criticus van hetzelfde model is of `AANPASSEN` geeft.
- Zekerheid: zeker

## 16. Verhoog het contextbudget voor antwoorden in `council-round.js`
- Probleem: Bij 20 raadsleden krijgt elk antwoord maar ~425 tekens in de kritiekronde (en ~325 in de synthese met kritiek), waardoor nuances en code wegvallen.
- Bewijs: `app/src/council-round.js:183-198` deelt `8500` resp. `6500` tekens door `answers.length` (met vloer `260`).
- Oplossing: Laat raadsleden naast een antwoord een korte kern (max 3 zinnen) geven of schaal naar gestructureerde per-groep-samenvatting zodat 20 leden echt meewegen.
- Nut 4 · Werk 3 · Risico 2
- Klaar als: Bij 20 lange antwoorden blijven de kernbeweringen van alle 20 behouden in de kritiek- en synthese-input.
- Zekerheid: zeker

## 17. Bouw een echte benchmark-runner voor `bench/tasks/`
- Probleem: `bench/tasks/` bevat 5 taakbestanden, maar er is geen automatische runner die vóór/na-kwaliteit bij zelfwerk meet.
- Bewijs: `bench/` bevat alleen `README.md` en `tasks/01-taal.json` t/m `05-systeem.json`.
- Oplossing: Voeg `bench/run.mjs` toe die een model of promptconfig tegen alle 5 taken draait en een compacte JSON-uitslag + regressiewaarschuwing geeft.
- Nut 4 · Werk 3 · Risico 1
- Klaar als: `node bench/run.mjs --mock` scoort alle 5 taken deterministisch en faalt bij een opzettelijke regressie.
- Zekerheid: zeker

## 18. Splits `app/src-tauri/src/selfwork.rs` (1842 regels) in kleinere modules
- Probleem: Eén groot Rust-bestand vergroot het risico op mergeconflicten en vertraagt reviews.
- Bewijs: `app/src-tauri/src/selfwork.rs` telt 1842 regels.
- Oplossing: Splits puur mechanisch in `selfwork/policy.rs`, `selfwork/git.rs`, `selfwork/cloud.rs` en `selfwork/commands.rs`, zonder gedragswijziging.
- Nut 4 · Werk 3 · Risico 2
- Klaar als: Alle bestaande Rust-tests in `selfwork::tests` blijven groen zonder gewijzigde testverwachtingen.
- Zekerheid: zeker

## 19. Bouw één gedeeld voortgangspaneel voor Chat, Council-ronde en Duo (#408)
- Probleem: Chat, Council-ronde en Duo gebruiken verschillende voortgangsweergaven, terwijl `task-progress.js` en `turn-status.js` maar beperkt worden hergebruikt.
- Bewijs: `task-progress.js` en `turn-status.js` worden niet gedeeld tussen Chat, Council-ronde en `app/src/pages/duo.js`.
- Oplossing: Maak één component met stappenlijst + "Gebruikt in deze sessie" (welke modellen, lokaal/cloud, welke skills en tools) voor Chat, Council-ronde en Duo.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: Alle drie schermen renderen dezelfde component en een test controleert dat lokaal vs cloud duidelijk vermeld staat.
- Zekerheid: zeker

## 20. Visuele snapshots + contrastcheck per thema in `frontend-quality.yml` (#330)
- Probleem: De rooktest controleert op fouten, maar nog niet op contrast of layout-regressies over alle thema's.
- Bewijs: `app/scripts/smoke-browser.mjs` draait nu alleen op 1280×800 en het standaardthema.
- Oplossing: Breid uit met een optionele `--screenshots`-modus (1280 px + 390 px) en axe-core/contrastcontrole als CI-artifact.
- Nut 4 · Werk 3 · Risico 1
- Klaar als: De CI-run uploadt snapshots voor desktop en mobiel en faalt bij een contrastfout van niveau *serious*/*critical*.
- Zekerheid: zeker

## Niet nagekeken
- De privé-repo met de losse apps is hier niet geciteerd (publieke repo).
- Echte Windows- en Android-runtimegedragingen (WebView2, Ollama-installatie, Tauri pop-out vensters en echte CLI-aanroepen) zijn niet live getest in deze analyse.
- `cargo test` is niet lokaal gedraaid (geen `cargo` geïnstalleerd op deze machine; alleen docs gewijzigd).
