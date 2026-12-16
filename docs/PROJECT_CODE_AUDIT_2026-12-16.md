# Projectbrede code-audit — 2026-12-16

**Status:** eerste statische auditronde; auditbasis `main` SHA `671815117e8e9c091790f3f703f917d67fa18fe4`.
**Auditor:** ChatGPT.
**Belangrijk:** dit is geen security-certificering. Geen lokale JS/Rust-tests, dependency-scans, fuzztests, Windows/WebView2- of Android-runtime-tests uitgevoerd.

## Samenvatting

De basis bevat nuttige beschermingen: providerkeys via keyring, Ed25519 + SHA-256 updaterverificatie, symlink-/padcontroles in de bibliotheek, escaped Markdown-rendering en een sandboxed App Studio-preview. Er zijn tegelijk meerdere concrete problemen die vóór een stabiele release opgelost moeten worden.

## Bevindingen

### AUD-001 — Hoog: update- en synchronisatietokens zijn niet gescheiden
**Bewijs:** `app/src/updates-ui.js:21,24-26` zegt dat de sleutel uitsluitend voor `the-council-data` is, adviseert alleen die repo Contents Read/Write en beweert dat updates zonder de sleutel werken. Maar `app/src-tauri/src/updater.rs:18,151-157,181-186,254-270` leest dezelfde keyring-entry `github-token` en gebruikt die om private releases/assets van `BigD2920/the-council` op te halen. `sync.rs` en `task_registry.rs` lezen eveneens `updater::read_token()`.
**Impact:** de aanbevolen token kan de private code-releases niet lezen; update-/sync-UI en implementatie spreken elkaar tegen. Eén token delen geeft bovendien onnodige gecombineerde rechten.
**Fix:** aparte keyring-accounts en UI-velden: update-token read-only voor `the-council`; sync-token alleen Contents Read/Write voor `the-council-data`. Geef iedere module de juiste token. Migreer bestaande credentials veilig en test ontbrekende/verkeerde scopes en afzonderlijk roteren/verwijderen.

### AUD-002 — Kritiek: automatisch geheugen omzeilt `sharing: "ask"`
**Bewijs:** `main.js:35` zet nieuwe profielen standaard op `sharing: "ask"`. `council-chat.js:62-75,127` vraagt toestemming voor profiel-/geheugencontext. Maar `personal-memory.js:128-137` blokkeert alleen `autoRemember === false` of `sharing === "none"`; bij `ask` stuurt het de vraag naar het eerste verbonden cloudlid. `council-chat.js:123,231` start die extractie automatisch na elk antwoord.
**Impact:** de volledige gebruikersvraag (max. 4.000 tekens) kan zonder aparte toestemming naar een cloudprovider worden gestuurd om feiten te extraheren, ook wanneer de privacykeuze 'eerst vragen' is. De prompt noemt gezondheid, inkomen, werk, studie, gezin en woonplaats. Een regex-geheimfilter is geen toestemming en geen betrouwbare privacygrens.
**Fix:** bij `ask` zonder expliciete toestemming geen cloudcall; automatisch onthouden standaard uit; bied lokale extractie aan waar mogelijk; vraag anders toestemming per bericht. Test dat bij `ask` zonder toestemming exact nul cloudcalls plaatsvinden.

### AUD-003 — Hoog: subprocess deadlocks en ineffectieve timeouts
**Bewijs:** `providers.rs:382-413` schrijft eerst de volledige prompt naar stdin en start pas daarna stdout/stderr-readers; de timeout start ook pas na stdin-write. Output wordt onbeperkt in geheugen gelezen. `selfwork.rs:853-900` doet hetzelfde, negeert stdin-writefouten en stopt met pipe-lezen na `MAX_OUTPUT_BYTES` / 64 KB in plaats van de rest te drainen.
**Impact:** een CLI die genoeg naar stdout/stderr schrijft terwijl stdin nog wordt geschreven kan de pipe vullen en de app blokkeren vóór de timeout start. In zelfwerk kan de child blokkeren zodra de reader zijn limiet bereikt. Provider-CLI-output kan onbeperkt geheugen gebruiken.
**Fix:** start drainthreads direct na spawn, start timeout direct na spawn, lees streams volledig maar bewaar alleen begrensde output, controleer stdin-writefouten, kill + wait + join bij timeout. Voeg regressietests toe met grote gelijktijdige stdin/stdout/stderr en output boven de limiet.

### AUD-004 — Middel/hoog: App Studio-preview kan localStorage niet normaal gebruiken
**Bewijs:** `apps.js:250` verplicht localStorage in gegenereerde apps; `apps.js:430` gebruikt `iframe sandbox="allow-scripts allow-forms"` zonder `allow-same-origin`.
**Impact:** sandboxed srcdoc zonder `allow-same-origin` heeft een opaque origin; localStorage kan daardoor een SecurityError geven. De ingebouwde preview voldoet niet aan de expliciete opslagbelofte. Voeg niet zomaar `allow-same-origin` toe: samen met scripts kan dat sandbox-isolatie ondermijnen.
**Fix:** bouw een veilige, app-ID-gebonden postMessage-opslagbrug met strikte bron-/schema-validatie, of maak preview-opslag expliciet niet beschikbaar. Behoud sandbox-isolatie en test schrijven/herladen/uitlezen in WebView2.

