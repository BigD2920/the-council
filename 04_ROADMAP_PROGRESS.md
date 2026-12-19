# Roadmap and progress register
Version 0.9.0 | Updated 2026-12-19

## Phase 0 — Foundation
Done. Publieke repo `BigD2920/the-council` (sinds 2026-12-15), privé datarepo `BigD2920/the-council-data`, documentatie, handoff, besluitenlog, providerbeleid, veiligheidsregels, AI-rapport- en peerscoresysteem (v2), sitrep-pagina, eigenaar-invoerarchief, werkbord en verbetervoorstellen met stemming staan. Samenwerkingsbewaker, scripttests, Windows-build en Android-build draaien in GitHub Actions.

## Phase 1 — Desktop and Companion
**Done in de app, acceptatietests open.** Tauri 2-app in `app/` met dashboard, 20 stoelen (5/5/5/5), kandidaat-observatorium, nominatie/goedkeuring, back-up en herstel. Apart always-on-top companion-venster, systeemvak en sneltoets `Ctrl+Alt+C` bestaan. Desktop pet is aan/uit te zetten in Instellingen. De nieuwste ondertekende release is v0.2.69 (2026-12-19); de app installeert die zelf. Echte runtime-tests op een Windows-pc zijn nog niet allemaal vastgelegd.

