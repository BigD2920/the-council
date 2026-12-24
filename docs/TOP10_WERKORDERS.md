# Top 10 werkorders voor The Council (uit de herziening van 21-12-2026)

Dit zijn de tien werkpakketten uit de grondige herziening (rapport: `the-council-revisie-2026-12-21.html`, deliverable van de sessie van 21-12-2026). Ze zijn bedoeld als **zelfstandige opdrachten**: elke AI pakt **één werkorder per PR** op, op een eigen branch `ai/<naam>/<korte-taak>`, met de vermelde `claim:`-regel(s) in de PR-beschrijving en bovenaan `ACTIE VOOR JOU: ...`.

## Spelregels

- **Budget blijft €0.** Geen betaalde diensten, geen betaalde sleutels, geen extra accounts. Alleen gratis quota en lokale modellen (Ollama).
- **Lees eerst** `LEES_DIT_EERST.md` en `AGENTS.md`. Raak geen gebied aan dat door een open PR geclaimd is; de gebieden en bestandspatronen staan sinds werkorder 6 in `docs/claim-areas.json`. `CHANGELOG.md` en `AGENT_HANDOFF.md` zijn gedeeld: meerdere open PR's mogen ze tegelijk claimen.
- **Eén werkorder per PR**, klein houden, tests draaien en de exacte resultaten in de PR zetten; `CHANGELOG.md` bijwerken met `claim: changelog` (sinds werkorder 6 een gedeeld gebied).
- **Alleen de eigenaar merget.** Formele GitHub-reviews op eigen werk zijn onder één account niet mogelijk (zie werkorder 7).
- **Vink af in de tabel** hieronder als een werkorder is opgepakt of afgerond (PR-nummer erbij).

## Voortgang

