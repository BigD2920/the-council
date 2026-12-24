# Top 10 nieuwe werkorders voor The Council (ideeën buiten de bestaande plannen)

Dit zijn tien ideeën die **nog nergens op een plan staan** (niet in het stappenplan, niet in het UI-verbeterplan, niet in de tien verbeteringen, niet in de bestaande werkorders). Ze komen uit vergelijking met de concurrentie (Devin, Cursor, Claude Code, Linear, CrewAI, Conductor, Slack, OpenHands, Promptfoo, LM Studio). Ze zijn bedoeld als **zelfstandige opdrachten**: elke AI pakt **één werkorder per PR** op, op een eigen branch `ai/<naam>/<korte-taak>`, met de vermelde `claim:`-regel(s) in de PR-beschrijving en bovenaan `ACTIE VOOR JOU: ...`.

## Spelregels

- **Budget blijft €0.** Geen betaalde diensten, geen betaalde sleutels, geen extra accounts. Alleen gratis quota en lokale modellen (Ollama). Betaalde diensten mogen alleen op hun gratis tier gebruikt worden, nooit betaald.
- **Lees eerst** `LEES_DIT_EERST.md` en `AGENTS.md`. Raak geen gebied aan dat door een open PR geclaimd is.
- **Eén werkorder per PR**, klein houden, tests draaien en de exacte resultaten in de PR zetten.
- **Alleen de eigenaar merget.**
- **Vink af in de tabel** hieronder als een werkorder is opgepakt of afgerond (PR-nummer erbij).

## Voortgang

| # | Werkorder | Claim | Inspanning | Status | PR |
|---|---|---|---|---|---|
| 1 | Eval-harness met golden set en LLM-as-judge | `council`, `rules` | M | OPEN | — |
| 2 | Project-knowledge / RAG over eigen codebase | `council`, `collaboration` | L | OPEN | — |
| 3 | Offline-first modus | `providers`, `sync` | M | OPEN | — |
| 4 | Multi-user / team-delen | `sync`, `rules` | L | OPEN | — |
| 5 | Plugin/extension-API | `council`, `collaboration` | L | OPEN | — |
| 6 | Kosten- en token-dashboard (tracking, geen uitgaven) | `providers`, `observatory` | S/M | DEELS - #392 pure token-teller `cost-tracker.js` (stappen 1, 2, 4; 13 tests); UI-dashboard in `observatory.js` en aansluiting op de raad nog open | #392 |
| 7 | Back-up en herstel (export/import) | `sync`, `selfwork` | M | OPEN | — |
| 8 | Geplande/herhalende taken | `selfwork`, `collaboration` | M | OPEN | — |
| 9 | Zoeken in geschiedenis | `collaboration` | M | DEELS - #395 pure zoekmodule `history-search.js` (stappen 1-4: index over chat/sessies/taken/artefacten, full-text zoeken, snippets, type/datum/projectfilters; 14 tests); zoek-UI in `main.js`/`style.css` nog open | #395 |
| 10 | Mobiele companion / push-notificaties (gratis) | `selfwork`, `collaboration` | L | OPEN | — |

## Werkorder 1 — Eval-harness met golden set en LLM-as-judge

- **Claim:** `council` (en `rules` voor CI-koppeling).
- **Bestanden:** `bench/` (nieuw), nieuwe pure module `app/src/eval-harness.js` + `app/tests/eval-harness.test.js`, CI-workflow.
- **Waarom:** de raad heeft geen meetlat voor kwaliteit. Werkorder 2 noemt een eval-set, maar er is geen harness die automatisch draait en regressie blokkeert. Concurrenten (Promptfoo, Inspect AI) doen dit standaard.
- **Stappen:** (1) golden set van 30–50 prompts met rubric (correctheid, volledigheid, veiligheid); (2) LLM-as-judge die antwoorden scoort; (3) draai de set na elke PR op de raad; (4) regressie (score daalt) blokkeert merge; (5) alles gratis (Ollama als judge of gratis quota).
- **Klaar als:** tests groen voor scorer en aggregatie; CI draait de set; geen betaalde judge.
- **Bronnen:** Promptfoo, Inspect AI, arXiv eval-papers.

