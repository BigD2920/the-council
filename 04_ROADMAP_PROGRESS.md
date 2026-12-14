# Roadmap and progress register
Version 0.7.0 | Updated 2026-12-14

## Phase 0 — Foundation
Private repository and project documentation are in place. A contributor handoff, user requirements/decision log, provider permission/failover policy and visual design directions have been added. CI workflow exists; Windows build is currently being checked; latest local AI Rust integration is in CI.
Exit: another AI can understand the project, claim a task and contribute safely; CI passes.

## Phase 1 — Desktop and Companion
**In progress.** Tauri 2 shell, dashboard, roster/candidate/approval preview and local JSON backup are committed on `feature/001-windows-desktop-mvp`; draft PR #3 is open. Need verify actual Windows build, fix issues, test desktop window, add separate always-on-top companion, tray and shortcut.
Exit: installable Windows app; companion works above ordinary windows, does not steal focus while idle and restores reliably.

## Phase 2 — Workspace shell, chat and learning
**Shared workspace foundation added.** Projects, one central personal profile, project-scoped chat context, conversation logs, project progress cards and native separate project windows are implemented in the UI/native command. Chat can discover local Ollama models and call Ollama's chat API through fixed loopback-only Rust commands. Requires separately installed Ollama and a local model. Profile and chat logs remain local to the current WebView storage; cross-window storage refresh is best-effort and needs real Windows validation. Memory remains manual/local; voice/screen pages are disconnected. The newest Rust+Vite+Windows build is awaiting CI.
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
| Backup restore | Committed; schema-checked JSON import | Manual import/export; latest changes await CI |\n| Projects workspace | Committed | Create projects, project-scoped chat, native separate windows; test pending |\n| Central personal profile | Committed | Single local profile; consent prompt before sending context to local model |\n| Conversation log | Committed | User and model messages logged locally; storage capacity and retention policy need SQLite milestone |\n| Project progress tracker | Committed | Manual percentage and phase tracking; automatic agent task telemetry not yet connected |
| Windows app icon | Committed | Added after CI identified missing ICO; fresh packaging verification pending |
| Local Ollama adapter | Committed, experimental | Fixed loopback endpoint; CI and runtime validation pending |
| Native companion | Not started | After build is stable |
| Live voice/screen sharing | Not started | Provider/native integration |
| 20 active verified models | Not started | Candidates are not active members |
| AI multi-agent collaboration | Designed, not implemented | Permission model and branch isolation |
| Background updates | Not started | Requires signed release channel |
| QA | Not run | Do not claim tests passed |

## Contributor rules
Read `AGENT_HANDOFF.md` and all linked requirements before work. Use a dedicated branch and PR, add tests, update docs, record exact test evidence and never merge your own PR. Do not expose secrets or private user data.

## Board
Backlog → Ready → In Progress → Review → QA → Needs User Approval → Done.

## Changelog
0.1.0 — initial product requirements, architecture and research.
0.2.0 — fixed geographic 5/5/5/5 composition, candidate observatory, roster governance and all-20 improvement board.
0.3.0 — first Tauri desktop preview source and Windows CI workflow; contributor handoff, user decision log, provider permissions/failover and three visual directions documented. Windows build and application QA remain unverified.