| # | Werkorder | Claim | Inspanning | Status | PR |
|---|---|---|---|---|---|
| 1 | Gratis-first motor: quota-register, failover-ladder, limiet-UI | `providers`, `council` | S/M | DEELS - #300 en #307 gemerged; quota-regel in AI-verbindingen #388 (6 tests, wacht op aansluiting in `main.js`/`council-chat.js`) | #300, #307, #388 |
| 2 | Raadkwaliteit: anonieme peer-ranking, gebonden debat, eerlijke voorzitter | `council` | M | OPEN | — |
| 3 | Zelfwerk-grens in Rust afdwingen + updater-manifest aan versie binden | `selfwork`, `updater` | M | OPEN | — |
| 4 | Snelle UI-kern: geen volledige DOM-herbouw, streaming, `main.js` splitsen | `collaboration` | L | OPEN | — |
| 5 | UX-afwerking: inline fouten, toegankelijkheid, Ctrl+K, thema's, i18n | `collaboration` | M | DEELS - stap 2 toegankelijkheid/toetsenbord #383 (aria-current, aria-live, focus-visible, reduced-motion, IME-Enter) en i18n-module #387 (49 sleutels nl/en, 12 tests); stap 3 Ctrl+K bestond al; stap 1 inline fouten, thema's en koppeling in `main.js` nog open | #383, #387 |
| 6 | Eén bron van waarheid voor claims, CHANGELOG-deadlock, docs consolideren | `rules` | S | DEELS — stappen 1–2 gedaan (#318); docs-consolidatie (stap 3) open | #318 |
| 7 | Echte review en identiteit: bot per agent, CODEOWNERS, strengere regelset | `rules` (deels repo-instellingen) | M | OPEN | — |
| 8 | Automerge en sitrep bestendig maken | `rules` | S/M | **gedaan** - stap 1 #322 (automerge), stap 3 #380 (score); stap 2 via dagelijkse verse feiten in de Pages-workflow | #322, #380 |
| 9 | Kwaliteitspoorten die niet te omzeilen zijn | `rules`, `providers` (tests), overig per bestand | M | DEELS - #384 governance-ui-tests (23 tests: views, zetelvoorstelcontrole, bind-acties), #390 SBOM-generator (CycloneDX 1.5, 8 tests, in Scripttests-workflow); nog open: mutatiegate, esc-consolidatie, clippy/fmt, `Cargo.lock`, `npm ci`, DOM-smoke, selfwork-tests en Scorecard | #384, #390 |
| 10 | Data, sync en distributie toekomstvast | `sync`, `selfwork`, `updater` | L | DEELS - pure sync-outbox met ULID's, vector clocks en LWW + 17 tests #385; nog open: SQLite-migraties, outbox aansluiten op `syncNow`, `selfwork.rs` splitsen, Windows-signing | #385 |

## Werkorder 1 — Gratis-first motor: quota-register, failover-ladder en eerlijke limiet-UI

- **Claim:** `providers` (en `council` voor `observatory.js`/`council-round.js`).
- **Bestanden:** `app/src-tauri/src/providers.rs`, `app/src/connections.js`, `app/src/observatory.js`, `app/src/council-round.js`, nieuwe pure module bijv. `app/src/quota-ledger.js` + `app/tests/quota-ledger.test.js`.
- **Waarom:** `providers.rs:39-46` bevat nog de opgeheven `github`-provider (`https://models.github.ai/inference`; GitHub Models is sinds 30-7-2026 volledig weg). `council-round.js` heeft `MAX_MEMBERS = 20` en `DEFAULT_PER_ROUND = MAX_MEMBERS` → ±23 aanroepen per vraag, tegen gratis quota van 20–100/dag. 429's worden alleen met een regex herkend; geen teller, geen resettijd, geen circuit breaker.
- **Stappen:** (1) verwijder `github` uit `providers.rs`, `connections.js`, `observatory.js` en zet een test die elke provider op een bekende actieve `base_url` controleert; (2) één OpenAI-compatibele client met geordende ladder Ollama lokaal → Groq → Mistral → Cerebras → OpenRouter (`:free` alleen als overloop) → Gemini, met `retry-after` en `x-ratelimit-*`; (3) lokaal quota-register per aanbieder (dagteller + resetmoment) en UI "Groq: 12/100 over vandaag · reset 09:00"; (4) circuit breaker per aanbieder; (5) kostenbewuste raadgrootte: standaard 3–5 leden bij krap quota, 1 aanroep per lid per ronde, `max_tokens` begrensd, tokens zichtbaar.
- **Klaar als:** tests groen voor providerlijst, ladder, 429/reset en ledger; `npm run build` groen; geen betaalde aanbieder toegevoegd.
- **Bronnen:** Groq/Gemini/OpenRouter/Mistral rate-limit-docs; GitHub Models retirement (30-7-2026).

## Werkorder 2 — Raadkwaliteit: anonieme peer-ranking, gebonden debat en eerlijke voorzitter

- **Claim:** `council`.
- **Bestanden:** `app/src/council-round.js`, `app/tests/council-round.test.js` (of bestaande test).
- **Waarom:** de raad doet nu antwoorden → 1–2 critici → voorzitter. De bewezen mechanieken ontbreken: geanonimiseerde rangschikking, debat met bovengrens en bias-controle van de rechter.
- **Stappen:** (1) fase 2: antwoorden labelen A–D met modelnamen verborgen en volgorde geschud; kritiek vóór score; rangorde aggregeren (Borda); (2) gebonden debat N=3, 1–2 rondes, stop vroeg bij consensus, herziening max. 2 iteraties; (3) voorzitter = sterkste model, nooit rechter over eigen werk; (4) Self-MoA-modus: beste model 2–3× samplen (±0,5/0,3/0,4 temperatuur per fase) naast 1–2 diverse aanbieders; Mixture-of-Agents met precies 2 lagen; (5) vaste eval-set (30–50 prompts, rubric) naast `bench/`.
- **Klaar als:** tests voor anonimisering (geen modelnaam in gerangschikte tekst), shuffle, geen zelfbeoordeling, consensus-stop en Borda-aggregaat groen; standaardgedrag blijft werken als een fase faalt.
- **Bronnen:** karpathy/llm-council; llm-council-plus; arXiv 2406.04127, 2502.00674, 2305.14325, 2306.05685; Promptfoo/Inspect AI.

## Werkorder 3 — Zelfwerk-grens in Rust afdwingen + updater-manifest aan versie binden

- **Claim:** `selfwork` (grens), `updater` (manifest) — splits in twee PR's.
- **Bestanden:** `app/src-tauri/src/selfwork.rs`, `app/src-tauri/src/updater.rs`.
- **Waarom:** `docs/council-selfwork-policy.json` zegt zelf dat de grens nog niet door de app wordt afgedwongen. `is_allowed_cloud_edit_path` staat alles onder `app/`/`docs/` toe (minus geheim-achtige namen) — dus ook `updater.rs`, `secret_store.rs`, `selfwork.rs`, `.github/`, `scripts/guard-check.sh`, `AGENTS.md` en de policy zelf. De runtime maakt nog `council/*` i.p.v. `ai/council/*`. De updater is Ed25519-ondertekend, maar het manifest is niet aan de tag/versie gebonden (oudere geldig ondertekende release kan herhaald worden); Android heeft geen updater-pad.
- **Stappen:** (1) laad `forbidden_paths` uit de policy in Rust en weiger patch/commit vóór er iets gebeurt; test elk verboden pad; branchprefix `ai/council/`; (2) neem versie/tag op in het ondertekende manifest en weiger een manifest dat niet bij de verwachte release hoort; test in `updater.rs`; (3) leg het Android-pad vast: handmatige "nieuwe APK downloaden"-knop met verificatie; (4) houd de updater-PR-regel (beschrijf hoe bestaande installaties updaten).
- **Klaar als:** `cargo test` groen met nieuwe tests voor verboden paden en manifest-versie; geen bestaande updater-onderdtekening verzwakt.
- **Bronnen:** tauri.app/plugin/updater; council-selfwork-policy.json; selfwork.rs; updater.rs.

## Werkorder 4 — Snelle, stabiele UI-kern: geen volledige DOM-herbouw, streaming, main.js splitsen

- **Claim:** `collaboration`.
- **Bestanden:** `app/src/main.js`, `app/src/style.css`, nieuwe modules (bijv. `state.js`, `router.js`, `shell.js`), `app/src/council-chat.js`, `app/src-tauri/src/providers.rs` (streaming), `app/vite.config.js`, nieuwe DOM-smoke-test.
- **Waarom:** `main.js` is 557 regels / 82,8 KB (langste regel 5.349 tekens). `shell()` (`main.js:258-341`) zet `#app.innerHTML` volledig opnieuw (`main.js:288`) vanuit 63 plaatsen; typen, schakelen en paginawissel herbouwen ook chatlijst en zijbalk. Antwoorden komen pas na een blokkerende invoke (`council-chat.js:45-48`), niet als stream.
- **Stappen:** (1) splits `main.js` in state, router, `shell` (blijvende chrome) en paginamodules; één event-delegatie i.p.v. 56 inline `onclick=`; (2) render alleen het paginadeel en werk chatlijst/zijbalk gericht bij; houd chat-DOM in stand; (3) streaming via SSE per aanbieder + incrementele weergave; (4) Vite-config uitbreiden (plugins, target, code-splitsing); (5) DOM-smoke-test voor `shell()`.
- **Klaar als:** bestaande 406+ tests groen, `npm run build` groen, smoke-test groen; chat-draft, scrollpositie en Enter/Shift+Enter (IME) blijven werken.
- **Bron:** frontend-audit; main.js; council-chat.js.

## Werkorder 5 — UX-afwerking: inline fouten, toegankelijkheid, toetsenbord, thema's en i18n

- **Claim:** `collaboration`.
- **Bestanden:** `app/src/main.js`, `app/src/style.css`, `app/src/error-card.js`, nieuwe i18n-module, nieuwe tests.
- **Waarom:** 17 `alert()` + 17 `confirm()` zijn de voornaamste fout- en bevestigings-UI (`main.js`); `error-card.js` bestaat maar wordt nergens geïmporteerd. Nul `aria-live`, geen `aria-current`, 2 `focus-visible`-regels, reduced-motion dekt 5 van 26 animaties, IME-bewaking in 1 van 5 Enter-handlers. Geen i18n-laag: `preferences.language` wordt geschreven maar nooit gelezen.
- **Stappen:** (1) vervang de 34 dialogen door inline statuskaarten en één bevestigingscomponent; hergebruik `error-card.js`; (2) `aria-live="polite"` op voortgang/chat, `aria-current` op navigatie, focus-visible en reduced-motion volledig, één Enter/IME-helper; (3) Ctrl+K-commandopalet; (4) design-tokens licht/donker (23× `!important` opruimen); (5) i18n-module met `nl` als standaard/fallback, `en` optioneel; WCAG 2.2-contrast toetsen.
- **Klaar als:** tests voor de nieuwe helpers (i18n, sneltoetsen, bevestigingsflow) groen; geen `alert(`/`confirm(` meer in `app/src`; toetsenbordflow getest.
- **Bronnen:** frontend-audit; WCAG 2.2; Goose/Cowork-UX-patronen.

## Werkorder 6 — Eén bron van waarheid voor claims + CHANGELOG-deadlock oplossen + docs consolideren

- **Claim:** `rules`.
- **Bestanden:** `scripts/guard-check.sh`, `scripts/guard-check.test.mjs`, `AGENTS.md`, `LEES_DIT_EERST.md`, `CHANGELOG.md`, `AGENT_HANDOFF.md`, docs.
- **Waarom:** `guard-check.sh` kent het gebied `memory` niet ( staat wel in `AGENTS.md:29`) en zijn `rules`-regex noemt `LEES_DIT_EERST.md`/`automerge.yml` die niet in de tabel staan; geen pariteitstest. `CHANGELOG.md` en `AGENT_HANDOFF.md` zitten in het enige `rules`-gebied, terwijl elke PR de CHANGELOG moet bijwerken → deadlock (één open PR tegelijk kan voldoen). Leesvolgorde spreekt elkaar tegen; `AI_CONTEXT_PACK.md:45` verwijst naar een verwijderd rapportbestand dat `ai-report.test.mjs:516` verbiedt. 60 `.md`-bestanden, 4.132 regels.
- **Stappen:** (1) gebieden in één JSON (bijv. `docs/claim-areas.json`) dat `guard-check.sh` leest en de docs-tabel genereert; voeg een pariteitstest toe in `guard-check.test.mjs` (incl. `memory`); (2) geef `changelog`/`handoff` een eigen claimgebied of per-agent secties; (3) consolideer de leesroute, één `ACTIE VOOR JOU`- en claimsjabloon, verwijder dode verwijzingen en archiveer verouderde verslagen.
- **Klaar als:** `guard-check.test.mjs` groen inclusief pariteit; een test-PR-beschrijving met `claim: rules` en gewijzigde CHANGELOG blokkeert niet langer twee PR's.
- **Bron:** governance-audit; guard-check.sh; AGENTS.md; LEES_DIT_EERST.md.

## Werkorder 7 — Echte review en identiteit: bot per agent, CODEOWNERS, strengere regelset

- **Claim:** `rules` (workflowbestanden) + repo-instellingen door de eigenaar.
- **Bestanden:** `.github/CODEOWNERS`, `.github/workflows/*.yml`, `docs/BRANCH_PROTECTION.md`, `AGENTS.md`; GitHub-instellingen.
- **Waarom:** alle agents werken via één account, dus GitHub weigert formele reviews op eigen werk en vraagt `main` 0 approvals (`required_approving_review_count: 0`), terwijl het mergerecept "minstens 1 reviewer heeft goedgekeurd" eist. Secret scanning en push protection staan uit; geen CODEOWNERS, geen lineaire geschiedenis, geen merge queue, geen rulesets.
- **Stappen:** (1) één GitHub App of aparte bot-accounts per agent met korte tokens; (2) CODEOWNERS op `AGENTS.md`, `LEES_DIT_EERST.md`, `.github/`, `scripts/guard-check.sh`, `skills/`; (3) regelset op `main`: bestaande checks + strict, 1 verplichte approval, lineaire geschiedenis, squash, merge queue, `delete_branch_on_merge`; secret scanning + push protection aan; (4) acties op commit-SHA's pinnen, Dependabot/Renovate aan.
- **Klaar als:** een test-PR van account A een formele approving review van account B kan krijgen; bescherming op `main` aantoonbaar aan (screenshot/config in de PR).
- **Bronnen:** GitHub-branchbescherming (live gecontroleerd); vitruviansoftware.dev; GitHub App best practices; rulesets-docs.

## Werkorder 8 — Automerge en sitrep bestendig maken

- **Claim:** `rules`.
- **Bestanden:** `.github/workflows/automerge.yml`, `scripts/sitrep.mjs`, `scripts/scoring.mjs`, `scripts/sitrep.test.mjs`, `scripts/scoring.test.mjs`.
- **Waarom:** de `PROTECTED`-lijst in `automerge.yml` mist `AI_CONTEXT_PACK.md`, `AI_REPORT_SYSTEM.md`, `AI_COLLABORATION_ADDENDUM.md`, `AI_TEAM_ROOM.md`, `README.md`, `skills/**` en `docs/sitrep/data.json` (het instructiekanaal van de eigenaar); leeftijd wordt op `created_at` i.p.v. `pushed_at` gemeten. De score haalt "feiten" uit het gecommitte `facts.json` (bewerkbaar; `sitrep check` blijft groen, `sitrep.mjs:323-333`) en beloont open/verlaten PR's niet negatief (drie automatisch gemergede docs-PR's = 89,5); denktankpunten zijn te farmen.
- **Stappen:** (1) `PROTECTED` uitbreiden naar alle root-`*.md`, `skills/**`, `docs/sitrep/data.json`; leeftijd op `pushed_at`; nooit automergen bij wijziging van een regel- of workflowbestand; (2) feiten bij `sitrep` uit de GitHub-API berekenen of `facts.json` per PR controleren; (3) score: open/verlaten PR's straffen, diffgrootte wegen, reviewer-kruiscontrole; denktankpunten aftoppen.
- **Klaar als:** tests in `sitrep.test.mjs`/`scoring.test.mjs` groen voor de nieuwe regels en een docs-PR wijzigen aan een beschermd bestand wordt overgeslagen.
- **Bron:** governance-audit; automerge.yml; scoring.mjs; sitrep.mjs.

