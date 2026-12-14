# THE COUNCIL — Project baseline
Version 0.2.0 | 14 December 2026 | Status: draft for approval

## Vision
A Windows-first personal AI workspace with one user-facing assistant and specialized AI teams behind it. The user can speak naturally, share a selected screen, consult a geographically diverse 20-seat AI council, and receive evidence-based optimization proposals.

## Product modules
1. Council Desktop — full dashboard and settings.
2. Council Companion — tiny movable always-on-top window, accessible without Alt+Tab.
3. Council Vision — user-activated screen sharing, UI Automation, OCR and multimodal analysis.
4. Council Voice — natural Dutch voice with interruptions and one consistent speaking voice.
5. Council Roundtable — 20 geographic seats, independent opinions, critique, revision, voting and synthesis.
6. Council Optimizer — discovers improvements, benchmarks them in a sandbox and asks approval before production changes.
7. Council Roster Manager — user-selectable seats, pin/veto controls, fixed geographic allocation and benchmark-based replacement proposals.
8. Council Improvement Board — all 20 active seats collaborate on continuous, evidence-based improvements under user approval.

## Confirmed requirements
- Real Windows program, not just a website.
- User-controlled live screen sharing.
- Natural voice chat in Dutch; English words pronounced authentically.
- Automatic specialist selection and collaboration.
- Exactly 20 active seats, always allocated 5 Europe / 5 Asia / 5 Americas / 5 Other regions-Eurasia. No cross-bloc substitution.
- At least one Russian-origin model should be represented when lawful, technically available and qualified.
- Prefer less dependence on US and Israeli technology; apply transparent, configurable concentration caps while preserving equal geographic blocs.
- User can manually choose, pin, lock or veto models and providers.
- New and emerging models are continuously discovered, benchmarked and proposed as same-bloc replacements; no automatic replacement.
- All 20 active seats can contribute to scheduled Council improvement cycles, with proposals and sandbox tests.
- Small always-on-top mini-window, global shortcut, tray and expanded chat.
- No computer action, paid service, major architectural change, external data sharing or irreversible action without explicit approval.
- Durable progress tracking and collaboration by multiple AI development agents.

## Architecture proposal
Tauri 2 + React + TypeScript desktop UI; Rust/Windows native layer; Windows.Graphics.Capture; Microsoft UI Automation; OCR; provider-neutral orchestrator; voice adapters; model registry and candidate observatory; roster governance; benchmark/replacement evaluator; improvement board; SQLite local state; optional PostgreSQL backend; private GitHub repository with branches, issues, pull requests and CI.

## Current status
- Product and architecture: drafted.
- Technical research: initial official-documentation review completed.
- Implementation: not started.
- GitHub repository: created and verified as private at https://github.com/BigD2920/the-council.
- Model top-three rankings: not established; benchmark suite required.
- Provider/API access for all 20 seats: not yet verified.

## MVP acceptance
- Stable Windows app and compact companion.
- Companion always-on-top over ordinary windows; move/resize/hide/restore.
- Global shortcut and tray controls.
- Screen selection, visible capture state, pause and immediate stop.
- One natural Dutch voice provider with interruption and reconnect.
- Orchestrator routes to at least two specialists.
- Exact-action approval gate blocks every computer action.
- Cost, latency, errors and task history visible.
- Roster UI enforces 5/5/5/5 and supports user selection/pinning/veto.
- Replacement proposals show comparable benchmark evidence and require approval.
- Improvement board records all-20 proposals, critique, tests and user decisions.
- Three QA cycles completed and documented.

## Scope boundary
The Council is a separate project. It is not dependent on JobHunter or any other app.
