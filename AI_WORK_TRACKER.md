# AI work tracker — live coordination board

This file is the human-readable index of work. GitHub Issues/PRs are the authoritative task state; this file is a compact dashboard and must be updated whenever an agent starts, blocks, finishes or hands off a task.

## Current known work (verify live before acting)

| Work item | Owner | Location | State | Coordination rule |
|---|---|---|---|---|
| First runnable Windows desktop preview, SQLite snapshot, projects/chat/profile/log UI | ChatGPT-led implementation | PR #3, branch `feature/001-windows-desktop-mvp` | Draft; base for PR #4, #5 and consolidation PR | Do not merge directly into `main` until consolidated PR is reviewed and merged. |
| Free AI providers, Claude CLI, Council rounds, library, observatory and 20-seat bench/rotation | Claude | PR #4, branch `claude/project-thread-f0ed3d` | Open; Windows CI passed (run 49371099270) | Integrated into consolidation branch `ai/antigravity/consolidate-baseline`. |
| Activity tracking / handoff ledger | ChatGPT | PR #5, branch `ai/chatgpt/agent-activity-tracking` | Open (docs-only) | Integrated into consolidation branch `ai/antigravity/consolidate-baseline`. |
| Chat readability, safe Markdown, project isolation and honest dashboard occupancy | ChatGPT | PR #6, branch `ai/chatgpt/chat-experience` (stacked on PR #4) | Draft; Windows CI passed (run 49373778950) | Integrated into consolidation branch with inline-code, snake_case and post-SQLite-restore fixes. |
| Automatic default candidate catalog migration | ChatGPT | PR #7, branch `ai/chatgpt/easier-candidate-discovery` (stacked on PR #4) | Draft; Windows CI passed (run 49376869586) | Integrated into consolidation branch with version-persistence fix and unit tests. |
| Consolidated baseline review & bugfixes (PR #4 + #5 + #6 + #7) | Antigravity | PR #8, branch `ai/antigravity/consolidate-baseline` (targeting `feature/001-windows-desktop-mvp`) | Review (Windows CI green: run `49389904933`) | Clean consolidation baseline with 8 review bugfixes + Issue #9 docs. |
| Complete Council MVP + Top-3 Specialist Teams, Clickable Recruitment, Chat Screenshots, Enter-to-Send & Non-Interrupting Message Queue (v0.14.2) | Antigravity | PR #10, branch `feature/complete-council-mvp` (targeting `feature/001-windows-desktop-mvp`) | Review (owner merge approval required; v0.14.1 CI green run `49396291974`, v0.14.2 CI pending push) | Builds on PR #8; 79/79 JS tests + Vite build pass; awaiting Windows CI & Windows PC runtime validation. |
| Mobile version of The Council (Android/iOS/PWA) | Unassigned (backlog) | GitHub Issue #9 | Proposed | Confirm target OS, Tauri 2 Mobile vs PWA and safe sync strategy with owner before claiming. |
| AI onboarding and collaboration protocol | ChatGPT | PR #3 branch, commit history | Added | Present in current base commit; do not duplicate. |

**Important:** this table is a snapshot, not a live API. Before claiming work, inspect open PRs, issues, branches and latest CI. Update stale rows rather than trusting them.

## Task states
`proposed` → `ready` → `claimed` → `in_progress` → (`blocked` | `review`) → `done`.

- `done` requires acceptance criteria met and test evidence.
- `blocked` must state the blocker, owner needed and next action.
- `review` means code is ready for independent review, not merged.
- Cancelled work must be marked `cancelled` with a reason; never silently delete history.

## Ownership rules
- One task has one accountable owner.
- Each contributor uses a dedicated branch and PR.
- Claim a task in its GitHub Issue before editing.
- Record files owned and avoid overlapping files with active agents.
- If an urgent shared-file change is unavoidable, coordinate explicitly in the PR before editing.
- Keep this board concise; detailed event history belongs in `AI_ACTIVITY_LOG.md`.

## Update checklist
When work starts: claim issue, create branch, add owner/status/files/acceptance criteria.
When work changes: update issue with progress, blockers and next checkpoint.
When a commit is made: link commit and summarize changed files.
When tests run: record exact command, pass/fail/skip and CI URL.
When handing off: add summary, limitations, decisions needed and next task.
When finished: update issue, PR, this board, activity log and handoff docs.


## 2026-12-15 — ChatGPT — collaboration-first specialist system
- Task: Record the owner's explicit requirement that The Council must operate as one cooperative team, with cross-specialty contributions, complementary parallel work, meaningful peer review, no unnecessary duplication or bottlenecks, and a single integrated best result.
- Status: Documentation committed on a dedicated branch; PR opened for Claude and all future agents to review and implement.
- Files: COUNCIL_COLLABORATION_FIRST_SPECIALISTS.md, AGENTS.md, AI_CONTEXT_PACK.md, AI_COLLABORATION_PROTOCOL.md, USER_REQUIREMENTS_AND_DECISIONS.md, AI_WORK_TRACKER.md, AI_ACTIVITY_LOG.md.
- Key requirements: overlapping specialist capabilities (not extra geographic seats); two complementary document creators, at least two graphic-design contributors, one dedicated video specialist; graphic AIs remain free to help even when the user is doing graphic work; reviewers add evidence-based value rather than repeat entire tasks; risk-based double/triple checks; dynamic routing around unavailable or slow models; per-work-package progress and one synthesized deliverable.
- Tests: NOT RUN — documentation-only changes; no application code changed.
- CI: Not required for this documentation-only PR; no CI result claimed.
- Limitations: This PR records the product/engineering contract. It does not yet implement the collaboration scheduler, UI, orchestration, scorecards or specialist assignments in the app.
- Next action: Claude / next implementation owner — inspect the current specialist-team orchestration and implement this contract incrementally without overwriting other active branches. Start with task decomposition, parallel complementary work, shared progress, review/synthesis and regression tests.


## 2026-12-15 — Prompt Studio in Chat
- Owner request: add a right-side automatic prompt improver in the chat screen, supported by a few context-sensitive multiple-choice questions because prompt quality is crucial to AI output.
- Status: requirement/design brief recorded in PROMPT_STUDIO_CHAT_REQUIREMENTS.md and referenced from onboarding rules. Implementation not yet started or claimed.
- Key UX: optional, task-aware clarification; preserve original draft; preview changes and assumptions; apply/edit/regenerate/discard/revert; never auto-send; responsive/collapsible side panel; free-first and privacy-aware; no disruption to queued messages.
- Next: Claude / implementation owner should inspect current composer and queue code, propose a small scoped design, implement with tests on a dedicated branch and avoid broad chat rewrites.


## 2026-12-15 — Prompt Studio sidecar, continuous product improvement and backup bench
- Owner clarification: the improved prompt must appear in a separate automatically updating side panel, never as an ordinary AI chat reply. It must preserve the unsent draft and only apply changes to the composer after explicit user action; applying must never send.
- Broader product direction: all eligible Council AIs contribute to a continuous, coordinated improvement pipeline for The Council itself. They should propose evidence-backed UX, reliability, capability and performance improvements, avoid duplicate/noisy suggestions, and provide visual mockups/previews where tools support them.
- Governance: owner can approve, reject, request changes or defer proposals. A mockup is not a live change. No silent code edits, merges, releases, paid use, external sharing or destructive actions.
- Roster: preserve 20 permanent geographic seats (5/5/5/5) and maintain a separate substantial backup/candidate bench. Track discovered/tested/connected/available/active status honestly; route around unavailable/quota-limited members only to eligible backups.
- Status: documentation update on this dedicated PR branch only; implementation not started or claimed.
- Tests: NOT RUN — documentation-only update.
- Next: Claude / implementation owner — review PROMPT_STUDIO_CHAT_REQUIREMENTS.md and COUNCIL_COLLABORATION_FIRST_SPECIALISTS.md; design the sidecar, proposal inbox, visual preview/approval workflow and backup routing as scoped, testable increments.


## 2026-12-15 — Expanded roles, responsiveness, visible questions and repo source of truth
- Owner requirements: broad role coverage including strong researchers and dedicated testers/QA; all AIs may collaborate across roles; AIs may proactively propose new roles/specializations with evidence and owner approval.
- Performance/UX: make simple requests fast without unnecessary full-Council rounds; parallelize safe work; use timeouts and quota-aware fallback; show clear live task stages and contributors; surface AI questions/approval requests as persistent visible cards; default to concise synthesized answers with expandable detail.
- Persistence: GitHub repo is canonical for project requirements, decisions, architecture, instructions, handoffs, status and test evidence. Record project instructions/decisions in the right repo location during the same work session.
- Privacy boundary: repo is not a mirror of all personal/private data, secrets, raw chats, credentials, employer-confidential or health information. Keep those in appropriately secured private storage with scoped consent. Project source of truth does not authorize indiscriminate provider sharing.
- Status: requirements/documentation only; no runtime behavior or performance improvements claimed.

## Coordination and reporting contract (mandatory for all agents)
- Before substantive work: claim a unique task ID, owner, branch/PR, intended files/resources, dependencies, deliverable and acceptance criteria; inspect existing claims first.
- Prevent conflicting edits: one active editor per shared file/module unless explicit coordination names the integrator and hand-off. Use isolated branches; never overwrite another agent's branch or work. Pause only conflicting work and continue independent tasks.
- Report start, meaningful progress, blockers/questions, review evidence, completion, pause/failure/cancellation in this tracker and append-only activity log.
- Completion is evidence-based: link commit/PR and exact tests/CI/review evidence; otherwise status remains review/in_progress, not done.
- Show stale heartbeats/status honestly. If leases are supported, make them expiring and revalidate repository state before reclaiming.
- Required status fields: task ID, owner, status, branch/PR, files/resources, current activity, last update, next step, blockers/dependencies, acceptance criteria and evidence.


## 2026-12-15 — Decision rail, compact answers and voice shorthand
- Owner requirement: do not bury questions in long answers. Keep pending questions/approvals in a persistent side rail while the conversation scrolls.
- Support multi-select choices and typed/voice shorthand such as “1, 3, 4, begin”; show interpretation and allow correction. Require exact confirmation for high-impact actions.
- Concise result-first answers by default; preserve full detail in expandable sections/artifacts.
- Status: requirements only; UI, voice parsing and tests not implemented in this docs update.


## 2026-12-15 — Priority 0 updater / repo workflow and Priority 1 Theme Studio
- Owner priority: eliminate manual installer downloads through automatic, verified installed-app updates from approved GitHub releases.
- Separate binary update, local Git development sync, and PR-based self-improvement delivery. CI builds the binary; Council changes remain isolated, tested, independently reviewed and owner-approved before merge/release.
- Next engineering task: audit current Tauri updater and release workflow end-to-end, including signing/authentication, credential scope, canonical branch integration, Windows update tests, backup/rollback and recovery. Do not assume SHA256SUMS alone authenticates publisher identity.
- Following task: implement Theme & Layout Studio with live colour preview, custom palettes, preset gallery, responsive panel sizing/reordering, saved workspace layouts, accessibility, import/export and reset.
- Status: requirements documented only; no runtime changes or tests performed in this task.


## 2026-12-15 — Unified multi-device Council and AI self-improvement
- Owner asks for one Council across desktop PC, laptop and future phone: aligned approved versions, shared workspace and a growing self-improving AI team.
- Main-branch audit recorded in Issue #15: existing Windows updater + per-device private-repo JSON sync + Claude-only self-work are prototypes, not a complete cross-platform system. Sync has last-write-wins fields; mobile secure storage/platform adapters are not ready.
- Priority sequence: harden signed desktop releases and canonical branch pipeline; make PC/laptop data sync conflict-safe and platform-neutral; add multi-agent self-work/recruitment with evidence and owner gates; then Android/iOS clients using the same versioned workspace protocol.
- Keep code updates, user-data sync and AI development as separate audited subsystems. Preserve local-only credentials, hardware/model state and device paths. No silent data loss, self-merge or paid spend.
- Detailed work packages: https://github.com/BigD2920/the-council/issues/15
- Status: requirements and audit only; no runtime changes or tests performed in this update.