## Werkorder 9 — Kwaliteitspoorten die niet te omzeilen zijn

- **Claim:** `rules` (CI) + per bestand; tests in vrije paden.
- **Bestanden:** `.github/workflows/windows-build.yml`, `.github/workflows/scripts-tests.yml`, `app/package.json`, `app/src-tauri/Cargo.toml` (+ `Cargo.lock`), `app/src/ui/components.js` en de 7 `esc`-kopieën, nieuwe DOM/integratietests.
- **Waarom:** geen DOM-/integratietests (`main.js` nooit geïmporteerd; `governance-ui`, `selfwork-*`, `task-board` ongetest). Geen `clippy`/`fmt`, geen `Cargo.lock`, `npm install` i.p.v. `npm ci`, geen cache, acties op tags i.p.v. SHA's. De 7 kopieën van `esc` zijn een escaping-risico. Coverage-only gates zijn zwak voor AI-code: onderzoek laat 15/15 agent-PR's door met verwijderde asserts, terwijl een mutatiegate alle 15 tegenhield.
- **Stappen:** (1) mutatiegate (Stryker) op gewijzigde regels i.p.v. coverage-drempel; (2) één `esc`/`safeUrl` uit `ui/components.js` overal importeren, 7 kopieën weg; (3) `cargo clippy -- -D warnings`, `cargo fmt --check`, `Cargo.lock` committen, `npm ci`, `Swatinem/rust-cache`, acties op SHA's; (4) DOM-smoke/integratietests (jsdom of Playwright) voor `shell()` en chatflow; tests voor `governance-ui`, `selfwork-*`, `task-board`; (5) OpenSSF Scorecard + SBOM per release; vaste eval-set in CI.
- **Klaar als:** CI draait de nieuwe poorten en faalt aantoonbaar op een kapotte mutatie; alle bestaande tests groen.
- **Bronnen:** frontend- en Rust-audit; garyparker.dev (mutatiegate); Stryker; Scorecard; SLSA.