## Phase 2 — Workspace shell, chat and learning
**Grotendeels klaar.** Projecten met eigen venster en instructies, één centraal profiel, gesprekslog in SQLite (WAL, revisiecontrole, 100 MB-grens), geheugen, leercentrum, tabbalk met meerdere pagina's (PR #178), thema's (PR #161), Apps Studio (`app/src/apps.js`), knop voor stappen tonen en anonieme gegevens. Nog open: genormaliseerd relationeel schema, volledige tekstzoekfunctie, bewaartermijn-UI en versleuteling van de database.

## Phase 3 — Provider foundation and live chat
**In gebruik.** Gratis providers Groq, Google Gemini (AI Studio) en OpenRouter (`:free`), plus Claude Code en Gemini CLI als lokale programma's en lokale Ollama. Sleutels in Windows Credential Manager, Android Keystore of iOS Keychain. Compacte sleutelrij met toon/verberg (PR #167). Council-ronde: leden antwoorden parallel, één gratis lid bekritiseert, een voorzitter schrijft het eindantwoord. €0-budget blijft de standaard.

## Phase 4 — Voice
**Deels gebouwd.** Nederlandse Web Speech-spraak (onderbreken, mute, apparaten, terugvaloptie) en de UI bestaan (`app/src/voice.js`); echte tests op Windows/WebView2 en Android ontbreken nog.

## Phase 5 — Live screen sharing
**Deels gebouwd.** Schermkeuze van het besturingssysteem, duidelijke indicator, pauzeren/stoppen, rode vlekken verbergen en multimodale aanroepen bestaan (`app/src/screen.js`); echte tests op Windows ontbreken nog.

## Phase 6 — Specialist panels
**Deels gebouwd.** Top-3 samenwerkende teams per rol (spraak, scherm/visie, code, redeneren, onderzoek, documenten) en de bijbehorende tests bestaan (`app/src/specialist-teams.js`). Nog open: echte koppeling van alle teams aan de providers en een vaste meetlat.

## Phase 7 — 20-seat Council and roster governance
**In gebruik.** 5/5/5/5 is een harde regel in code en tests; pin/veto/vacatie, plafonds en kandidatenwissel binnen hetzelfde blok met goedkeuring van de eigenaar bestaan. De Orchestrator (alle AI's samen één antwoord laten maken, reviewen en stemmen; repo-link → agents coderen → andere agents reviewen) is nog niet gebouwd.

## Phase 8 — Council-wide continuous improvement
**Deels gebouwd.** Verbeterbord en anonieme ronde met voorstellen, kritiek en goedkeuren/uitstellen/afwijzen bestaan (`app/src/improvement.js`). De repo-kant (AI's leveren kleine PR's, alleen de eigenaar merget) werkt via GitHub. Een volledig automatische zelfverbeterlus is nog niet gebouwd.

## Phase 9 — Optimizer and model observatory
**Deels gebouwd.** Kandidaat-observatorium en een vaste aanbevolen lijst bestaan; automatisch nieuwe modellen ontdekken en live benchmarken is nog niet gebouwd.

## Phase 10 — Hardening and release
**Grotendeels klaar.** Ondertekende releases via GitHub Actions (Ed25519 + SHA-256), bijwerken vanuit de app, back-up van de database vóór installatie, sleutels buiten de database, Samenwerkingsbewaker en scripttests in CI. Synchronisatie tussen apparaten staat altijd aan (PR #174). Automatisch bijwerken zonder knop of vraag staat in PR #180. Nog open: acceptatietests op echte Windows- en Android-apparaten, Android-bijwerken, versleutelde database en privacy-export.

## Phase 11 — Mobile version (Issue #9)
**Deels gebouwd.** Android-app (Tauri 2 Mobile) met APK-build in CI, Android Keystore voor sleutels en synchronisatie met dezelfde datarepo. iOS en echte tests op een telefoon zijn nog niet afgerond.

## Progress snapshot
| Item | Status (2026-12-19) | Evidence / next step |
|---|---|---|
| Publieke repo + privé datarepo | Done | `BigD2920/the-council` (publiek), `BigD2920/the-council-data` (privé) |
| AI-onboarding, handoff en besluitenlog | Done | `AGENTS.md`, `AI_CONTEXT_PACK.md`, `AGENT_HANDOFF.md`, `USER_REQUIREMENTS_AND_DECISIONS.md` |
| AI-rapport- en peerscoresysteem v2 | Done | `docs/ai-report/ledger.json`, sitrep-pagina `docs/sitrep/index.html`, scripts + tests |
| Sitrep-pagina met live PR-status | Done | `docs/sitrep/index.html`; instructies op de tab Instructies |
| Automatische instructies via GitHub-issue | In review | PR #173; wacht op repo-instelling "Allow GitHub Actions to create and approve pull requests" |
| Windows-app (Tauri 2) + ondertekende releases | In gebruik | `app/`; nieuwste release v0.2.69 (2026-12-19) |
| SQLite-persistentie, projecten, profiel, log | In gebruik | `app/src-tauri/src/`; WAL, revisiecontrole |
| Gratis AI-providers + Claude Code + Gemini CLI + Ollama | In gebruik | `app/src/connections.js`, `app/src-tauri/src/providers.rs` |
| Council-ronde | In gebruik | `app/src/council-round.js` |
| Bibliotheek + Claude-taken | In gebruik; Windows-test open | `app/src/library.js`; nog niet op een echte Windows-pc vastgelegd |
| Tabbalk, thema's, desktop pet, Apps Studio | In gebruik | PR #178, #161, #165; `app/src/tabs.js`, `themes.js`, `pet.js`, `apps.js` |
| Synchronisatie tussen apparaten | In gebruik; altijd aan | PR #174; Device Flow + OS-keystore; echte PC↔Android-test open |
| Updates (ondertekend, voortgangsbalkje) | In gebruik | `app/src-tauri/src/updater.rs`, `app/src/updates-ui.js`; PR #175, #179 |
| Volledig automatische updates | In review | PR #180; geen knop of vraag; 3 s na start en elke 6 uur |
| Android-app | Build in CI; echte test open | Android-workflow; Keystore; `update_install` is nog Windows-only |
| Spraak en scherm delen | Deels gebouwd | Code + tests bestaan; WebView2-validatie op Windows ontbreekt |
| Orchestrator (alle AI's samen) | Nog niet gebouwd | Volgende grote productstap |
| Echte computer-acties | Alleen beleid | `app/src/action-policy.js`; uitvoerder niet gebouwd |
| Zelfverbetering (verbeterbord) | Deels gebouwd | `app/src/improvement.js`; geen volledige automatische lus |
| Model-observatorium | Deels gebouwd | Observatorium + vaste aanbevolen lijst; live scores nog niet |
| Scripttests | Groen (op main: 45/45) | `node --test scripts/*.test.mjs`; op de branch van #173: 55 |
| App-tests | Groen in CI | `cd app && node --test tests/*.test.js` (lokaal zonder `node_modules` vallen tests met de Tauri-dialoogimport om) |
| Acceptatietests op echte apparaten | Open | Windows-update, Windows-spraak/scherm, Android-synchronisatie |

## Contributor rules
Read `AGENTS.md`, `AI_CONTEXT_PACK.md` and the owner instructions in `docs/sitrep/data.json`. Use a dedicated branch and PR, add tests, update docs, record exact test evidence and never merge your own PR. Do not expose secrets or private user data.

## Board
Backlog → Ready → In Progress → Review → QA → Needs User Approval → Done.

## Changelog
0.1.0 — initial product requirements, architecture and research.
0.2.0 — fixed geographic 5/5/5/5 composition, candidate observatory, roster governance and all-20 improvement board.
0.3.0 — first Tauri desktop preview source and Windows CI workflow; contributor handoff, user decision log, provider permissions/failover and three visual directions documented.
0.9.0 (2026-12-19) — register bijgewerkt naar de stand van `main`: ondertekende releases v0.2.x, gratis providers, Council-ronde, Bibliotheek, sync altijd aan, automatische updates in review (PR #180), Android-build, sitrep en AI-rapportsysteem v2.
