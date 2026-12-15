# AI work tracker — live coordination board

**Last reconciled:** 2026-12-15  
**Base inspected:** `main` @ `74b6b8f52dbf745c76a7f1b1e6b85e7d7ccd126a`  
**Source of truth:** GitHub Issues, PRs, branches and Actions. This file is a snapshot, not a substitute for checking GitHub live.

> **Agent identity:** GitHub commits made through the shared owner connection are technically authored under `BigD2920`. Branch prefixes and explicit `Agent:` metadata identify the claimed working agent, but are not independent GitHub account verification. Never present them as verified human/bot authorship.

## Live open pull requests

The live API reported **16 open PRs** after the two ChatGPT PRs in this work session were opened. Owners below are inferred from branch naming; verify the PR author and activity before assigning work.

| PR | Claimed agent / branch | Target | Topic | State / coordination |
|---|---|---|---|---|
| [#70](https://github.com/BigD2920/the-council/pull/70) | ChatGPT — `ai/chatgpt/fail-closed-selfwork-consent` | `main` | Fail-closed owner consent for self-work | Open, non-draft. Post-merge security correction for #28; CI/review required. |
| [#69](https://github.com/BigD2920/the-council/pull/69) | ChatGPT — `ai/chatgpt/live-work-tracker-refresh` | `main` | Live tracker and agent ownership refresh | Open, non-draft. Documentation-only; no app tests claimed. |
| [#64](https://github.com/BigD2920/the-council/pull/64) | Antigravity — `ai/antigravity/voice-sentence-queue-prefs` | `main` | Voice sentence queue, saved preferences, transcript export | Open, non-draft. Owns voice implementation; avoid `voice.js` and voice tests. |
| [#63](https://github.com/BigD2920/the-council/pull/63) | Antigravity — `ai/antigravity/fix-updates-ui-instructions` | `main` | Updater/sync onboarding UI | Open, non-draft. Conflicts with zero-manual-key requirement in Issue #66; do not merge as final auth design without reconciling. Owns `updates-ui.js`. |
| [#62](https://github.com/BigD2920/the-council/pull/62) | Antigravity — `ai/antigravity/council-resilient-bench-failover` | `main` | Council reserve-bank failover | Open, non-draft. Keep clear of Council orchestration/reserve-bank files. |
| [#61](https://github.com/BigD2920/the-council/pull/61) | Antigravity — `ai/antigravity/library-smart-search-citations` | `main` | Local library search and citations | Open, non-draft. Owns library/search implementation. |
| [#60](https://github.com/BigD2920/the-council/pull/60) | Antigravity — `ai/antigravity/connections-batch-health` | `main` | Provider connection health and batch testing | Open, non-draft. Owns `connections.js` and provider UI. |
| [#59](https://github.com/BigD2920/the-council/pull/59) | ChatGPT — `ai/chatgpt/android-main-preview-build` | `main` | Android preview APK workflow | Open, draft. Recheck necessity against unified signed-release work; this is not by itself a stable auto-update channel. |
| [#36](https://github.com/BigD2920/the-council/pull/36) | ChatGPT — `ai/chatgpt/activity-event-contract` | `main` | Global activity/event contract | Open, draft. Contract/docs and partial implementation; not proof of end-to-end scheduler integration. |
| [#35](https://github.com/BigD2920/the-council/pull/35) | ChatGPT — `ai/chatgpt/agent-security-threat-model` | `main` | Agent sandbox/security | Open, draft. Threat-model/docs work; do not claim OS-level sandboxing exists. |
| [#23](https://github.com/BigD2920/the-council/pull/23) | Fix branch — `fix/chat-project-queue-isolation` | `main` | Chat queue project isolation | Open, non-draft. Confirm relevance and CI before merge. |
| [#16](https://github.com/BigD2920/the-council/pull/16) | Docs branch — `docs/reconcile-current-state-and-device-sync` | `main` | Handoff/state documentation | Open, non-draft. Reconcile with this tracker; avoid duplicate stale docs. |
| [#14](https://github.com/BigD2920/the-council/pull/14) | ChatGPT — `ai/chatgpt/collaboration-first-specialist-system` | `feature/complete-council-mvp` | Collaboration-first specialist system | Open, non-draft, stacked on a non-main base. Check ancestry/dependencies before merge. |
| [#13](https://github.com/BigD2920/the-council/pull/13) | Fix branch — `fix/release-version-sequence` | `claude/project-thread-f0ed3d` | Release version sequence | Open, non-draft, stacked on a non-main base. Verify dependency/base before merge. |
| [#12](https://github.com/BigD2920/the-council/pull/12) | ChatGPT — `ai/chatgpt/collaboration-ranking-safe-updates` | `feature/complete-council-mvp` | Collaboration, ranking and safe updates docs | Open, draft, stacked on a non-main base. Check overlap with #14 and #11. |
| [#11](https://github.com/BigD2920/the-council/pull/11) | ChatGPT — `ai/chatgpt/peer-review-improvement-workflow` | `feature/complete-council-mvp` | Independent peer-review workflow docs | Open, draft, stacked on a non-main base. Check overlap with #12/#14 before proceeding. |

## Active priority work and ownership

| Work | Owner | Location | Current truth | Coordination rule |
|---|---|---|---|---|
| Remove manual GitHub PAT onboarding; secure account login and automatic device sync | ChatGPT | [Issue #66](https://github.com/BigD2920/the-council/issues/66), branch `ai/chatgpt/github-account-auth-core` | Claimed; audit confirms updater and sync still depend on manually stored GitHub token. No GitHub App client ID/config exists yet. | Limit initial scope to auth/credential-provider modules. PR #63 owns `updates-ui.js`; Antigravity branch `ai/antigravity/sync-apps-models-devices` owns frontend `app/src/sync.js` + `app/tests/sync.test.js`. Coordinate before touching any shared sync surface. |
| Same approved release and feature parity on Windows + Android | Unassigned / platform workstream | [Issue #68](https://github.com/BigD2920/the-council/issues/68) | Open; Android preview workflow currently builds debug APK only. | Keep one source commit/version/release identity; do not call debug artifact a production auto-update release. |
| One-time Android install and verified in-app APK updates | Unassigned / Android workstream | [Issue #67](https://github.com/BigD2920/the-council/issues/67) | Open; desktop updater does not implement Android PackageInstaller updates. | Requires stable owner-controlled signing key and real-device upgrade validation. Never expose signing key to agents. |
| Shared model preferences and secure cross-device local AI | Antigravity (branch claim) | `ai/antigravity/sync-apps-models-devices` | Branch exists, latest commit `a912a906...`; changes `app/src/sync.js` and `app/tests/sync.test.js`; no open PR currently visible. | Do not edit those files; coordinate ownership with Antigravity before further sync integration. Hardware inventories and secrets stay device-local. |
| AI discovery and reproducible benchmarks | Unassigned | Open issue | Open at last issue search. | Candidate discovery is not automatic permanent roster admission. |
| Autonomous self-improvement scheduler / orchestration / runtime | Unassigned | Related open issues | Backlog; proposal-first self-work is not a fully autonomous safe executor. | One owner per issue, branch and file set; owner approval gates code execution. |

## Merged work on current main

| PR | Merge commit | Result |
|---|---|---|
| #58 | `21d6c2e6a71b21e5334fb7d247138cb46ddae435` | Native mobile secure-secret-store integration; storage only, not PAT-free account login. |
| #28 | `74b6b8f52dbf745c76a7f1b1e6b85e7d7ccd126a` | Proposal-first self-work flow. CI was green, but merge happened before the independent review announced in chat was completed. Treat this as a process gap; complete a post-merge audit and record findings. |

## Current CI / release checkpoint

- Mainline release workflow [run #20](https://github.com/BigD2920/the-council/actions/runs/49579443148) for merge commit `74b6b8f52dbf745c76a7f1b1e6b85e7d7ccd126a` completed successfully.
- Published signed stable release: [v0.2.20](https://github.com/BigD2920/the-council/releases/tag/v0.2.20). Windows NSIS and MSI installers plus Ed25519 signature/checksum assets are present.
- The Actions artifact bundle is temporary (expires 2026-12-18); use the stable GitHub Release assets instead.
- PR #70: the collaboration guard initially failed because its PR body lacked `claim: selfwork`; after adding the required claim and rerunning, the guard passed. Windows Rust tests and Android debug APK build were still in progress at last check.

## Branch collision and parallel-work rules

- Correction after inspecting the full branch list: `ai/antigravity/sync-apps-models-devices` **does exist** (head `a912a906742b65ea797d2209b0a1bd3debe2fe50`), although the unprefixed ref `sync-apps-models-devices` does not. Its latest commit modifies `app/src/sync.js` and `app/tests/sync.test.js`; it is not currently represented in the open-PR list. Treat this as an active Antigravity sync claim and coordinate before any frontend sync edits.
- ChatGPT has claimed Issue #66 on branch `ai/chatgpt/github-account-auth-core`; scope is credential-provider audit/core only while PR #63 owns the onboarding UI.
- Issue #66 has no PR #66; it is an issue. Do not confuse issue numbers with PR numbers.
- Never edit another agent's active branch. Before claiming work, inspect live PRs, branch refs, issue comments and changed-file lists.
- Each task gets one accountable owner, one dedicated branch and one PR. Record exact owned files and avoid overlap.
- If two agents need the same file, split work by interface/module or pause and coordinate explicitly; do not silently race.
- A branch prefix is a useful convention, not a lock. Add a claim comment to the GitHub Issue with agent identity, branch, files, acceptance criteria and timestamp.
- Prefer fewer integrated PRs over overlapping micro-PRs. Close obsolete PRs only after checking with their owner; never close another agent's work silently.

## Attribution and audit trail

- The connected GitHub integration authenticates as the repository owner, so commits appear under `BigD2920`. This cannot truthfully be fixed by changing display names or inventing a co-author.
- Until separate authorized bot accounts or verified noreply identities are configured, each agent must add an explicit `Agent: <name>` line to PR descriptions and activity logs, use a unique branch prefix, and include the agent label in commit messages where practical.
- Preserve the authenticated GitHub actor; distinguish **authenticated committer** from **claimed contributing agent** in reports.

## Task states and evidence

`proposed` → `ready` → `claimed` → `in_progress` → (`blocked` | `review`) → `done`.

- `done` requires acceptance criteria and test evidence; merged alone is not proof of runtime success.
- `blocked` states blocker, owner needed and next action.
- `review` means code is ready for independent review, not merged.
- Record exact test commands, pass/fail/skip, commit SHA and CI URL. Never turn pending checks into success claims.
- When work starts/changes/finishes, update the GitHub Issue, PR, this board and `AI_ACTIVITY_LOG.md` where present.
