# Product hardening and completion roadmap

Updated: 2026-12-18
Status: active implementation plan; this document is not a claim that listed work is complete.

## Product goal

The Council is a Dutch-first, local-first AI workspace for desktop, laptop and Android. It should coordinate a geographically balanced 20-seat council, specialist teams and development agents while preserving user control, a €0 default paid-service budget, transparent permissions and explicit approval for production changes.

The product must distinguish **implemented**, **automatically tested**, **device-tested** and **production-ready**. A screen or source module is not evidence that an end-to-end capability works.

## Audit correction and security boundary

- `BigD2920/the-council` is intentionally **PUBLIC**, as explicitly documented in `AGENTS.md`, to support free GitHub Actions builds. Do not change repository visibility as part of this plan.
- `BigD2920/the-council-data` is the strictly private repository for personal data. Never copy personal data, private conversations, credentials or device secrets into the public code repository.
- The previous audit's suggestion to make the code repository private was incorrect. The correct action is to preserve the intentional public/private split and run secret/history scans.
- No production credentials, real personal examples or private user data belong in this repository.

## P0 — Security and privacy (start immediately)

### P0.1 Automatic memory consent — implementation in this PR
- [x] Automatic memory extraction now requires explicit profile setting `sharing: "relevant"`.
- [x] Missing setting and `sharing: "ask"` fail closed; no background cloud extraction is attempted.
- [x] Regression test covers missing, ask and none settings.
- [ ] Run the complete Node test suite and Windows build in CI.
- [ ] Independently review this change before merge.

Acceptance: with no explicit opt-in, the extractor must not call any cloud model, persist facts or send the raw user question to an external provider.

### P0.2 Secret and public-repository hygiene
- [ ] Run a full current-tree secret scan and a Git-history secret scan using approved scanners.
- [ ] Review GitHub Actions permissions, untrusted PR boundaries and artifact contents.
- [ ] Verify data-repository access controls independently.
- [ ] Document incident response and credential rotation.
- [ ] Add automated secret scanning and dependency alerts where available without adding paid services.

Acceptance: no live credential or personal data in tracked files, history or public workflow artifacts; any exposed credential is revoked and rotated.

### P0.3 Permission boundaries
- [ ] Separate updater, sync, provider, agent-execution and repository credentials by purpose and minimum scope.
- [ ] Store secrets only in OS secure storage; never log tokens or place them in frontend state.
- [ ] Add auditable permission grants, expiry and revocation.
- [ ] Ensure approval cannot be self-issued by the agent requesting the action.

Acceptance: every external write, repository mutation, sensitive data transfer and production action has a scoped permission and an auditable approval event.

## P1 — Runtime reliability and orchestration

### P1.1 Agent process supervision
- [ ] Read stdin, stdout and stderr concurrently to avoid pipe deadlocks.
- [ ] Start timeout accounting at process creation, not after stdin is written.
- [ ] Drain output after display truncation; enforce bounded memory and output limits.
- [ ] Terminate process trees on timeout/cancel and reap child processes.
- [ ] Record exit code, timeout, cancellation and output truncation separately.

Acceptance: stress tests with large simultaneous stdout/stderr, slow stdin, hangs, cancellation and child processes complete without deadlock or leaked processes.

### P1.2 Durable task leases
- [ ] Give every claim a lease expiry and heartbeat interval.
- [ ] Recover expired claims safely after crash/restart.
- [ ] Use idempotency keys and attempt numbers to prevent duplicate side effects.
- [ ] Keep an immutable task event history and explicit handoff record.
- [ ] Distinguish self-reported identity from verified provider/process identity.

Acceptance: kill an agent mid-task, restart the app and demonstrate safe recovery or an explicit blocked state without duplicate commits or silent lost work.

### P1.3 Orchestrator
- [ ] Implement a provider-neutral task state machine with persisted checkpoints.
- [ ] Support pause, resume, cancel, retry policy and human approval gates.
- [ ] Keep orchestration engine behind an adapter; evaluate LangGraph against a lightweight in-process alternative before adding a runtime dependency.
- [ ] Show the actual task graph, dependencies, owner, lease, retry and evidence.
- [ ] Route only the required number of models per task; reserve full-council deliberation for high-impact decisions.

Acceptance: workflows survive app restart, provider failure and network loss; all transitions are observable and reproducible.

## P2 — Architecture and engineering quality

- [ ] Reconcile architecture documents with the actual Tauri 2 + Vite/JavaScript + Rust + SQLite implementation.
- [ ] Decide explicitly whether a remote service is required for always-on execution and cross-device sync; do not describe local SQLite/Git sync as a cloud execution service.
- [ ] Add reproducible dependency lockfiles and use `npm ci` / `cargo --locked` in CI.
- [ ] Add dependency, licence, vulnerability and secret scanning.
- [ ] Split oversized modules along stable boundaries; avoid broad rewrites.
- [ ] Add migrations, backup/restore drills and schema compatibility tests.
- [ ] Keep all 5/5/5/5 geographic seat invariants enforced in runtime and tests.

Acceptance: clean checkout builds reproducibly; documented architecture matches actual runtime; restore and upgrade tests pass.

