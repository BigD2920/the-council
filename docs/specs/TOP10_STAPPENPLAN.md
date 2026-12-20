# Top 10 stappenplan — wat er nog bij The Council moet gebeuren

Stand: 20-12-2026. Bron: `files/council-rapport.md` (vergelijking met werkende systemen) en `docs/specs/PRO_ROADMAP.md`.

Doel: andere AI's kunnen hier rechtstreeks uit werken. De eigenaar hoeft niets te herhalen. Elke stap is een kleine PR met `claim:` volgens `AGENTS.md`, tests, en een acceptatiecriterium. Geen versienummers wijzigen. Geen persoonsgegevens. Alleen de eigenaar merget.

## Hoe een AI dit document gebruikt

1. Lees dit document volledig.
2. Kies de eerste stap met status "open" die niemand anders claimt (check open PR's en claims).
3. Maak een eigen branch `ai/<naam>/<taak>`.
4. Doe alleen wat in die stap staat. Niet meer.
5. Schrijf tests. Draai `cd app && node --test` (en `node --test scripts/*.test.mjs` indien van toepassing).
6. Open een PR naar `ai/buffy/tijdlijn` (base) of `main` volgens repo-regels. Zet `claim: <gebied>` in de PR.
7. Zet de status van de stap in dit document op "in review" en commit.
8. Na merge door de eigenaar: zet status op "klaar" + datum.

## Regels voor alle stappen

- Alles gratis (€0). Geen nieuwe sleutels. Geen betaalde diensten.
- Grote bestanden (`app/src/main.js` 77 KB, `app/src/style.css` 70 KB, `app/src-tauri/src/lib.rs`, `selfwork.rs`, `CHANGELOG.md` 54 KB) kunnen niet in de upload. Maak nieuwe kleine modules in `app/src/` plus tests, en koppel via `selfwork-takenrij.js` (15 KB) waar mogelijk. Koppeling aan grote bestanden = eigenaar / andere AI met bestandstoegang.
- Geen AI-rapportlink meer (`docs/ai-report/REPORT.md` bestaat niet meer; rapport zit in de Sitrep-tab, PR #230).
- Een groene check bewijst niet dat de app op Windows werkt. Elke stap eindigt met een korte controle op een echte pc (of een duidelijke "niet getest"-notitie).
- Skill = hoe. Capability = mag. Houd ze gescheiden (CrewAI/OpenHands/LangGraph best practice).

## Volgorde (overzicht)

| # | Stap | Claim | Afhankelijk van | Status |
|---|---|---|---|---|
| 1 | Orchestrator / durable multi-agent orkestratie | `council` + `selfwork` | — | in review (PR #269) |
| 2 | Human-in-the-loop als first-class transition | `selfwork` | 1 (deels) | in review (PR #271) |
| 3 | Echte computer-acties (executor + verificatie) | `selfwork` | 2 | in review (PR #274) |
| 4 | Realtime spraak (LiveKit/Pipecat-spike + implementatie) | `voice` | — | in review (PR #276) |
| 5 | Scherm delen echt op Windows | `screen` | — | in review (PR #278) |
| 6 | Specialist-teams koppelen + vaste meetlat | `council` | 2 | in review (PR #279) |
| 7 | Event-driven activity en eerlijke status | `selfwork` + `council` | 1 | in review (PR #272) |
| 8 | Fleet board UI | `main.js`/`style.css` (eigenaar) | 7 | in review (PR #281) |
| 9 | Sandbox-isolatie per taak | `selfwork` | 1 | in review (PR #280) |
| 10 | Skills/capabilities integreren (PR #257 afronden) | `council` | — | in review (PR #257, #270) |

Parallel mogelijk: 1, 4, 5, 10. Daarna: 2, 7, 9. Daarna: 3, 6, 8.

---

## Stap 1 — Orchestrator / durable multi-agent orkestratie

**Claim:** `council` + `selfwork`

**Wat nu is:** `app/src/council-round.js` doet parallelle antwoorden + één criticus + voorzitter. Geen state machine, geen checkpoints, geen resume.

**Wat ontbreekt:** typed state machine `queued → preflight → ready → claimed → planning → implementatie → tests → review → goedkeuring → merged → verificatie → klaar` met zijstaten `waiting_capacity`, `blocked_dependency`, `blocked_owner`, `retry_wait`, `cancelled`, `failed`. Persist voor/na side effects. Idempotency-keys. Bounded retries. Cancellation. Safe shutdown. Checkpoint/handoff bij kwotaverlies. Restart-recovery. Offline event-buffer. Eén active writer per claimpad.

**Te doen:**
- Maak `app/src/orchestrator-state.js`: pure functies voor state-transities, validatie van toegestane overgangen, idempotency-key generatie. Tests in `app/tests/orchestrator-state.test.js`.
- Maak `app/src/orchestrator-checkpoint.js`: serialize/deserialize checkpoint, restore (voltooide stappen overslaan), fork naar aparte lineage. Tests.
- Maak `app/src/orchestrator-events.js`: event-schema (task_created, task_claimed, agent_started, phase_changed, heartbeat, checkpoint_saved, file_claimed, file_released, tool_started, tool_finished, test_started, test_finished, blocker_added, owner_input_requested, handoff_created, commit_pushed, pull_request_opened, review_submitted, task_completed, task_failed, task_cancelled). Elk event: event_id, task_id, agent_id, provider_id, timestamp, sequence, session_id, branch, optional commit SHA, safe summary, evidence links. Nooit chain-of-thought, secrets, volledige private chats of credentials. Tests.
- Koppeling aan `main.js`/`selfwork.rs` = eigenaar (grote bestanden).

**Acceptatie:** state-transities getest; checkpoint restore getest; event-schema gedocumenteerd; geen secrets in events. Groene tests.

**Niet doen:** geen LangGraph/OpenHands dependency zonder time-boxed spike (zie SELF_DEVELOPMENT_BLUEPRINT §2).

---

## Stap 2 — Human-in-the-loop als first-class transition

**Claim:** `selfwork`

**Wat nu is:** `app/src/action-policy.js` heeft de approval-gate, maar geen pauze/hervat-machine.

**Wat ontbreekt:** `interrupt()`/`Command`-patroon. Status `WAITING_FOR_CONFIRMATION`. Resume met gebruikersbeslissing. Idempotente heruitvoering. Pauze/hervat in de UI.

**Te doen:**
- Maak `app/src/human-gate.js`: pure functies voor gate-states (pending, approved, rejected, expired), token-binding aan exacte actie, expiry, resume-payload. Tests.
- Maak `app/src/input-card.js` (zie ook ui-verbeterplan voorstel 4): kaart met vraag in één zin, max 3 knoppen, "Zo is het goed", preview van actie. Zonder antwoord gebeurt er niets. Tests.
- Koppeling aan `selfwork.rs` (echte pauze) = eigenaar.

**Acceptatie:** gate getest (token-binding, expiry, resume); input-card getest (0–3 knoppen, veilige fallback); geen actie zonder "Ja".

---

## Stap 3 — Echte computer-acties (executor + verificatie)

**Claim:** `selfwork`

**Wat nu is:** Alleen beleid (`action-policy.js`). Uitvoerder niet gebouwd.

**Wat ontbreekt:** uitvoerder voor één exacte, short-lived, approved atomic action. Resultaatverificatie. Logging. Rollback. Gevaarlijke acties (buiten zelfwerk-map, versturen buiten GitHub, betalen) altijd geweigerd, ook na "Ja".

**Te doen:**
- Maak `app/src/action-executor.js`: pure planning/validatie van atomic actions (target, params, risk, approval-token check). Geen echte OS-acties in JS; de Rust-uitvoerder blijft eigenaar-werk. Tests.
- Maak `app/src/action-log.js`: logboek per actie (actie, token, resultaat, tijd) met SHA-256-keten (zoals `docs/ai-report/ledger.json`). Tests.
- Rust-kant (`executor.rs`) = eigenaar.

**Acceptatie:** planning/validatie getest; token-binding getest; verboden acties getest (altijd geweigerd); logboek-formaat gedocumenteerd.

---

## Stap 4 — Realtime spraak (LiveKit/Pipecat-spike + implementatie)

**Claim:** `voice`

**Wat nu is:** Nederlandse Web Speech (deels, niet op echte Windows getest). UI en code bestaan (`app/src/voice.js`).

**Wat ontbreekt:** eerst een time-boxed spike (LiveKit vs Pipecat vs huidige stack) op: self-hosted €0, Windows/Android/Tauri-integratie, WebRTC-reconnect, Nederlandse kwaliteit, turn detection, interruption, latency, licentie, privacy, maintenance. Daarna: WebRTC-transport, turn detection (VAD + smart turn), barge-in met cancellation van in-flight LLM/TTS, provider-swappable pipelines (STT/LLM/TTS apart), runtime switching, latency-metrics (TTFB, time-to-first-audio), Windows/Android-tests.

**Te doen:**
- Schrijf `docs/VOICE_ARCHITECTURE_DECISION.md`: vergelijking LiveKit vs Pipecat vs huidige stack, met bronnen en aanbeveling. (Eigenaar reviewt.)
- Maak `app/src/voice-state.js`: pure state machine (idle, requesting_permission, connecting, listening, thinking, speaking, interrupted, reconnecting, failed). Tests.
- Maak `app/src/voice-metrics.js`: latency-metingen (TTFB, time-to-first-audio, interruption-latency). Tests.
- LiveKit/Pipecat-integratie (Rust/Tauri) = eigenaar na spike.

**Acceptatie:** decision record geschreven; state machine getest; metrics getest; spike-resultaat gedocumenteerd. Geen betaalde dienst.

---

## Stap 5 — Scherm delen echt op Windows

**Claim:** `screen`

**Wat nu is:** Schermkeuze van het OS, indicator, pauzeren/stoppen, rode vlekken verbergen, multimodale aanroep bestaan (`app/src/screen.js`). Niet op echte Windows getest.

**Wat ontbreekt:** OS-capture-picker echt, OCR/UIA, redactie, frame-transport met reconnect, change-detection, multimodale aanroep met Top-3 vision-team, permission denial/app switching/multiple displays/rotation/lock screen/backgrounding tests.

**Te doen:**
- Maak `app/src/screen-state.js`: pure state machine (idle, choosing, capturing, paused, stopped, error). Tests.
- Maak `app/src/frame-change.js`: pure change-detection (welke frames/crops sturen). Tests.
- Maak `app/src/screen-redact.js`: pure redactie-regels (welke regio's maskeren). Tests.
- Rust-kant (Windows.Graphics.Capture, UIA, OCR) = eigenaar.

**Acceptatie:** state machine getest; change-detection getest; redactie-regels getest; echte Windows-test genoteerd (of "niet getest" met reden).

---

## Stap 6 — Specialist-teams koppelen + vaste meetlat

**Claim:** `council`

**Wat nu is:** Top-3 teams per rol bestaan (`app/src/specialist-teams.js`). Echte koppeling aan providers en vaste meetlat ontbreken.

**Wat ontbreekt:** benchmark-baseline (single-agent vs multi-agent), provider-keuze per rol (goedkoop voor verkenner/tester, sterk voor commandant/criticus), meetlat in `bench/` (stap 2 van PRO_ROADMAP).

**Te doen:**
- Maak `app/src/specialist-routing.js`: pure functie die per rol een Top-3 kiest uit beschikbare providers, met kosten/latency-gewichten. Tests.
- Maak `app/src/specialist-benchmark.js`: pure vergelijking multi-agent vs single-agent (score-delta). Tests.
- Koppeling aan providers = eigenaar (grote bestanden).

**Acceptatie:** routing getest; benchmark-vergelijking getest; geen betaalde provider zonder goedkeuring.

---

## Stap 7 — Event-driven activity en eerlijke status

**Claim:** `selfwork` + `council`

**Wat nu is:** Takenlijst. Geen event-schema, geen heartbeat, geen live/idle/stale/blocked-onderscheid.

**Wat ontbreekt:** event-schema (zie stap 1), heartbeat/checkpoint/restart-recovery, UI-onderscheid live/idle/stale/blocked/awaiting owner/finished, "unknown" voor externe AI's die geen events sturen, één writer per claimpad.

**Te doen:**
- Gebruik `app/src/orchestrator-events.js` uit stap 1.
- Maak `app/src/activity-status.js`: pure functie die uit events + heartbeat een status bepaalt (live/idle/stale/blocked/awaiting_owner/finished/unknown). Tests.
- Maak `app/src/activity-timeline.js`: pure functie die events omzet naar een nette tijdlijn (stap, wie, tijd, resultaat). Tests.
- UI-koppeling = eigenaar.

**Acceptatie:** status-bepaling getest; tijdlijn getest; "unknown" bij ontbrekende events getest.

---

## Stap 8 — Fleet board UI

**Claim:** eigenaar (raakt `main.js` 77 KB en `style.css` 70 KB)

**Wat nu is:** Lange takenlijst. Modules in voorbereiding: `task-board.js`, `input-card.js`, `task-timeline.js`, `attention-notify.js`, `task-attention.js`, `home-summary.js`, `team-view.js`, `error-card.js`.

**Wat ontbreekt:** kolommen Wachtrij/Bezig/Wacht op jou/Review/Klaar, "needs input" first-class, planblokken met gates, artefactenpaneel (plan, diff, testuitslag, PR-link), notificaties naar het blokkende besluit, startscherm met kernkaarten, vormgevingssysteem (8/16/24 spacing, één lettertype, zachte randen, één accentkleur).

**Te doen (Buffy-deel, kleine modules):**
- `app/src/task-board.js`: `boardColumn(taak)` → kolommen, tellers per kolom. Tests.
- `app/src/team-view.js`: per lopende taak het team (Voorzitter, Criticus, Verkenner, Bouwer, Tester) met icoon, status in gewone woorden, laatste stap. Tests.
- `app/src/home-summary.js`: samenvatting startscherm (bezig, wacht op jou, vandaag klaar, teamscore) + lege staten. Tests.
- `app/src/attention-notify.js`: aantal taken dat op jou wacht, titel/tekst melding, instelling aan/uit + geluid aan/uit (geluid standaard uit). Tests.
- `docs/UI_STIJLGIDS.md`: afspraken (spacing, lettertype, randen, accentkleur, knoppen-rangorde, beweging, thema's).

**Eigenaar-deel (grote bestanden):** kolommen in `main.js`/`style.css`, artefactenpaneel rechts, Windows-melding (`notify.rs`, `lib.rs`), vormgeving doorvoeren.

**Acceptatie:** modules getest; geen leeg vlak zonder uitleg; getallen alleen uit echte taakgegevens.

---

## Stap 9 — Sandbox-isolatie per taak

**Claim:** `selfwork`

**Wat nu is:** AI's werken op dezelfde repo/branch met claims als coördinatie. Geen echte worktree-isolatie.

**Wat ontbreekt:** `git worktree` per taak in appdata, diff-scherm per agent, aparte credentials per sandbox, waarschuwing dat gedeelde sandbox niet geïsoleerd is (OpenHands-les).

**Te doen:**
- Maak `app/src/worktree-plan.js`: pure planning van worktree per taak (pad, branch, cleanup). Tests.
- Maak `app/src/sandbox-boundary.js`: pure checks (gedeelde sandbox → waarschuwing; credentials niet delen). Tests.
- Rust/Git-kant (echte worktree aanmaken) = eigenaar.

**Acceptatie:** planning getest; boundary-checks getest; waarschuwing gedocumenteerd.

---

## Stap 10 — Skills/capabilities integreren (PR #257 afronden)

**Claim:** `council`

**Wat nu is:** Pure modules `skill-loader.js` (12 tests) en `capabilities.js` (10 tests) bestaan. PR #257 open (base `ai/buffy/tijdlijn`, SHA b27f908). Koppeling ontbreekt.

**Wat ontbreekt:** koppeling aan `main.js` (tab Skills, capability-overzicht), Rust-kant (skills lezen uit `skills/` en `the-council-data/skills/`), progressieve disclosure in de app, capability-check bij uitvoering, audit-log integratie.

**Te doen:**
- Merge PR #257 (eigenaar).
- Maak `app/src/skills-tab.js`: pure rendering-data voor tab Skills (lijst, filter op description-match, progressieve disclosure). Tests.
- Maak `app/src/capability-check.js`: pure check of een agent een capability mag gebruiken bij uitvoering (rol → bevoegdheden, grant/revoke, audit-log). Tests.
- Rust-kant (skills lezen uit mappen) = eigenaar.
- Tab in `main.js` = eigenaar.

**Acceptatie:** PR #257 gemerged; modules getest; capability-check getest; audit-log-formaat gedocumenteerd.

---

## Instructies voor AI's (samenvatting)

- Lees `AGENTS.md`, `AI_CONTEXT_PACK.md`, `AI_COLLABORATION_PROTOCOL.md` eerst.
- Werk op eigen branch `ai/<naam>/<taak>`. Nooit op andermans branch committen.
- Zet `claim: <gebied>` in je PR.
- Kleine PR's, één stap per PR. Tests verplicht. Geen versienummers wijzigen. Geen persoonsgegevens.
- Nooit je eigen PR mergen.
- Na werk: update de status van de stap in dit document (open → in review → klaar + datum) en commit.
- Antwoord aan de eigenaar met `ACTIE VOOR JOU:` + merge-klare PR-tabel + sitrep-link.
- Sitrep bijwerken: `node scripts/sitrep.mjs build` na wijziging van `docs/sitrep/data.json`.

## Verwijzingen

- `files/council-rapport.md` — grondig rapport en top 10.
- `docs/specs/PRO_ROADMAP.md` — werkvolgorde en prioriteiten A.
- `SELF_DEVELOPMENT_BLUEPRINT.md` — bestaande systemen en milesones.
- `files/tien-verbeteringen.md` en `files/ui-verbeterplan.md` — UI-verbeteringen 1–10.
- `docs/sitrep/index.html` — sitrep-pagina.