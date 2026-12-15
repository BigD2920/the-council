# AI work tracker — live coordination board

**Last reconciled:** 2026-12-15 16:35 UTC  
**Main inspected:** `main` @ `74b6b8f52dbf745c76a7f1b1e6b85e7d7ccd126a`  
**Source of truth:** GitHub Issues, PRs, branch refs and Actions. This table is a timestamped snapshot; check GitHub live before acting.

> **Attribution:** the connected GitHub integration authenticates as `BigD2920`, so commits and PR authors display that account. The “claimed agent” column is inferred from branch prefixes/PR claims and is not separate verified GitHub authorship.

## All open pull requests (18 at inspection, refreshed 16:35 UTC)

| PR | Claimed agent / branch | Base | State | CI on inspected head | Ownership / next action |
|---|---|---|---|---|---|
| [#72](https://github.com/BigD2920/the-council/pull/72) | ChatGPT — `ai/chatgpt/coderabbit-review-config` | main | Open | Samenwerkingsbewaker ✓ on head `992c2f51753ca3502b0e292145e925adefad702f` | YAML syntax parsed locally; CodeRabbit itself not active until owner installs/enables the GitHub App. No independent review yet; do not mark merge-ready. |
| [#73](https://github.com/BigD2920/the-council/pull/73) | Claude — `claude/project-thread-sbk5lf` | main | Open | Samenwerkingsbewaker ✓ on updated head `1ff7121c4e54a42211182c146584136d3a36f66a` | Claude corrected docs/policy to require `ai/council/<task>` and explicitly marked runtime R1 unimplemented. Docs-only; independent review still needed. R1/R2 remain follow-up work. Claims `rules`, `council-self`. |
| [#70](https://github.com/BigD2920/the-council/pull/70) | ChatGPT — `ai/chatgpt/fail-closed-selfwork-consent` | main | Open | Samenwerkingsbewaker ✓ · Windows ✓ · Android ✓ on exact head `6aacf836d51a520b98c0be41eed6bf4950d90758` | Native Tauri confirmation; failures/deny stop before disclosure or execution. No independent review and no packaged Windows runtime smoke test. CI green is not enough: keep open pending independent review + real PC validation. Claims `selfwork`, `collaboration`. |
| [#69](https://github.com/BigD2920/the-council/pull/69) | ChatGPT — `ai/chatgpt/live-work-tracker-refresh` | main | Open | Latest tracker/log commit pushed; new guard run not yet registered at final check (prior head had green guard runs) | Documentation-only. Wait for guard on the final head before considering this PR complete; no app tests required. |
| [#64](https://github.com/BigD2920/the-council/pull/64) | Antigravity — `ai/antigravity/voice-sentence-queue-prefs` | main | Open | Guard ✓ · Windows ✓ · Android ✓ | Reviewed; fix clipboard false-success and perform real Windows/Android audio validation. |
| [#63](https://github.com/BigD2920/the-council/pull/63) | Antigravity — `ai/antigravity/fix-updates-ui-instructions` | main | Open | Guard ✓ · Windows ✓ · Android ✓ | Reviewed; manual PAT onboarding and broad Contents RW permissions conflict with Issue #66. Do not treat as final auth design. |
| [#62](https://github.com/BigD2920/the-council/pull/62) | Antigravity — `ai/antigravity/council-resilient-bench-failover` | main | Open | Guard ✓ · Windows ✓ · Android ✓ | Reviewed; make possible paid Claude-chair fallback explicitly opt-in. |
| [#61](https://github.com/BigD2920/the-council/pull/61) | Antigravity — `ai/antigravity/library-smart-search-citations` | main | Open | Guard ✓ · Windows ✓ · Android ✓ | Reviewed; connect cited snippets to actual Council context path and add read-size limits. |
| [#60](https://github.com/BigD2920/the-council/pull/60) | Antigravity — `ai/antigravity/connections-batch-health` | main | Open | Guard ✓ · Windows ✓ · Android ✓ | Reviewed; batch `cloud_chat` can cost money despite “€0” claim; add free-only/cost safeguards. |
| [#59](https://github.com/BigD2920/the-council/pull/59) | ChatGPT — `ai/chatgpt/android-main-preview-build` | main | Draft | Android ✓ on earlier run; later guard runs ✗ | Debug APK artifact only (14-day retention), not stable signed update. Replace/consolidate with Issues #67/#68. |
| [#36](https://github.com/BigD2920/the-council/pull/36) | ChatGPT — `ai/chatgpt/activity-event-contract` | main | Draft | Guard ✓ · Windows ✓ (older head) | Contract/partial wiring only; end-to-end scheduler/event/UI integration unproven. |
| [#35](https://github.com/BigD2920/the-council/pull/35) | ChatGPT — `ai/chatgpt/agent-security-threat-model` | main | Draft | Guard ✓; no Windows/Android build registered | Threat model is not OS sandboxing; no arbitrary agent execution without real process isolation/tool gateway. |
| [#23](https://github.com/BigD2920/the-council/pull/23) | Fix — `fix/chat-project-queue-isolation` | main | Open | Guard ✓ · Windows ✓ (older head) | Re-check whether fix is still needed on current main; inspect diff before merge. |
| [#16](https://github.com/BigD2920/the-council/pull/16) | Docs — `docs/reconcile-current-state-and-device-sync` | main | Open | No check runs registered | Reconcile with this tracker; likely stale handoff material. |
| [#14](https://github.com/BigD2920/the-council/pull/14) | ChatGPT — `ai/chatgpt/collaboration-first-specialist-system` | feature/complete-council-mvp | Open | No check runs registered | Stacked on non-main base; do not merge to main without ancestry/dependency reconciliation. |
| [#13](https://github.com/BigD2920/the-council/pull/13) | Fix — `fix/release-version-sequence` | claude/project-thread-f0ed3d | Open | Windows/build ✓ (older head) | Stacked on non-main base; verify whether fix already reached main and base remains valid. |
| [#12](https://github.com/BigD2920/the-council/pull/12) | ChatGPT — `ai/chatgpt/collaboration-ranking-safe-updates` | feature/complete-council-mvp | Draft | No check runs registered | Stacked draft; compare with #11/#14 and consolidate if still needed. |
| [#11](https://github.com/BigD2920/the-council/pull/11) | ChatGPT — `ai/chatgpt/peer-review-improvement-workflow` | feature/complete-council-mvp | Draft | Windows/build ✓ (older head) | Stacked draft; consolidate governance docs rather than keep duplicate historical docs. |

CI symbols are only the check-run conclusions observed for the listed head SHA; “older head” means they are not proof for later commits or current main. Green CI does not equal completed review or merge approval.

## Parked dependent branches (closed PRs; branches/commits retained)

| PR | Branch | Reason / reopen condition |
|---|---|---|
| #74 (closed) | `ai/chatgpt/github-account-auth-core` | Issue #66 GitHub App Device Flow implementation preserved. Parked because its claims `updater`/#63, `collaboration`/#70 and `rules`/#73 overlap. Reopen after those areas are free; add all required claims and rerun CI. |
| #75 (closed) | `ai/chatgpt/council-branch-namespace` | R1 code changes preserved; based directly on #70. Reopen after #70 merges, then retarget to main and rerun tests/CI. |

## Active claim snapshot

| Claim | Open PR | Notes |
|---|---|---|
| `selfwork` | #70 | #75 parked until #70 merges. |
| `collaboration` | #70 | Native dialog plugin registration in `lib.rs`. |
| `rules` | #73 | Docs/governance; branch-namespace correction requested; not merge-ready. |
| `council-self` | #73 | Self-work policy docs; branch-namespace/runtime wording correction requested. |
| `updater` | #63 | Manual PAT UI; candidate to close when #74 keyless auth replacement is ready. |
| `council` | #62 | Paid Claude fallback must be opt-in. |
| `providers` | #60 | Cost safeguards required. |
| `library` | #61 | Citation integration and read limits required. |
| `sync` | — | Antigravity branch `ai/antigravity/sync-apps-models-devices` is active but has no open PR. |

## Review issue

- [Issue #71 — Review open PR's – actielijst voor Antigravity](https://github.com/BigD2920/the-council/issues/71) contains the detailed read-only findings for PRs #60–#64 and the active sync branch.

## Antigravity sync branch without a PR

- Branch: `ai/antigravity/sync-apps-models-devices`
- Head: `a912a906742b65ea797d2209b0a1bd3debe2fe50`
- Files: `app/src/sync.js`, `app/tests/sync.test.js`
- State: branch exists; no open PR currently visible.
- Review: good protection against an empty new device erasing the home-PC roster, but union-only merge semantics have no tombstones. Intentional removal can be resurrected; empty model preferences cannot clear old values; `pinned = old || new` prevents unpinning. Add deletion/reset/unpin tests in both sync directions before PR.
- Coordination: Issue #66 auth work must not edit those two files while this branch is active. Separate auth/credential-provider from sync merge semantics.

## Priority work and ownership

| Work | Owner | Location | State / boundary |
|---|---|---|---|
| GitHub account sign-in, no manually pasted PAT, secure device registration | ChatGPT | [Issue #66](https://github.com/BigD2920/the-council/issues/66), branch `ai/chatgpt/github-account-auth-core` (PR #74 parked) | GitHub App Device Flow, expiring OAuth tokens, OS storage, repo access check and UI are preserved on branch; PR closed temporarily due claim conflicts #63/#70/#73. Owner still must create app and set public `GITHUB_APP_CLIENT_ID`. Device registration and sync conflict semantics remain separate work. |
| One approved release/version and feature parity Windows + Android | Owner/platform workstream | [Issue #68](https://github.com/BigD2920/the-council/issues/68) | Open. Debug APK is not a stable release channel. |
| One-time Android install + verified in-app APK updates | Owner/platform workstream | [Issue #67](https://github.com/BigD2920/the-council/issues/67) | Open. Needs persistent owner-controlled signing key and real-device upgrade test. |
| Review open PRs for Antigravity | ChatGPT read-only | [Issue #71](https://github.com/BigD2920/the-council/issues/71) | Reviews posted to #60–#64; sync branch reviewed on #66. Current claim occupancy and merge order added to Issue #71. No Antigravity branch modified. |
| CodeRabbit free PR reviewer | Owner + ChatGPT config PR | Public repo; [CodeRabbit OSS](https://www.coderabbit.ai/oss) | Repo metadata confirms `the-council` is public. Free OSS PR reviews are available after installing CodeRabbit GitHub App and enabling this repo. Config PR [#72](https://github.com/BigD2920/the-council/pull/72) open; owner installation still required. |

## Recent merged work and release

| PR / release | Evidence | Result |
|---|---|---|
| PR #58 | merge commit `21d6c2e6a71b21e5334fb7d247138cb46ddae435` | Native mobile secure-secret-store adapter. This is secure storage, not account login. |
| PR #28 | merge commit `74b6b8f52dbf745c76a7f1b1e6b85e7d7ccd126a` | Proposal-first self-work. Post-merge audit found missing confirmation could fail open; correction is PR #70. |
| Release v0.2.20 | [GitHub Release](https://github.com/BigD2920/the-council/releases/tag/v0.2.20), workflow run [#20](https://github.com/BigD2920/the-council/actions/runs/49579443148) | Windows signed stable release published; NSIS/MSI + signature/checksum assets present. |

## Review process and evidence rules

- Every task: one accountable owner, one branch, one PR; record exact files and acceptance criteria before editing.
- Never edit another agent's active branch. Branch prefix is a claim, not a lock; check live refs and PR changed-file lists.
- Agent authorship must not be misrepresented: GitHub authenticates this connection as `BigD2920`; use explicit `Agent: ChatGPT` / agent label in PR bodies and activity logs.
- `done` requires acceptance criteria + current test evidence; merged alone is not proof of runtime success.
- Record exact command, pass/fail/skip, commit SHA and CI URL. No real-device/PC validation claims without doing them.
- No merges, releases, paid services, secret creation or permission escalation without owner approval.
- Owner merges only after CI is green **and** independent review is complete.
- When work starts/changes/finishes, update this board and append to `AI_ACTIVITY_LOG.md`.

## PRs ready to merge

**None currently confirmed ready to merge.** #70 has green guard/Windows/Android CI but still needs independent review and a real Windows dialog smoke test. #72 has green guard/YAML validation but no independent review and CodeRabbit is not installed. #73's branch-name documentation correction is now committed and its guard is green, but it still needs independent review. The owner alone merges.
