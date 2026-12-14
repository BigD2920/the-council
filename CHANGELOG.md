# Changelog

All notable project and application changes are recorded here. Entries distinguish committed work from verified test/release results.

## 2026-12-14 — v0.5.0 local data and roster hardening
- Strengthened the fixed 20-seat roster validator: unique stable IDs, valid bloc/pin values and unique active candidate assignments.
- Expanded automated tests for malformed and duplicate roster state.
- Added versioned JSON backup export and validated restore with file-size guard and explicit overwrite confirmation.
- Added defensive defaults when loading older or incomplete local state.
- Added the missing Windows ICO application asset after CI identified the packaging blocker; rerun packaging to verify the fix.
- Prevented deletion of active roster members and made stale seat proposals expire safely.
- CI verification of this commit is pending; do not infer passing tests from earlier runs.

## 2026-12-14 — v0.4.0 workspace UI foundation
- Added chat workspace in local-note mode; no AI provider response is simulated.
- Added explicit local memory management with add/delete and local persistence.
- Added voice and screen-sharing pages with clearly disabled controls until integrations exist.
- Added learning center for AI agents, workflows, Git, permissions, verification and cost control.
- Added self-improvement workflow explainer for multi-agent repository contributions.
- Updated roadmap and AI contributor handoff with accurate implementation boundaries.

## 2026-12-14 — v0.3.0 development
- Added Tauri 2 desktop application shell and local-first management dashboard.
- Added 20 geographic seat placeholders and candidate/approval workflows.
- Added 5/5/5/5 roster policy module and Node tests for bloc allocation, pinned seats, same-bloc assignment and duplicate assignment.
- Aligned Vite development server port with Tauri configuration.
- Added local activity timeline and JSON state export.
- Added AI handoff guide and curated Council-specific user decision/conversation log.
- Added granular provider permission and free-first task failover policy.
- Added three visual directions: Future Command, The Round Table and Modern Hybrid.
- Added Windows GitHub Actions workflow. Build outcome pending; no installer release claimed.
- No AI provider integration, screen capture, voice, all-20 orchestration, signed background updater or production release is claimed.

## 2026-12-14 — v0.2.0 documentation baseline
- Defined fixed 20-seat 5/5/5/5 geographic allocation.
- Documented candidate observatory, user-controlled roster changes and same-bloc benchmark replacement proposals.
- Documented Council-wide improvement board with mandatory user approval.
