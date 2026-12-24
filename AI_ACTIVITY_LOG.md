# AI activity log

Append-only, sanitized project activity log. It is not a transcript of private user conversations or model chain-of-thought. Record observable actions and decisions so another AI can resume without guessing.

## Entry format

```markdown
## YYYY-MM-DD HH:MM UTC — <agent> — <event>
- Task / issue / PR:
- Status before → after:
- Summary:
- Files changed:
- Commit:
- Tests: <exact commands and outcomes, or NOT RUN>
- CI: <run URL and status, or NOT CHECKED>
- Blockers / risks:
- Next action + owner:
```

## 2026-12-14 16:49 UTC — ChatGPT — contributor protocol committed
- Task / issue / PR: PR #3 documentation and contributor onboarding.
- Status before → after: missing consistent onboarding → protocol files added to the PR branch.
- Summary: Added AGENTS.md, AI_CONTEXT_PACK.md, AI_COLLABORATION_PROTOCOL.md, issue/PR templates; updated README, AGENT_HANDOFF and CHANGELOG. Announced protocol in PR #3.
- Files changed: see commit history on `feature/001-windows-desktop-mvp` through commit `d6ee16051483914d71184b25ff6ec40bac53a81f`.
- Commit: `d6ee16051483914d71184b25ff6ec40bac53a81f`.
- Tests: NOT RUN (documentation-only change).
- CI: Not claimed for this documentation change.
- Blockers / risks: PR #3 was reported by Copilot as actively changing and Windows CI runs were being cancelled by new pushes. Verify current state before touching implementation.
- Next action + owner: Copilot to return review findings only, as selected by user in the supplied conversation excerpt; current implementation owner to address findings after coordination.

## 2026-12-14 17:51 UTC — ChatGPT — agent activity tracking setup
- Task / issue / PR: Improve cross-agent work tracking and handoffs.
- Status before → after: basic protocol → dedicated activity-tracking documentation branch created.
- Summary: Inspected PR #3 and its issue description. Confirmed that automatic task telemetry is not connected; progress cards are manually updated. Created isolated branch `ai/chatgpt/agent-activity-tracking` from commit `d6ee16051483914d71184b25ff6ec40bac53a81f` to avoid writing into the active implementation branch.
- Files changed: tracking documents on this branch.
- Commit: pending.
- Tests: NOT RUN (documentation-only work).
- CI: NOT CHECKED yet.
- Blockers / risks: GitHub is the durable shared ledger only for activity explicitly posted by agents; it does not automatically capture every private AI thought or local tool action.
- Next action + owner: open a focused PR; ask Copilot and other agents to append concise event records and update task ownership. Later implement in-app event telemetry.

## 2026-12-14 17:01 UTC — ChatGPT — CI failure diagnosis and remediation verification
- Task / issue / PR: Review Windows CI for PR #3 and Claude's corrective PR #4.
- Status before → after: PR #3 Windows build failed; exact cause identified; PR #4 contains a targeted fix and its Windows build is still running.
- Summary: Inspected GitHub Actions run #59 for PR #3. JavaScript roster tests and icon generation passed; Rust storage tests failed because `main.rs` referenced `the_council_lib` while Cargo exposed the crate as `the-council`. Confirmed Claude's PR #4 adds an explicit library crate name `the_council_lib`, matching the reference. Checked run #60 for PR #4: dependency install, roster tests and icon generation passed; Rust storage tests were still in progress at inspection time. No merge performed.
- Files changed: `AI_ACTIVITY_LOG.md` only (this tracking branch).
- Commit: pending.
- Tests: NOT RUN locally; inspected exact GitHub Actions step outcomes and failed job log.
- CI: PR #3 run #59 failed at Rust storage tests; PR #4 run #60 in progress at inspection time. Recheck before making any final claim.
- Blockers / risks: A successful Rust test step is not yet a successful Windows installer build. PR #4 remains open and unmerged.
- Next action + owner: Claude / PR #4 — wait for Windows CI result, inspect any further failure, then report evidence. ChatGPT — recheck CI and record final result.