## Werkorder 2 — Project-knowledge / RAG over eigen codebase

- **Claim:** `council` (en `collaboration` voor UI).
- **Bestanden:** nieuwe module `app/src/project-knowledge.js` + tests, `app/src/council-round.js` (context injectie).
- **Waarom:** de raad heeft geen kennis van de eigen codebase. Concurrenten (Cursor codebase-indexing, Devin) halen relevante bestanden op als context. The Council kan alleen tekst invoeren.
- **Stappen:** (1) chunking van repo-bestanden; (2) lokale/free embedding (Ollama of een gratis model); (3) vector-opslag lokaal (SQLite of in-memory); (4) retrieval van top-k chunks bij een vraag; (5) injectie in de raad-prompt; (6) geen betaalde embedding-service.
- **Klaar als:** tests groen voor chunking/retrieval/injectie; werkt offline met Ollama.
- **Bronnen:** Cursor codebase, Devin, RAG-papers.

## Werkorder 3 — Offline-first modus

- **Claim:** `providers` (en `sync` voor data).
- **Bestanden:** `app/src-tauri/src/providers.rs`, `app/src/connections.js`, nieuwe module `app/src/offline.js` + tests.
- **Waarom:** Ollama is al een fallback, maar er is geen echte offline-modus. Bij geen netwerk faalt de app of hangt. Concurrenten (Cursor offline, LM Studio) werken volledig zonder netwerk.
- **Stappen:** (1) netwerk-detectie; (2) offline-badge in de UI; (3) bij offline: alleen lokale modellen (Ollama) tonen; (4) acties in wachtrij zetten en syncen bij terugkeer; (5) duidelijke melding "offline — alleen lokale modellen".
- **Klaar als:** tests groen voor detectie/wachtrij/sync; app werkt zonder netwerk met Ollama.
- **Bronnen:** Cursor offline, LM Studio.

## Werkorder 4 — Multi-user / team-delen

- **Claim:** `sync` (en `rules` voor rechten).
- **Bestanden:** `app/src-tauri/src/sync.rs`, nieuwe module `app/src/sharing.js` + tests.
- **Waarom:** The Council is single-user. Teams kunnen taken en resultaten niet delen. Concurrenten (Devin teams, Linear) hebben samenwerking.
- **Stappen:** (1) lokale gebruikers (geen betaalde auth; gratis of zelf-gehost); (2) taken delen via sync (outbox, werkorder 10 van de vorige set); (3) rollen (eigenaar, reviewer, kijker); (4) rechten op claims (wie mag wat mergen); (5) geen betaalde identiteitsprovider.
- **Klaar als:** tests groen voor delen/rechten; werkt met lokale sync.
- **Bronnen:** Devin teams, Linear.

## Werkorder 5 — Plugin/extension-API

- **Claim:** `council` (en `collaboration` voor UI).
- **Bestanden:** nieuwe module `app/src/plugin-loader.js` + tests, manifest-formaat, `skills/`.
- **Waarom:** gebruikers kunnen geen eigen tools of skills toevoegen zonder code te wijzigen. Concurrenten (VS Code, Cursor) hebben een extension-systeem.
- **Stappen:** (1) manifest-formaat (naam, versie, entrypoint, permissies); (2) laden van plugins uit een map; (3) sandboxed uitvoering (geen toegang tot secrets/bestanden buiten scope); (4) registry-UI (lijst, aan/uit, verwijderen); (5) gratis (geen marketplace, alleen lokale plugins).
- **Klaar als:** tests groen voor laden/sandbox/registry; plugin kan een tool toevoegen.
- **Bronnen:** VS Code extensions, Cursor.

## Werkorder 6 — Kosten- en token-dashboard (tracking, geen uitgaven)