## P3 — Workspace UX and product design

Adopt proven interaction patterns, not entire products:
- Claude Artifacts: conversation plus a persistent editable result/workspace.
- OpenHands: isolated agent workspaces, terminal/files visibility and clear execution state.
- LangGraph Studio: inspectable task graph, state and trace history.
- ChatGPT: low-friction conversation, tool handoffs and a coherent cross-task workspace.

Proposed navigation:
1. Work: Chat & Workspace, Projects, App Studio, Library.
2. AI organization: Council Members, Recruitment, Orchestrator, Live Activity.
3. Control: Approvals, Intelligence & Benchmarks, Security & Privacy, Devices & Sync, Settings & Memory.

- [ ] Establish design tokens, spacing, typography, component states and accessibility rules.
- [ ] Make responsive layouts first-class; remove fixed desktop minimum widths from phone layouts.
- [ ] Provide keyboard navigation, focus states, reduced-motion support and accessible labels.
- [ ] Give every agent/task a workspace with files, logs, status and evidence.
- [ ] Centralize approvals, notifications and sound preferences.
- [ ] Keep voice and screen share integrated into Chat, with clear recording/capture indicators and immediate pause/stop.
- [ ] Preserve Dutch UI and English pronunciation for English terms in Dutch speech.

Acceptance: usability tests at phone, tablet and desktop breakpoints; no clipped critical controls; keyboard and screen-reader smoke tests.

## P4 — Android, sync and always-on execution

- [ ] Test installation, login, update and recovery on real Android hardware.
- [ ] Design a secure identity/session model that does not require manually copying GitHub keys to phones.
- [ ] Separate data synchronization from task execution and app updates.
- [ ] Define conflict handling, offline queueing, retry/backoff and end-to-end encryption for personal data.
- [ ] Put always-on agent execution on a reliable reachable worker/service; do not promise Android background execution beyond OS guarantees.
- [ ] Verify that phone, laptop and PC see the same approved workspace and task state.

Acceptance: phone remains useful with the home PC off; background tasks run on the designated worker; offline edits reconcile without silent data loss.

## P5 — AI quality, trust and cost control

- [ ] Score agents on verified task completion, defect rate, source quality, test quality, handoff quality, latency and cost.
- [ ] Publish sample size, confidence and evidence with every score; do not rank from self-reported claims.
- [ ] Track actual token/provider usage and estimate cost before paid calls.
- [ ] Keep paid spending disabled by default; require explicit user approval to enable it.
- [ ] Use independent reviewers for code, security and high-impact research.
- [ ] Store evidence links and test output alongside completion claims.

Acceptance: a model cannot improve its score by merely claiming success; all rankings trace to reproducible evaluation data.

## P6 — Release readiness

- [ ] Automated unit, integration, property, security and regression suites.
- [ ] Windows install/upgrade/rollback test.
- [ ] Android install/upgrade/restore test.
- [ ] Network loss, process crash, low storage and corrupted backup drills.
- [ ] Performance, memory and startup budgets.
- [ ] Privacy export/delete and data-retention verification.
- [ ] Release notes, support diagnostics and clear known-limitations list.

Acceptance: three independent QA cycles, clean install and upgrade evidence, no unresolved critical/high security issues, and explicit owner approval.

## Existing work to integrate — do not duplicate blindly

Always refresh live PR state before claiming work. At audit time:
- PR #92 covers keyless sync/updater and needs CI, independent review and real-device acceptance.
- PR #95 covers pausing screen capture and needs real Windows validation.
- PR #82 covers continuous self-work and needs crash/restart and mobile execution validation.
- PR #97 and #103 contain audit material; reconcile findings with current code before creating duplicate tickets.
- PR #98 evaluates LangGraph; use it as an architecture input, not a reason to add a dependency automatically.
- PR #100 contains versioned agent-role configuration.
- PR #108 owns collaboration/UI styling work; coordinate before touching shared UI files.
- PR #111 and #101 own rules/documentation claim areas; do not edit those protected files without coordination.
- PR #112 concerns task instructions and PR cleanup; reconcile its parent dependencies before merge.

These references are a snapshot. Re-check current branch heads, changed files, claims and CI before implementation.

## Working rules and reporting

- One accountable owner per task; no overlapping file claims.
- Branch from latest `main` for independent work and open a PR early.
- Do not merge your own PR or bypass the owner approval.
- Every PR states changed areas, tests run, evidence, limitations and the exact owner action.
- A task is complete only after independent review and acceptance criteria; CI green alone is not product acceptance.
- Update the live tracker only after checking GitHub, not from stale snapshots.
- Never claim continuous work or background execution unless the process is demonstrably alive and recoverable.

## External design and technical references

- Claude Artifacts: https://support.anthropic.com/en/articles/9487310-what-are-artifacts-and-how-do-i-use-them
- OpenHands documentation: https://docs.openhands.dev/
- OpenHands repository: https://github.com/All-Hands-AI/OpenHands
- LangGraph documentation: https://docs.langchain.com/oss/python/langgraph/overview
- LangGraph Studio: https://docs.langchain.com/langgraph-platform/langgraph-studio
- Tauri mobile documentation: https://v2.tauri.app/start/