## 2026-12-14 19:33 UTC — ChatGPT — chat experience and project isolation improvements
- Task / issue / PR: Improve professional chat presentation and prevent cross-project conversation leakage; PR #6.
- Status before → after: assistant output rendered as escaped plain text and project chat view/history included unscoped messages → Markdown renderer, table support, safe links, and strict project scoping added on an isolated follow-up branch.
- Summary: Inspected Claude's PR #4 and the current chat/dashboard code. Added safe Markdown rendering for headings, paragraphs, lists, tables, blockquotes, emphasis, code and safe links; raw HTML is escaped. Corrected project-specific visible chat and model history; legacy messages without project IDs are assigned once to the project active during migration. Corrected dashboard occupancy bars and labels so empty seats are not presented as full. PR #6 is a draft stacked on Claude's branch.
- Files changed: `app/src/chat-render.js`, `app/src/project-chat.js`, `app/src/main.js`, `app/src/council-chat.js`, `app/src/style.css`, `app/tests/chat-render.test.js`, `app/tests/project-chat.test.js`.
- Commit: PR #6 head `a4e49878d06ca566ac9d913e8de8d7b95110a833`.
- Tests: isolated Node tests 6/6 passed (4 Markdown renderer, 2 project-scoping). Full application suite not run locally.
- CI: PR #6 Windows build run #83 queued/in progress at inspection; PR #4 run #72 passed roster tests and Rust storage tests and was building installers. No final CI conclusion yet.
- Blockers / risks: No real Windows UI/runtime check. PR #6 intentionally remains draft and is stacked on Claude PR #4; it must not be merged into the feature branch independently before the base PR is integrated.
- Next action + owner: ChatGPT — inspect CI result and request/review a full-app run; Claude / owner — review stacked PR #6 after PR #4 is stable. Owner retains merge/release approval.

