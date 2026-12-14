# AI work tracker — live coordination board

This file is the human-readable index of work. GitHub Issues/PRs are the authoritative task state; this file is a compact dashboard and must be updated whenever an agent starts, blocks, finishes or hands off a task.

## Current known work (verify live before acting)

| Work item | Owner | Location | State | Coordination rule |
|---|---|---|---|---|
| First runnable Windows desktop preview, SQLite snapshot, projects/chat/profile/log UI | ChatGPT-led implementation; Copilot review requested | PR #3, branch `feature/001-windows-desktop-mvp` | Open; verify current CI and review | Avoid overlapping source edits without coordination. |
| Free AI providers, Claude CLI, Council rounds, library and observatory | Claude | PR #4, branch `claude/project-thread-f0ed3d` | Open; Windows CI building installers | Claude owns this branch; review before merging. |
| Chat readability, safe Markdown, project isolation and honest dashboard occupancy | ChatGPT | PR #6, branch `ai/chatgpt/chat-experience` (stacked on PR #4) | Draft / review; isolated tests 6/6 pass, CI pending | Keep PR #6 based on PR #4 until PR #4 is integrated; do not merge independently into feature branch. |
| AI onboarding and collaboration protocol | ChatGPT | PR #3 branch, commit history | Added | Present in current base commit; do not duplicate. |
| Activity tracking / handoff ledger | ChatGPT | PR #5, branch `ai/chatgpt/agent-activity-tracking` | Open / review | Documentation-only; append verifiable activity events and keep the tracker current. |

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
