# Roadmap and progress register
Version 0.2.0 | Updated after user requirements for dynamic, balanced Council membership

## Phase 0 — Foundation
Private repository, protected main branch, CI, docs, threat model, decision log.
Exit: another AI can clone and contribute; CI runs on PRs.

## Phase 1 — Desktop and Companion
Tauri shell, dashboard, separate floating window, always-on-top, tray, shortcut, multi-monitor/DPI behavior.
Exit: companion stays above ordinary windows, does not steal focus while idle, restores after restart.

## Phase 2 — Provider foundation and chat
Provider interface, secrets, one primary text model, fallback, task history, cost/latency.
Exit: provider replaceable without UI rewrite; no secrets in client/logs.

## Phase 3 — Voice
One realtime voice provider, Dutch, interruption, mute, device selection, reconnect, transcript.
Exit: reliable lifecycle, no overlapping audio, graceful network failure.

## Phase 4 — Live screen sharing
Windows capture, monitor/window selection, capture state, pause/stop, UIA/OCR, vision adapter, redaction.
Exit: no capture before user start; immediate stop; no default raw media retention; multi-monitor/DPI tests.

## Phase 5 — Specialist panels
Vision, coding, research, document and verification adapters; routing and benchmark harness.
Exit: model selection based on measured results; fallback and budget controls.

## Phase 6 — 20-seat Council and roster governance
Four equal blocs, 5 seats each; candidate observatory; roster manager; user pin/veto/selection; benchmark-based nominations and replacement proposals.
Exit: exactly 5/5/5/5 active allocation; every seat has verified lawful API access and terms; user approves all replacements; no cross-bloc seat substitution.

## Phase 7 — Council-wide continuous improvement
All 20 active seats participate in scheduled, permission-aware improvement reviews. Shared proposal board, independent critique, sandbox experiments, pull requests, user approval and rollback.
Exit: proposals have reproducible evidence, risk, cost, security/privacy review, test results and rollback; no autonomous production changes.

## Phase 8 — Optimizer and model observatory
Discover emerging models, track version/API/pricing/terms changes, benchmark challengers against incumbents, detect regressions and propose same-bloc replacements.
Exit: no automatic seat changes; every proposal shows benchmark deltas, geographic/provider concentration, cost and privacy impacts.

## Phase 9 — Hardening and release
Three QA cycles, installer, update strategy, backup/recovery, privacy export/delete, performance profiling.
Exit: no open critical defects; test evidence and known limitations published.

## Progress snapshot
| Item | Status | Next step |
|---|---|---|
| MASTER_PROMPT.md review | Done | Requirements aligned |
| Product vision | Drafted | Continue refinement |
| Companion design | Drafted | Prototype |
| Windows capture research | Initial official-documentation review done | Native spike |
| Always-on-top research | Initial official-documentation review done | Windows validation |
| Model candidates | Drafted; not benchmarked | Build candidate observatory and benchmark suite |
| Equal 5/5/5/5 allocation | Requirement confirmed | Implement roster constraints |
| US/Israel/provider concentration policy | Proposed defaults; requires user confirmation | Add visible settings and confirmation |
| Manual seat selection, pin and veto | Requirement confirmed | Design roster manager |
| All-20 Council improvement workflow | Requirement confirmed | Design improvement board and sandbox |
| GitHub repo | Created; private; initial documentation published | Repository guardrails and CI |
| Code implementation | Not started | Start only after scope approval |
| QA | Not started | No application exists |

## Contributor rules
Every AI contributor reads docs, claims one issue, works on its own branch, limits scope, adds tests, updates docs, opens a PR and reports actual test results. No AI merges its own PR. No AI may modify secrets, data-sharing policy, approval rules or production directly.

## Project board
Backlog → Ready → In Progress → Review → QA → Needs User Approval → Done.

## Labels
type:feature, type:bug, type:research, type:benchmark, type:security, type:documentation; priority:critical/high/medium/low; area:desktop/companion/vision/voice/roundtable/optimizer/roster.

## Changelog
0.1.0 — 2026-12-14: initial requirements, architecture, candidate roster, roadmap and research sources. Documentation baseline published; no implementation claimed.
0.2.0 — 2026-12-14: added fixed 5/5/5/5 allocation, fairness and provider concentration policy, candidate observatory, user-controlled roster manager, same-bloc benchmark replacement process and all-20 improvement board.
