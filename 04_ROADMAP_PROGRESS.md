# Roadmap and progress register
Version 0.1.0 | Initial baseline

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

## Phase 6 — 20-seat Council
Geographic registry, provider/legal review, debate/critique/revision/voting, minority report.
Exit: active seats have verified lawful API access and terms; partial failures handled.

## Phase 7 — Optimizer
Metrics, model release discovery, benchmark runs, proposals, sandbox branches and approval flow.
Exit: no production write access; every proposal has baseline, tests, risk, cost and rollback.

## Phase 8 — Hardening and release
Three QA cycles, installer, update strategy, backup/recovery, privacy export/delete, performance profiling.
Exit: no open critical defects; test evidence and known limitations published.

## Progress snapshot (2026-12-14)
| Item | Status | Next step |
|---|---|---|
| MASTER_PROMPT.md review | Done | Requirements aligned |
| Product vision | Drafted | User approval |
| Companion design | Drafted | Prototype |
| Windows capture research | Initial research done | Native spike |
| Always-on-top research | Initial research done | Windows validation |
| Model candidates | Drafted | Benchmark suite |
| Roundtable protocol | Drafted | Implement typed debate |
| Optimizer | Drafted | Sandbox design |
| GitHub repo | Created; private; verified | Add initial project files |
| Code implementation | Not started | Await approval |
| QA | Not started | No application exists |

## Contributor rules
Every AI contributor reads docs, claims an issue, works on its own branch, limits scope, adds tests, updates docs, opens a PR and reports actual test results. No AI merges its own PR. No AI may modify secrets, data-sharing policy, approval rules or production directly.

## Project board
Backlog → Ready → In Progress → Review → QA → Needs User Approval → Done.

## Labels
type:feature, type:bug, type:research, type:benchmark, type:security, type:documentation; priority:critical/high/medium/low; area:desktop/companion/vision/voice/roundtable/optimizer.

## Changelog
0.1.0 — 2026-12-14: initial requirements, architecture, candidate roster, roadmap and research sources. Documentation baseline published; no implementation claimed.
