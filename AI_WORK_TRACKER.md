# AI work tracker — live coordination board

This file is the human-readable index of work. GitHub Issues/PRs are the authoritative task state; this file is a compact dashboard and must be updated whenever an agent starts, blocks, finishes or hands off a task.

## Current known work (verify live before acting)

| Work item | Owner | Location | State | Coordination rule |
|---|---|---|---|---|
| First runnable Windows desktop preview, SQLite snapshot, projects/chat/profile/log UI | ChatGPT-led implementation; review requested from Copilot | PR #3, branch `feature/001-windows-desktop-mvp` | Open / draft; active changes reported by Copilot | Do not edit this branch or overlapping app/Rust files. Copilot was asked to return review findings only. |
| AI onboarding and collaboration protocol | ChatGPT | PR #3 branch, commit history | Added | Present in current base commit; do not duplicate. |
| Activity tracking / handoff ledger | ChatGPT | `ai/chatgpt/agent-activity-tracking` | In progress | Documentation-only branch; separate from PR #3 implementation. |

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