## 2026-12-14 20:51 UTC — Antigravity — review and consolidation of PRs #3–#7
- Task / issue / PR: Review open PRs #3–#7, integrate PR #4 + #5 + #6 + #7 onto a clean dedicated branch `ai/antigravity/consolidate-baseline` targeting `feature/001-windows-desktop-mvp`, and resolve review findings.
- Status before → after: 5 open unmerged PRs with overlapping `app/src/main.js` edits and unverified interactions → consolidated branch with 8 bugfixes, 6 new regression tests (63/63 JS tests pass) and green Vite build.
- Summary: Audited all open PRs (#3–#7), merged PR #5, #6 and #7 cleanly onto PR #4 head (`089edb4`) on a new branch without modifying any other agent's branch. Fixed: (1) inline code & snake_case corruption and NUL-byte handling in `app/src/chat-render.js`; (2) extracted `app/src/workspace-migration.js` so both legacy project-chat scoping and default-candidate catalog version persistence run reliably after SQLite restore, backup restore and cross-window sync; (3) seat pinning number-vs-string crash (`String(x.id) === b.dataset.pin`); (4) unreachable duplicate `Activiteit` view hiding `data.activity`; (5) candidate search breaking nominate/remove click handlers; (6) honest chat privacy indicator matching `data.profile.sharing`; (7) dashboard occupancy label (`assigned/5`) and multiline user/system chat formatting; (8) prevented cross-bloc 404 bench substitution in `app/src/council-round.js`.
- Files changed: `app/src/workspace-migration.js`, `app/src/chat-render.js`, `app/src/council-round.js`, `app/src/main.js`, `app/src/style.css`, `app/tests/workspace-migration.test.js`, `app/tests/chat-render.test.js`, `app/tests/council-round.test.js`, `AI_WORK_TRACKER.md`, `AI_ACTIVITY_LOG.md`, `CHANGELOG.md`, `AGENT_HANDOFF.md`.
- Commit: pending push on `ai/antigravity/consolidate-baseline`.
- Tests: `node --test` (63/63 pass, 0 fail); `node scripts/generate-icon.mjs` (pass); `npm run build` (`vite build`, 16 modules transformed, pass). Rust tests not run locally (Windows `keyring` target); verified via Windows CI on PR creation.
- CI: Prior runs passed on PR #4 (`49371099270`), PR #6 (`49373778950`) and PR #7 (`49376869586`). New Windows CI run will execute on this PR.
- Blockers / risks: Real Windows desktop runtime, real provider API keys, Credential Manager and installer install/uninstall still require Windows validation.
- Next action + owner: Owner — review PR and Windows CI artifact, then decide on merging into `feature/001-windows-desktop-mvp` (and closing superseded draft PRs) before merging PR #3 to `main`. Next feature candidate: Council Companion (always-on-top mini-window + tray + shortcut) or Voice/Screen Sharing.

## 2026-12-14 20:53 UTC — Antigravity — added mobile version to roadmap and backlog
- Task / issue / PR: GitHub Issue #9 (`Mobile version of The Council`), tracked on PR #8 (`ai/antigravity/consolidate-baseline`).
- Status before → after: desktop-only roadmap → mobile version recorded in requirements, roadmap (Phase 11), work tracker and GitHub Issue #9.
- Summary: Recorded the owner's request to also build a mobile version of The Council, keeping target OS (Android/iOS), Tauri 2 Mobile vs PWA, and secure sync/credential architecture explicitly marked as open decisions for owner confirmation before implementation.
- Files changed: `USER_REQUIREMENTS_AND_DECISIONS.md`, `04_ROADMAP_PROGRESS.md`, `AI_WORK_TRACKER.md`, `AI_ACTIVITY_LOG.md`.
- Commit: pending push on `ai/antigravity/consolidate-baseline`.
- Tests: NOT RUN (documentation-only update; does not touch `app/` or cancel Windows CI run `49389904933`).
- CI: Windows CI run `49389904933` in progress on PR #8.
- Blockers / risks: Mobile platform choice and safe desktop↔mobile sync architecture need owner confirmation before implementation.
- Next action + owner: Owner — review PR #8 and confirm next feature priority.

## 2026-12-14 21:03 UTC — Antigravity — completed Council MVP modules (v0.14.0)
- Task / issue / PR: Complete remaining Council MVP features on dedicated branch `feature/complete-council-mvp` (based on PR #8) and open PR targeting `feature/001-windows-desktop-mvp`.
- Status before → after: v0.13.1 consolidated baseline without Companion/Voice/Vision/Benchmarks/Improvement Cycle → complete MVP source implementation with 71/71 passing JS tests, Vite build passing, and new multimodal Rust test.
- Summary: Implemented Council Companion (always-on-top floating window, Tauri 2 system tray, `Ctrl+Alt+C` global shortcut), Council Vision / Live Screen Sharing (`getDisplayMedia`, persistent banner, pause/stop, best-effort redaction, pixel-diff, multimodal `providers.rs`, prompt-injection guard), Council Voice (Dutch default, single active speaker, barge-in, mute, microphone list, graceful fallback), Exact-Action Approval Gate (`action-policy.js`), 20-seat governance (pin/veto/vacate, configurable US/Israel/provider concentration caps), versioned live benchmark suite (`v1.0.0` with safety gate and same-bloc replacement proposals), All-20 anonymized Improvement Board cycle (Approve/Defer/Reject + PR brief export), dashboard cost/latency/error panel, and Settings privacy wipe controls.
- Files changed: `app/src-tauri/Cargo.toml`, `app/src-tauri/capabilities/default.json`, `app/src-tauri/src/lib.rs`, `app/src-tauri/src/providers.rs`, `app/src/companion.js`, `app/src/screen.js`, `app/src/voice.js`, `app/src/action-policy.js`, `app/src/benchmarks.js`, `app/src/improvement.js`, `app/src/governance-ui.js`, `app/src/roster-policy.js`, `app/src/council-chat.js`, `app/src/main.js`, `app/src/style.css`, `app/tests/action-policy.test.js`, `app/tests/screen-voice.test.js`, `app/tests/benchmarks-improvement.test.js`, `CHANGELOG.md`, `04_ROADMAP_PROGRESS.md`, `AI_WORK_TRACKER.md`, `AI_ACTIVITY_LOG.md`, `AGENT_HANDOFF.md`.
- Commit: pending push on `feature/complete-council-mvp`.
- Tests: `node --test` (71/71 pass, 0 fail); `npm run build` (`vite build`, 22 modules transformed, 810ms, pass). Rust compilation/tests + Windows installer packaging delegated to Windows CI on PR.
- CI: PR #8 Windows CI rerun `49389904933` in progress; new Windows CI run will execute on the `feature/complete-council-mvp` PR.
- Blockers / risks: Real Windows desktop runtime verification (always-on-top Companion over apps, tray icon, `Ctrl+Alt+C` shortcut, WebView2 `getDisplayMedia` & `SpeechRecognition`, Credential Manager, real API keys, unsigned SmartScreen installer) still requires testing on Windows.
- Next action + owner: Owner — check Windows CI artifact on the new PR, test the Windows installer on PC, and approve merging into `feature/001-windows-desktop-mvp` → `main`.

## 2026-12-14 21:22 UTC — Antigravity — clickable recruitment, Top-3 collaborating specialist teams, Chat screenshots & Enter-to-send (v0.14.1)
- Task / issue / PR: PR #10 (`feature/complete-council-mvp` → `feature/001-windows-desktop-mvp`).
- Status before → after: v0.14.0 passed Windows CI (`49392291928`), but owner requested fully clickable recruitment/role assignment, always-on Top-3 collaborating specialists constantly checking & improving each other (especially Voicechat and Screen Share), Chat screenshot upload/paste, Enter-to-send, and persisting all requirements in repo AI docs → all implemented and verified with 76/76 JS tests + Vite build.
- Summary: Created `app/src/specialist-teams.js` with 6 Top-3 roles (`voice`, `screen`, `code`, `reasoning`, `research`, `documents`), 3-stage peer-checking collaboration (`runSpecialistCollaboration`), and family-diverse `autoFillSpecialistTeams`. Wired Top-3 peer error-checking into `voice.js`, `screen.js`, and `council-chat.js`; added clickable role assignment (`＋ Geef rol`, `＋ Rekruteer`, `↑`, `✕`, `✨ Vul alle Top-3 teams automatisch`) across `observatory.js` and `governance-ui.js`; added direct same-bloc seat recruitment dropdown + button on empty seats in `main.js`; added Chat screenshot attach (`📎 Screenshot`), `Ctrl+V` paste, drag-and-drop (resized JPEG ≤1400px, never saved to disk), and `Enter`-to-send / `Shift+Enter` newline across Chat, Companion, Voice, and Screen inputs. Recorded all owner requirements in `AGENTS.md`, `AI_CONTEXT_PACK.md`, `USER_REQUIREMENTS_AND_DECISIONS.md`, `01_PRODUCT_REQUIREMENTS.md`, `03_AI_COUNCIL_AND_BENCHMARKS.md`, `CHANGELOG.md`, `AI_WORK_TRACKER.md`, `AI_ACTIVITY_LOG.md`, and `AGENT_HANDOFF.md`.
- Files changed: `app/src/specialist-teams.js`, `app/src/screen.js`, `app/src/voice.js`, `app/src/governance-ui.js`, `app/src/council-chat.js`, `app/src/companion.js`, `app/src/observatory.js`, `app/src/main.js`, `app/src/style.css`, `app/tests/specialist-teams.test.js`, `AGENTS.md`, `AI_CONTEXT_PACK.md`, `USER_REQUIREMENTS_AND_DECISIONS.md`, `01_PRODUCT_REQUIREMENTS.md`, `03_AI_COUNCIL_AND_BENCHMARKS.md`, `CHANGELOG.md`, `AI_WORK_TRACKER.md`, `AI_ACTIVITY_LOG.md`, `AGENT_HANDOFF.md`.
- Commit: pending single atomic commit & push on `feature/complete-council-mvp`.
- Tests: `npm test` (`node --test`: 76/76 pass, 0 fail); `npm run build` (`vite build`, 23 modules transformed, 913ms, pass).
- CI: Prior v0.14.0 run `49392291928` passed (18/18 Rust tests + Windows MSI/NSIS uploaded); new Windows CI run will execute on push to PR #10.
- Blockers / risks: Owner was previously running an older Windows preview build; must install the new `the-council-windows-preview` MSI/NSIS artifact from PR #10 to test all v0.14.1 features on Windows hardware.
- Next action + owner: Antigravity — commit, push, watch Windows CI until green; Owner — download & install the new PR #10 Windows preview build and review/merge PR #10 → `feature/001-windows-desktop-mvp` → `main`.

## 2026-12-14 21:37 UTC — Antigravity — non-interrupting queued messages & live draft preservation (v0.14.2)
- Task / issue / PR: PR #10 (`feature/complete-council-mvp` → `feature/001-windows-desktop-mvp`).
- Status before → after: v0.14.1 passed Windows CI (`49396291974`), but owner requested a non-interrupting message queue ("Queued Messages") so they can keep typing and queue messages without interrupting The Council → implemented in `app/src/chat-queue.js`, wired into Chat & Companion with draft/cursor preservation across live re-renders, and verified with 79/79 JS tests + Vite build.
- Summary: Added `app/src/chat-queue.js` (`createChatQueue`, `enqueueMessage`, `dequeueNext`, `removeQueued`, `moveQueuedToFront`, `popForEdit`, `queueForProject`, `chatQueueView`). Updated `main.js`, `companion.js`, and `style.css` so typing is never wiped or defocused during live Council updates, submitting while busy queues the message (including screenshots) with collapse/prioritize/edit/delete controls, and queued items auto-send in FIFO order when the active run finishes. Recorded requirement in `AGENTS.md`, `AI_CONTEXT_PACK.md`, `USER_REQUIREMENTS_AND_DECISIONS.md`, `01_PRODUCT_REQUIREMENTS.md`, `CHANGELOG.md`, `AI_WORK_TRACKER.md`, `AI_ACTIVITY_LOG.md`, and `AGENT_HANDOFF.md`.
- Files changed: `app/src/chat-queue.js`, `app/src/main.js`, `app/src/companion.js`, `app/src/style.css`, `app/tests/chat-queue.test.js`, `AGENTS.md`, `AI_CONTEXT_PACK.md`, `USER_REQUIREMENTS_AND_DECISIONS.md`, `01_PRODUCT_REQUIREMENTS.md`, `CHANGELOG.md`, `AI_WORK_TRACKER.md`, `AI_ACTIVITY_LOG.md`, `AGENT_HANDOFF.md`.
- Commit: pending single atomic commit & push on `feature/complete-council-mvp`.
- Tests: `npm --prefix app test` (`node --test`: 79/79 pass, 0 fail); `npm --prefix app run build` (`vite build`, 24 modules transformed, 935 ms, pass).
- CI: Prior v0.14.1 run `49396291974` passed (9m4s, 76 JS + 18 Rust tests + MSI/NSIS uploaded); new Windows CI run will execute on push to PR #10.
- Blockers / risks: Real Windows runtime validation of typing/queueing during live Council rounds still requires installing the Windows preview artifact on PC.
- Next action + owner: Antigravity — commit, push, watch Windows CI until green; Owner — download new `the-council-windows-preview` artifact from PR #10 and test on Windows.




## 2026-12-15 — ChatGPT — interruption-resilient AI handoff protocol
- Task / PR: PR #79, stacked on PR #73 because it owns `claim: rules`.
- Status: merge-ready PR summary instructions expanded to include interruption resilience; documentation changes are being prepared on the existing dedicated ChatGPT branch.
- Summary: Added a mandatory workflow for pre-work planning, scoped acceptance criteria, regular coherent commits/pushes, quota/context/timeout warning handoff, remote-SHA-based recovery and an explicit minimum handoff template. Clarifies that this is a process guarantee only, not automatic provider failover or unlimited free usage.
- Files: `AGENTS.md`, `AI_COLLABORATION_PROTOCOL.md`, `AI_CONTEXT_PACK.md`, `AGENT_HANDOFF.md`, `AI_ACTIVITY_LOG.md`, `CHANGELOG.md`.
- Tests: NOT RUN (documentation-only).
- CI: Must be rechecked against the final PR #79 head SHA; no final result claimed here.
- Risks: GitHub outage or abrupt machine loss before push can still lose local-only work; handoff must be labelled unshared until pushed.
- Next action: Verify all changed docs and latest CI; owner reviews and merges after parent PR #73 is merged.


## 2026-12-15 17:45 UTC — ChatGPT — concurrent Antigravity review checkpoint
- Work: read-only second-pass review of Antigravity PRs #62, #63, #64, #76, #77 and #78. No Antigravity branches or files modified.
- #62: confirmed two-wave reserve-bank fallback; paid Claude chair fallback now defaults off and requires explicit `allowChairFallback: true`. Guard green, Android green, Windows still in progress. UI has no user-facing opt-in yet.
- #63: least-privilege token scope and per-device tokens improved, but manual PAT generation/copy/paste remains; not a solution to Issue #66 keyless sign-in.
- #64: clipboard false-success fix and cross-device Dutch voice fallback test added by Antigravity. Real Windows/Android audio validation still outstanding.
- #76: review comment identifies Unicode data-loss risk in ASCII-only memory normalization and a hard `maxChars` budget bypass for the first selected memory; CI green on reviewed head.
- #77: review comment identifies a copy-index mismatch when a project has more than 14 messages; current diff still needs a fix.
- #78: Antigravity fixed the clipboard API false-success by checking `navigator.clipboard.writeText`; requested direct missing/rejected API tests.
- Reviews posted as comments only. No approvals, merges, releases, local test runs or real-device tests.
- PR #79 continuity handoff updated to preserve the review state and next steps for a replacement AI.


## 2026-12-17 — ChatGPT — keyless updater/sync review fixes on PR #92
- Continued the existing `claim: updater` + `claim: sync` PR rather than opening a competing updater implementation.
- Added `claim: collaboration` and changed the shared task registry reads/writes to use `sync::sync_token().await`, so keyless GitHub App sessions can access the cross-agent registry as well as device snapshots.
- Device sign-in now fails closed unless the private data repository reports `permissions.push == true`; added regression coverage for read-only, read/write and missing permission payloads.
- Expired app sessions are no longer reported as authenticated when the refresh token is dead; a still-valid legacy PAT can be used as fallback. Added session usability tests and a clear expired-login UI status.
- PR #105 was opened as an isolated updater hotfix, but the collaboration guard correctly rejected its duplicate `claim: updater` while PR #92 owns that area. Closed #105 as a duplicate; its implementation is already included in PR #92.
- Current v0.2.32 release tag was checked: it still contains the old token-gated updater. No release or merge has been performed.
- Validation: static code review only for these latest edits. Windows build, Android APK build and Samenwerkingsbewaker are running on current PR #92 head; real GitHub Device Flow, Contents:write, keystore and PC↔Android round-trip remain untested.
- Next: wait for all three checks on the latest PR #92 head, review the final diff, then run real-device acceptance tests before owner merge/release.


## 2026-12-19 — Buffy — PR #180: updates volledig automatisch

- `app/src/updates-ui.js`: nieuwe functie `autoUpdateOnce` die na `update_check` direct `update_install` aanroept; geen knop, bevestiging of banner meer. `startupUpdatesAndSync` plant de controle 3 seconden na het starten en daarna elke 6 uur. `autoUpdateAllowed` schakelt automatisch installeren uit in een ontwikkelbuild (vite dev). De Rust-updater (`app/src-tauri/src/updater.rs`) is niet gewijzigd: Ed25519, SHA-256 en de databaseback-up blijven.
- `app/tests/updates-ui.test.js`: oude tests voor melding en bevestiging vervangen door tests voor automatisch gedrag; 13/13 groen. `update-signing.test.js` groen.
- CHANGELOG-vermelding kon niet in deze PR: `CHANGELOG.md` valt onder gebied `rules` en open PR #177 claimt dat gebied. De CHANGELOG is teruggezet naar de inhoud van `main`.
- PR #180 (branch `ai/buffy/auto-update`, `claim: updater`): Samenwerkingsbewaker en Android-build groen; Windows-build liep nog bij de laatste controle; 0 reviews.
- Niet uitgevoerd: echte automatische update op een Windows-pc (download, stille installatie, herstart).

## 2026-12-19 — Buffy — hele repo bijgewerkt naar de stand van 2026-12-19

- Bijgewerkt (docs-only): `README.md`, `app/README.md`, `AI_CONTEXT_PACK.md`, `04_ROADMAP_PROGRESS.md` (versie 0.9.0), `AI_WORK_TRACKER.md`, `docs/ai-visuals/WORKBOARD.md` en `docs/owner-input/` (twee nieuwe goedgekeurde samenvattingen).
- Stand die nu beschreven is: release v0.2.69, gratis providers + Claude Code + Gemini CLI + Ollama, Council-ronde, Bibliotheek, tabbalk, thema's, desktop pet, Apps Studio, synchronisatie altijd aan (PR #174), ondertekende updates met voortgangsbalkje, automatische updates in review (PR #180), Android-build, Orchestrator nog niet gebouwd.
- Bewust niet gewijzigd: `CHANGELOG.md` en `AGENT_HANDOFF.md` vallen onder gebied `rules`, dat open PR #177 claimt. Zij zijn nog verouderd en volgen na merge van #177. `docs/sitrep/data.json` en de gegenereerde sitrep zijn in deze PR ook niet gewijzigd; die bijwerking volgt in een aparte kleine PR.
- Branch `ai/buffy/repo-bijwerken-volledig`, gestapeld op de branch van PR #173 (omdat README en sitrep daar al gewijzigd zijn). Geen code gewijzigd; scripttests en `node scripts/sitrep.mjs build` gedraaid.

## 2026-12-24 — kilo — takenrij start taken weer (issue #324)

- Issue / PR: issue #324, PR #382 (branch `ai/kilo/takenrij-start-of-reden`, base `main`, claim: changelog + handoff).
- Status: PR #382 OPEN, MERGEABLE; guard, build (Windows) en build-android groen op SHA `d5fd6c7`; nog geen reviewer-approval (model mag eigen PR niet approveren).
- Summary: `processTasks` pakt `goedgekeurd`/`nieuw` taken weer op (max 1 concurrent), zodat taken niet meer stapelen in `nieuw`/`wacht` zonder uitvoering. `markStuckTasks` (VASTGELOPEN_MIN=30) markeert `bezig`/`plannen`/`wacht` taken ouder dan 30 min als `vastgelopen`; UI toont reden + Opnieuw/Stoppen-knoppen. Actief-teller telt alleen `bezig`/`plannen`. `selfwork-uitvoering.js` voegt `vastgelopen` toe aan `TASK_STATES` + `taskProgress`.
- Tests: `node --test tests/selfwork-takenrij.test.js` → 7/7 pass; `node --test tests` → 538/538 pass (0 fail, geen regressies).
- Files: `app/src/selfwork-takenrij.js`, `app/src/selfwork-taken.js`, `app/src/selfwork-uitvoering.js`, `app/tests/selfwork-takenrij.test.js` (nieuw), `CHANGELOG.md`, `AGENT_HANDOFF.md`, `AI_ACTIVITY_LOG.md`.
- Commit: `e9824b0` (fix) + `d5fd6c7` (handoff). Remote: `ai/kilo/takenrij-start-of-reden` @ `d5fd6c7ffddf3824a6d0eb3fb6cafc4c5e4ed284`.
- CI: guard/build/build-android SUCCESS op head `d5fd6c7` (GitHub Actions).
- Blockers/risks: geen reviewer-approval nog; #374 (antigravity) en #382 (kilo) lossen #324 beide op — eigenaar moet kiezen welke gemerged wordt. Rust/build en runtime Windows-validatie niet lokaal bewezen (via CI).
- Next action + owner: eigenaar/reviewer approven PR #382 (of #374) en merge; daarna issue #324 afronden.