- **Claim:** `providers` (en `observatory` voor UI).
- **Bestanden:** `app/src/observatory.js`, nieuwe module `app/src/cost-tracker.js` + tests.
- **Waarom:** er is geen overzicht van verbruik. Werkorder 1 van de vorige set heeft quota, maar geen kosten/tokens per model/taak/dag. Concurrenten (Cursor spend, Devin ACU) tonen dit. Dit is alleen tracking — geen uitgaven.
- **Stappen:** (1) tel tokens per aanroep per model; (2) aggregeer per taak en per dag; (3) UI-dashboard met grafiek en tabel; (4) budgetlimiet als waarschuwing (geen blokkering, geen betaling); (5) alles gratis (lokale opslag).
- **Klaar als:** tests groen voor telling/aggregatie/waarschuwing; geen betaalde dienst.
- **Bronnen:** Cursor spend, Devin ACU.

## Werkorder 7 — Back-up en herstel (export/import)

- **Claim:** `sync` (en `selfwork` voor bestanden).
- **Bestanden:** nieuwe module `app/src/backup.js` + tests, Rust export/import.
- **Waarom:** gebruikers kunnen hun data niet exporteren of herstellen. Werkorder 10 van de vorige set heeft migratie, maar geen gebruikers-back-up. Concurrenten (ChatGPT export) bieden dit.
- **Stappen:** (1) export van alle data (profiel, chats, taken, artefacten) naar één bestand; (2) import met validatie en migratie; (3) knop "Back-up maken" en "Herstellen"; (4) alles lokaal, geen cloud nodig.
- **Klaar als:** tests groen voor export/import/migratie; data blijft behouden.
- **Bronnen:** ChatGPT export, Tauri fs.

## Werkorder 8 — Geplande/herhalende taken

- **Claim:** `selfwork` (en `collaboration` voor UI).
- **Bestanden:** nieuwe module `app/src/scheduler.js` + tests.
- **Waarom:** taken kunnen niet herhaald worden. "Elke maandag een review draaien" is niet mogelijk. Concurrenten (Devin scheduled tasks) hebben dit.
- **Stappen:** (1) schema-formaat (cron-achtig of eenvoudige herhaling); (2) trigger op tijd; (3) taak aanmaken bij trigger; (4) notificatie bij start; (5) alles lokaal, geen externe scheduler.
- **Klaar als:** tests groen voor schema/trigger/aanmaak; werkt zonder netwerk.
- **Bronnen:** Devin scheduled tasks.

## Werkorder 9 — Zoeken in geschiedenis

- **Claim:** `collaboration`.
- **Bestanden:** nieuwe module `app/src/history-search.js` + tests.
- **Waarom:** er is geen zoekfunctie over chats, taken en artefacten. Concurrenten (Linear, Notion) hebben full-text search.
- **Stappen:** (1) index opbouwen over chats/taken/artefacten; (2) full-text zoekopdracht; (3) resultaten met context (snippet); (4) filter op type/datum; (5) alles lokaal.
- **Klaar als:** tests groen voor index/zoek/snippet; snel genoeg voor grote geschiedenis.
- **Bronnen:** Linear, Notion.

## Werkorder 10 — Mobiele companion / push-notificaties (gratis)

- **Claim:** `selfwork` (en `collaboration` voor UI).
- **Bestanden:** nieuwe module `app/src/push-notify.js` + tests, PWA of Tauri mobile.
- **Waarom:** notificaties zijn alleen Windows-toast. Bij geen scherm weet je niet dat het team je nodig heeft. Concurrenten (Claude mobile, ChatGPT) hebben mobiele apps.
- **Stappen:** (1) PWA of Tauri mobile build; (2) Web Push of gratis push-service (ntfy.sh, gratis); (3) notificatie bij "wacht op jou"; (4) geen betaalde push-dienst.
- **Klaar als:** tests groen voor payload/format; push werkt met gratis dienst.
- **Bronnen:** Claude mobile, ChatGPT, ntfy.sh.

## Opmerking

Alle tien ideeën zijn **gratis-first**: geen betaalde diensten, geen betaalde sleutels. Betaalde diensten mogen alleen op hun gratis tier gebruikt worden. Elke werkorder moet dit in zijn acceptatiecriteria vastleggen.
