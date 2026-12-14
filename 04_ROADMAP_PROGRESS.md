# Roadmap and progress register
Version 0.8.0 | Updated 2026-12-14

## Phase 0 — Foundation
Private repository and project documentation are in place. A contributor handoff, user requirements/decision log, provider permission/failover policy and visual design directions have been added. CI workflow exists; Windows build is currently being checked; latest local AI Rust integration is in CI.
Exit: another AI can understand the project, claim a task and contribute safely; CI passes.

## Phase 1 — Desktop and Companion
**In progress.** Tauri 2 shell, dashboard, roster/candidate/approval preview and local JSON backup are committed on `feature/001-windows-desktop-mvp`; draft PR #3 is open. Need verify actual Windows build, fix issues, test desktop window, add separate always-on-top companion, tray and shortcut.
Exit: installable Windows app; companion works above ordinary windows, does not steal focus while idle and restores reliably.

## Phase 2 — Workspace shell, chat and learning
**Shared workspace and SQLite persistence implemented in source.** Projects, one central personal profile, project-scoped chat context, conversation logs, searchable log export, editable project instructions, progress cards and native separate project windows are implemented. Rust now persists a JSON workspace snapshot in SQLite under the user's app-data directory, with WAL, immediate transactions, revision checks and stale-write rejection. localStorage is only a best-effort change signal/migration fallback. A 100 MB save guard applies. This is not yet a normalized message database and does not provide full-text search, field-level merge or cloud sync. Local Ollama chat remains optional and requires a separately installed local model. Memory remains manual/local; voice/screen pages remain disconnected. Windows CI and runtime validation are pending.
Exit: verified local Ollama chat with streaming, cancellation, model health, context controls and robust persistence; then add optional provider adapters behind explicit permissions.

## Phase 3 — Provider foundation and live chat
Not started. Provider-neutral contracts, local-first runtime, secrets, one primary model, task fallback, usage/cost and history.
Exit: provider replaceable without UI rewrite; no secrets in client/logs; paid spend defaults to €0.

## Phase 4 — Voice
Not started. One realtime speaker, Dutch, interruption, mute, device selection and reconnect.
## Phase 5 — Live screen sharing
Not started. Windows capture picker, clear indicator, pause/stop, UIA/OCR, vision adapter and redaction.
## Phase 6 — Specialist panels
Not started. Vision, coding, research, document and verifier adapters; benchmark harness and routing.
## Phase 7 — 20-seat Council and roster governance
Policy and prototype placeholders exist. Need verified model metadata, legal/privacy gates, same-bloc candidate replacement, pin/veto and benchmarks. Exactly 5/5/5/5 is a hard invariant.
## Phase 8 — Council-wide continuous improvement
Architecture specified; runtime not started. All twenty may propose, critique and sandbox-test; user approval remains mandatory.
## Phase 9 — Optimizer and model observatory
Architecture specified; discovery and benchmark automation not started.
## Phase 10 — Hardening and release
Not started. Installer verification, signing, background updater, backup/recovery, privacy export/delete, performance and three QA cycles.

## Phase 11 — Mobile version (Issue #9)
Not started (added to backlog 2026-12-14). Mobile access to The Council (chat, Council rounds, Dutch voice, projects, library and proposal approvals) alongside the Windows desktop app. Target platform (Android/iOS via Tauri 2 Mobile or PWA) and secure sync/credential architecture require owner confirmation before implementation.
Exit: verified mobile client with safe sync, no exposed secrets, Dutch default UI, €0 default spend and preserved 5/5/5/5 governance.