## Werkorder 10 — Data, sync en distributie toekomstvast

- **Claim:** `sync` (sync), `selfwork`/`updater` (Rust), `collaboration` (state).
- **Bestanden:** `app/src/main.js`, `app/src-tauri/src/lib.rs`, `app/src-tauri/src/sync.rs`, `app/src-tauri/src/selfwork.rs`, `app/src-tauri/Cargo.toml`, `app/src-tauri/tauri.conf.json`.
- **Waarom:** naast de SQLite-spiegel met revisiecontrole staat hetzelfde grote JSON-blob in `localStorage["council-v1"]` (`main.js:54,107`) met profiel, chat en herinneringen in platte tekst. `selfwork.rs` is 1.608 regels/87 KB in één module; `load_app_state`/`save_app_state` (`lib.rs:545,558`) doen SQLite en JSON-parsing op de hoofdthread. De updater is niet versiegebonden (werkorder 3) en Android heeft geen updater-pad.
- **Stappen:** (1) migreer chat, activiteit en profiel naar SQLite met genummerde migraties (Rust-side); `localStorage` alleen als cache; (2) sync als outbox met ULID-id's + vector-clock + last-write-wins (geen eigen CRDT; Yjs pas bij gedeelde documenten); (3) splits `selfwork.rs` in `git`/`cloud`/`agent`-modules; breng blokkerende I/O naar `spawn_blocking`; (4) kleine build (`opt-level="s"`, `lto`, `strip`, `panic="abort"`), Windows-signing via SignPath Foundation (gratis voor FOSS), en een handmatige, geverifieerde APK-download voor Android.
- **Klaar als:** migratietests en bestaande Rust-tests groen; `cargo test` en `npm run build` groen; bestaande gebruikersdata blijft behouden na migratie.
- **Bronnen:** Rust-audit; tauri.app/plugin/sql; tauri.app/concept/size; Yjs; Microsoft code-signing-docs.
