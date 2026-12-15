# Shared agent coordination

Issue #20 and the canonical registry backend are in PR #21. The app's
Samenwerking page is a client of that registry; it does not create a second
source of truth.

## Permission boundary

Task metadata is stored at `coordination/tasks.json` in the owner's private
`BigD2920/the-council-data` repository. The registry uses the existing GitHub
credential in Windows Credential Manager. As approved by the owner, that
credential needs `Contents: Read and write` on the private data repository.
It is not a separate agent credential, and it does not authenticate the
self-reported agent/provider labels. Never put secrets, private chats, personal
data, screenshots or audio in task metadata.

The registry backend uses GitHub's file SHA as a compare-and-swap value and
retries concurrent writes. It accepts at most 200 tasks and 1 MB. File and
directory claims overlap case-insensitively. Invalid or oversized data fails
closed. No paid service is introduced.

## Claim lifecycle

1. Before editing, create a task in the app with a sanitized summary and exact
   repository-relative paths. Do not start work until the claim is confirmed.
2. Record the agent/provider, related issue, branch, phase, dependencies,
   blockers and next action as they become known.
3. Keep the heartbeat current by updating the task. A stale heartbeat is
   highlighted for the owner; it never silently releases or reassigns work.
4. A blocker beginning with `[owner-input]` means the agent is waiting for the
   owner. The app can sound on a new transition, subject to the owner's sound
   setting and WebAudio being enabled by a user interaction.
5. Link a pull request in the task and keep the claim until the work is merged
   or deliberately abandoned. Marking a task `done`, `failed`, or `cancelled`
   releases its file claims.
6. Only the owner merges. The registry does not dispatch providers, approve
   code, execute arbitrary commands, or perform production changes.

## Status values and data fields

Statuses are `claimed`, `in_progress`, `blocked`, `done`, `failed`, and
`cancelled`. Each task can include an issue number, branch, pull request URL,
claimed paths, phase, dependencies, blockers, heartbeat and next action.
Agent/provider names are self-reported, not verified identities.

## Limits and next work

- The registry and board coordinate task metadata; they do not automatically
  run the Council, App Builder, Copilot, Gemini, Claude or other providers.
- The board detects overlaps between registered paths. Contributors must still
  inspect open PRs and coordinate unregistered work before editing.
- Stale tasks remain claimed until an owner or the recorded agent updates them.
- If the existing GitHub credential is absent or lacks data-repository access,
  the UI surfaces the error; no claim is considered acquired.
- The owner has made continuous Council self-optimization the top product
  priority. The current code executor remains Claude Code. The next development
  phase should connect Council research/critique and the App Builder team's
  approved plan/build/test/PR loop, then separately add verified provider/model
  fallback and evaluate Copilot CLI integration.
