# Shared agent coordination

Issue #20 tracks the shared task registry. GitHub Issues and pull requests are the
source of truth; the Council app is a client, not an independent authority.

## Permission boundary

The app's coordination credential is separate from the update/sync credential,
stored in the operating-system credential store, and scoped to this repository.
The app needs `Contents: Read` and `Actions: Read and write` to dispatch and
inspect the fixed `agent-coordination.yml` workflow, plus `Issues: Read-only` and
`Pull requests: Read-only` to display claims and active PRs. It must not receive
`Contents: Write`, `Issues: Write`, `Pull requests: Write`, or merge permissions.

The workflow's short-lived `GITHUB_TOKEN` has `Contents: Read`, `Issues: Write`,
and `Pull requests: Read`. It may create/update/close only labeled claim issues;
it cannot push code, edit branches, open PRs, or merge. Every dispatch is pinned
to `main`, uses a fixed operation allowlist, validates input lengths and paths,
and serializes registry mutations. No paid service is introduced.

Before creating this token, the owner must review the exact GitHub permission
screen and confirm the repo selection. Never reuse the updater/sync token and
never copy a token into task metadata, logs, PR bodies, or app workspace state.

## Claim lifecycle

1. Before editing, create a claim through the app/workflow with a concise,
   sanitized summary, one or more areas, exact repository-relative file paths,
   agent identity, related issue, branch, phase, blocker and next action.
2. Claims are open issues labeled `agent-claim`; their machine-readable record
   is an encoded comment in the issue body. The visible fields are the human
   handoff. Do not include raw user prompts, private chat, personal data or
   credentials.
3. The workflow rejects overlaps with active claims or open PR claims. Claims
   serialize through one registry group; a cancelled queued dispatch must be
   retried, never treated as acquired.
4. Report progress by updating the claim heartbeat/status. A stale heartbeat is
   only flagged for the owner. It is never auto-released or reassigned.
5. On the PR, include `work-claim: #<claim-issue>` and the required `claim: area`
   lines. Keep the claim active through review. Release it explicitly only when
   the work is finished or deliberately abandoned.
6. Only the owner merges. The registry does not dispatch AI agents, grant
   permissions, approve code, run arbitrary commands, or perform production
   changes.

## Status values

`claimed`, `in_progress`, `blocked`, `awaiting_owner`, `in_review`, `done`,
`cancelled`. A task needs an explicit phase and next action; blocked and
`awaiting_owner` tasks need a visible explanation. A short optional sound may
announce a transition to `awaiting_owner`; the status remains visible and
accessible without sound.

## Limits and recovery

- The first implementation coordinates tasks and claims; it does not make
  external AI providers execute tasks or share private conversations.
- Lock acquisition is scoped to the listed areas and exact files. Directory
  globs are rejected; list files explicitly.
- GitHub Actions allows only a bounded number of pending runs per concurrency
  group. A cancelled request is visibly not acquired and can be retried.
- If an agent stops responding, the owner sees the stale heartbeat and can
  contact the agent. A lock is never silently reassigned.
- If the app token expires or lacks permission, show the GitHub error and keep
  existing claims intact.