### AUD-005 — Middel: App Studio voert geen echte runtime-QA uit
**Bewijs:** `apps.js:273-295` vraagt een tweede model om code te beoordelen en eventueel te laten herschrijven. Er is geen echte syntaxcheck, browser-run, knop-/formulier-test of runtime smoke-test vóór de succesmelding.
**Impact:** modelreview kan fouten missen; de melding 'op fouten gecontroleerd' overschat de validatie.
**Fix:** voer HTML geïsoleerd uit; controleer syntax, console-errors, unhandled rejections, knoppen/formulieren en opslag. Toon aparte statussen voor AI-review, syntax, runtime en handmatige test. Noem ongeteste output prototype/concept.

### AUD-006 — Middel: taakclaims zijn geen agent-authenticatie en verlopen niet
**Bewijs:** `task_registry.rs:1-7` zegt expliciet dat agent/providerlabels zelfgerapporteerd zijn. `129-130,253-275`: blocked/in_progress blijven actief; alleen done/failed/cancelled laten claims los. `heartbeat_at` wordt opgeslagen maar niet gebruikt om claims te laten verlopen.
**Impact:** deelnemers met dezelfde datarepo-token kunnen zich in metadata als een andere agent voordoen; een gecrashte taak kan bestanden blijvend blokkeren.
**Fix:** documenteer dit als best-effort coördinatie; implementeer heartbeat-timeout + veilige stale/reclaim-flow met auditlog. Gebruik afzonderlijke agentidentiteiten als echte authenticatie nodig is.

### AUD-007 — Middel: builds zijn niet reproduceerbaar vastgezet
**Bewijs:** de huidige main-tree bevat geen `package-lock.json` of `Cargo.lock`; `package.json` en `Cargo.toml` laten transitieve versies dus opnieuw oplossen. Release-, Windows- en Android-workflows gebruiken `npm install`.
**Impact:** dezelfde commit kan later andere transitieve dependencies ophalen; builds zijn minder reproduceerbaar en supply-chain-/regressierisico stijgt.
**Fix:** commit lockfiles, gebruik `npm ci`, `cargo test --locked` / `cargo build --locked`; voeg dependency-, licentie- en secret-scans toe en pin GitHub Actions bij voorkeur op volledige commit-SHA's.

### AUD-008 — Middel: schermpauzebug zit nog in auditbasis main
**Bewijs:** main bevat de oude pause-handler in `app/src/screen.js` die alleen een runtime-vlag wijzigt. De echte track-pauzefix staat apart in PR #95 en is niet in deze auditbasis opgenomen.
**Impact:** UI kan 'gepauzeerd' tonen terwijl de videotrack frames blijft leveren.
**Fix:** beoordeel PR #95 op actuele CI, pause/resume/stop/track-ended en echte WebView2-test. Deze audit keurt PR #95 niet goed en voert geen merge uit.

## Positieve controles
- `app/src/chat-render.js`: ruwe HTML wordt ge-escaped; links beperkt tot http(s)/mailto en `noopener noreferrer`.
- `app/src/apps.js:430`: preview behoudt sandbox zonder `allow-same-origin`; behoud die isolatie bij opslagherontwerp.
- `app/src-tauri/src/library.rs:130-214`: directory-walk slaat symlinks over; padresolutie controleert canonical paths en bestandsgrootte.
- `app/src-tauri/src/updater.rs`: Ed25519-manifesthandtekening en SHA-256 installerhash worden vóór installatie gecontroleerd.
- `app/src-tauri/src/providers.rs`: cloudkeys via keyring; provider/model/bericht/afbeeldingsinvoer wordt gevalideerd.

## Test- en reviewstatus
| Controle | Status | Opmerking |
|---|---|---|
| Git tree op main | Uitgevoerd | Niet-truncated tree; SHA hierboven |
| Statische broncode-inspectie | Eerste brede pass | Frontend, Rust-backend, sync, updater, selfwork, App Studio, privacy en workflows bekeken; vervolgpass vereist voor alle edge cases |
| JavaScript/Rust lokaal | Niet uitgevoerd | Geen lokale clone/runtime |
| Windows/WebView2 | Niet uitgevoerd | Echte pc-test vereist |
| Android-toestel | Niet uitgevoerd | Echte toesteltest vereist |
| Dependency/security scan | Niet uitgevoerd | Lockfiles ontbreken op main |
| Onafhankelijke tweede review | Niet uitgevoerd | Andere AI moet bevindingen verifiëren |

## Vervolgvolgorde voor andere AI-agenten
1. AUD-001 token-scheiding.
2. AUD-002 privacy-consent voor automatisch geheugen.
3. AUD-003 subprocess-pipes, timeouts en outputlimieten.
4. AUD-004/AUD-005 veilige App Studio-opslag en runtime-QA.
5. AUD-006 taakclaim-expiratie en eerlijke identiteitslabels.
6. AUD-007 lockfiles en reproduceerbare CI.
7. AUD-008 onafhankelijke review en Windows-validatie van PR #95.

Lees vóór vervolgwerk ook `AGENTS.md`, `AI_COLLABORATION_PROTOCOL.md`, actuele PR-status en file claims. Maak per bevinding een geïsoleerde bugfix-PR; wijzig nooit rechtstreeks main; werk tests, activity log, tracker en PR-handoff bij. Geen enkele AI mag zelf mergen.
