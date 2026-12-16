# AI work tracker — live coordination board

## Agent capacity board

See [AI_AGENT_ROSTER.md](AI_AGENT_ROSTER.md) for the shared collaborator list, owner-reported quota/cooldown states, verified repository capabilities, candidate intake criteria and the bounded continuous-work rule. Update it whenever an agent starts, exhausts quota, becomes reserved/offline, or completes a repository task. Unknown capacity must remain **UNKNOWN**; never guess remaining credits or reset dates.

This file is the human-readable index of work. GitHub Issues/PRs are the authoritative task state; this file is a compact dashboard and must be updated whenever an agent starts, blocks, finishes or hands off a task.

## Verplichte registratie en rapportage

Elke AI-medewerker registreert zich vóór werk volgens AI_AGENT_ROSTER.md. Historische bijdragers blijven vermeld met bewijs en hun echte huidige status. Elk inhoudelijk AI-antwoord aan de eigenaar eindigt verplicht met drie blokken: TEAMSTATUS (alle agents, ook OP/EXHAUSTED/RESERVED/UNKNOWN en kandidaten), OPEN PR'S / BESLISSINGEN (alle open PR's met draft/CI/review/mergeklaar, blokkades en vereiste actie) en ACTIES VOOR JOU (concrete genummerde acties of expliciet niets). Controleer roster, PR's en CI live; na een verstreken cooldown nooit automatisch ACTIVE zetten. Zie AGENTS.md en AI_COLLABORATION_PROTOCOL.md voor het vaste antwoordformaat.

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


## Doorwerken na elk antwoord / elke taak

Agents blijven binnen hun actieve sessie zelfstandig werk selecteren uit de niet-geclaimde issues, PR-reviews, auditbevindingen en roadmap. Na elke taak: tests + diff/securitycontrole, PR/tracker/activity/handoff bijwerken, volgende veilige taak claimen en doorgaan zolang runtime/quota/toegang dit toelaten. Niet wachten op de eigenaar om een volgende taak te kiezen. Bij sessie-einde of quota-einde: checkpoint en overdraagbare handoff; nooit doen alsof achtergrondwerk blijft lopen. Zie AGENTS.md voor volledige regels.
