# THE COUNCIL — Project baseline
Version 0.1.0 | 14 December 2026 | Status: draft for approval

## Vision
A Windows-first personal AI workspace with one user-facing assistant and specialized AI teams behind it. The user can speak naturally, share a selected screen, consult a geographically diverse 20-seat AI council, and receive evidence-based optimization proposals.

## Product modules
1. Council Desktop — full dashboard and settings.
2. Council Companion — tiny movable always-on-top window, accessible without Alt+Tab.
3. Council Vision — user-activated screen sharing, UI Automation, OCR and multimodal analysis.
4. Council Voice — natural Dutch voice with interruptions and one consistent speaking voice.
5. Council Roundtable — 20 geographic seats, independent opinions, critique, revision, voting and synthesis.
6. Council Optimizer — discovers improvements, benchmarks them in a sandbox and asks approval before production changes.

## Confirmed requirements
- Real Windows program, not just a website.
- User-controlled live screen sharing.
- Natural voice chat in Dutch; English words pronounced authentically.
- Automatic specialist selection and collaboration.
- 20 seats: 5 Europe, 5 Asia, 5 Americas, 5 other regions/Eurasia, with at least one Russian-origin seat.
- Top-three specialist teams are selected by benchmarks, not assumed in advance.
- Small always-on-top mini-window, global shortcut, tray and expanded chat.
- Continuous monitoring for optimization opportunities.
- No computer action, paid service, major architectural change, external data sharing or irreversible action without explicit approval.
- Durable progress tracking and collaboration by multiple AI development agents.

## Architecture proposal
Tauri 2 + React + TypeScript desktop UI; Rust/Windows native layer; Windows.Graphics.Capture; Microsoft UI Automation; OCR; provider-neutral orchestrator; voice adapters; model registry; SQLite local state; optional PostgreSQL backend; private GitHub repository with branches, issues, pull requests and CI.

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
- Three QA cycles completed and documented.

## Scope boundary
The Council is a separate project. It is not dependent on JobHunter or any other app.