## Progress snapshot
| Item | Status | Evidence / next step |
|---|---|---|
| MASTER_PROMPT review | Done | Requirements aligned |
| Product/architecture | Drafted | See numbered design docs |
| User decisions and conversation log | Done (curated, Council-specific) | `USER_REQUIREMENTS_AND_DECISIONS.md` |
| AI handoff | Done | `AGENT_HANDOFF.md` |
| Provider permissions and failover | Designed | `PROVIDER_PERMISSIONS_AND_FAILOVER.md` |
| Visual directions | Designed | `DESIGN_DIRECTIONS.md` |
| Private GitHub repo | Verified | Canonical URL in README |
| Desktop shell source | Committed | PR #3, feature branch |
| Roster policy tests | Earlier suite passed; expanded suite added | Latest expanded suite awaits CI result |
| Chat workspace UI | Committed; local Ollama adapter added | Latest Rust/Vite/Windows CI pending |
| Local memory UI | Committed; user-managed CRUD | Passed to selected local model as bounded context when chatting |
| Voice/screen UI | Status views committed; controls disabled | Native capture/audio not implemented |
| Learning center | Committed | Introductory workflow guides |
| Backup restore | Committed; schema-checked JSON import | Manual import/export; latest changes await CI |
| Projects workspace | Committed | Create projects, project-scoped chat, native separate windows; test pending |
| Central personal profile | Committed | Single local profile; consent prompt before sending context to local model |
| Conversation log | Committed; SQLite snapshot | Project-tagged messages persist locally; search and JSON export added; retention UI not built |
| Project progress tracker | Committed | Manual percentage and phase tracking; automatic agent task telemetry not yet connected |
| Windows app icon | Generated by CI script | ICO generation is dependency-free; packaging verification pending |
| Local Ollama adapter | Committed, experimental | Fixed loopback endpoint; CI and runtime validation pending |
| SQLite workspace persistence | Implemented in source | WAL, immediate transactions, revision conflict checks and in-memory Rust tests; CI and Windows runtime validation pending |
| Windows build + installer | CI green (Claude PR #4) | Rust 17/17 + JS tests; MSI/NSIS artifact; first install on owner PC 2026-12-14 |
| Free cloud AI connections | Implemented (PR #4) | Groq, Gemini (AI Studio), OpenRouter `:free`; keys in Windows Credential Manager; owner's Gemini key works |
| Claude Code / Gemini CLI connection | Implemented (PR #4) | Claude Code found on owner PC; Gemini CLI only testable, not yet a round member |
| Council round in Chat | Implemented (PR #4) | Answers → critique → chair (Claude by default); live activity panel; real multi-provider run on owner PC pending |
| Recommended models per task | Small version (PR #4) | Static pattern list `app/src/recommendations.js`; observatory with live scores = phase 9 |
| Library + Claude tasks | Implemented (PR #4) | Documents\The Council\Bibliotheek; plan → approval → run; not yet verified on Windows |
| Self-improvement loop | Improvement Board & anonymized cycle built (`feature/complete-council-mvp`) | Multi-member proposals + critic + Approve/Defer/Reject + PR handoff brief; autonomous git push/merge remains disabled by policy |
| Native companion | Implemented in source (`feature/complete-council-mvp`) | Always-on-top `companion` window, Tauri 2 system tray, `Ctrl+Alt+C` global shortcut; Windows runtime validation pending |
| Live voice/screen sharing | Implemented in source (`feature/complete-council-mvp`) | Dutch Web Speech voice (barge-in/mute/devices/fallback) + OS screen picker (`getDisplayMedia`) + multimodal Rust `providers.rs` + redaction/capture banner; Windows WebView2 validation pending |
| 20-seat governance & benchmarks | Implemented in source (`feature/complete-council-mvp`) | 5/5/5/5 invariant, pin/veto/vacate, configurable US/Israel/provider caps, live v1.0.0 synthetic benchmark suite + prompt-injection gate + same-bloc replacement proposals; real-key runs pending |
| Exact-action approval gate | Implemented & unit-tested (`app/src/action-policy.js`) | Narrow allowlist, blocks shell commands, digest-bound single-use expiring tokens |
| AI multi-agent collaboration | Implemented in Council rounds & Improvement cycle | Parallel free members + critic + chair + anonymized improvement proposals |
| Background updates | Not started | Requires signed release channel |
| Mobile version (Android/iOS/PWA) | Backlog (Issue #9) | Owner requested 2026-12-14; confirm target OS, Tauri Mobile vs PWA and safe sync strategy before starting |
| QA | Automated JS tests 71/71 pass; Windows CI & runtime QA pending | Do not claim Windows runtime passed until verified on Windows |

## Contributor rules
Read `AGENT_HANDOFF.md` and all linked requirements before work. Use a dedicated branch and PR, add tests, update docs, record exact test evidence and never merge your own PR. Do not expose secrets or private user data.

## Board
Backlog → Ready → In Progress → Review → QA → Needs User Approval → Done.

## Changelog
0.1.0 — initial product requirements, architecture and research.
0.2.0 — fixed geographic 5/5/5/5 composition, candidate observatory, roster governance and all-20 improvement board.
0.3.0 — first Tauri desktop preview source and Windows CI workflow; contributor handoff, user decision log, provider permissions/failover and three visual directions documented. Windows build and application QA remain unverified.
