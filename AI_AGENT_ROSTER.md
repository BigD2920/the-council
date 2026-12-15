# AI-agent roster and capacity board

Last curated: 2026-12-15. This is a shared, owner-visible roster, not a live vendor quota API.

## How to read status

- **ACTIVE** — the agent has explicitly confirmed it can work now and has a current branch/issue/PR or recent verifiable activity.
- **AVAILABLE / unconfirmed** — installed or connected, but has not confirmed current capacity for this task.
- **RESERVED** — deliberately protected for the owner's work, school and private use. Do not dispatch Council work.
- **EXHAUSTED / cooldown** — owner or provider explicitly reported that its allowance is exhausted. Do not probe by repeatedly submitting tasks.
- **PAUSED / offline** — agent/runtime unavailable, paused or disconnected.
- **UNKNOWN** — no trustworthy current signal. Never present unknown as active.

Quota is provider-specific and often private. Record only owner-reported state, provider-visible usage data, and the time it was checked. Never guess a reset date or attempt to evade quotas with extra accounts.

## Current collaborators

| Agent / provider | Current state | Repository capability evidence | Dispatch policy | Last evidence |
|---|---|---|---|---|
| ChatGPT | ACTIVE in this session | GitHub connector can inspect repo, create branches/commits and PRs | Use for implementation, review and coordination while available | PR #86 and this roster branch; 2026-12-15 |
| Antigravity | AVAILABLE / unconfirmed this session | Previously contributed code on its own GitHub branch; current live capacity not confirmed | Assign non-overlapping tasks only after it confirms availability | Owner previously reported it may hit quota |
| GitHub Copilot | EXHAUSTED / cooldown (owner-reported) | GitHub repository/IDE agent; previous work on task dashboard | Preserve quota; do not dispatch until owner says reset/available | Owner reports roughly monthly cooldown; exact reset unknown |
| Claude | RESERVED | Strong coding/review capability; previously contributed to repository | **Never dispatch automatically**, including fallback, benchmark, review or brainstorming | Owner explicitly reserves it for work, school and private use |
| Cline Cloud | ACTIVE contributor evidence; current capacity unconfirmed | Open PR #87 from `cline-cloud[bot]` demonstrates actual repo-linked PR contribution | Good candidate for independent tests/review; check its current task quota before assigning | PR #87, 2026-12-15 |
| OpenHands | AVAILABLE / unconfirmed | Repository-connected coding agent; exact current workspace and push permission must be verified | Candidate only after it proves branch push + PR access on a small task | No verified current PR in this snapshot |
| Other installed agents | UNKNOWN until registered | Do not infer repo access from an installed desktop app or chat subscription | Add exact product, model, repo permissions, quota status and last successful PR when verified | Owner to identify installed products |

## Required status update from every agent

Before taking a task, post:
- Exact product and model/version (not just "AI").
- Runtime: cloud repo agent, IDE extension, desktop app, CLI or chat-only.
- Can read repo? Can create/push a branch? Can open/update a PR? Can run tests? State each separately.
- Current capacity: active / limited / exhausted / reserved / offline / unknown.
- Evidence URL: current PR, branch, run, or provider usage screen (never include credentials).
- Last checked time (UTC) and next known reset only when provider explicitly shows it.

Update this file and the matching GitHub task/PR whenever status changes. If a provider cannot expose quota, use **unknown**, not an invented percentage. Do not put secrets, private usage screenshots or personal account data in this public repository.

## Work allocation

1. Prefer one accountable owner per task and isolated branches/worktrees.
2. Keep Claude reserved. Do not use it as an automatic fallback.
3. Copilot is in cooldown until the owner confirms availability.
4. Ask Antigravity and Cline Cloud for explicit availability before assigning work.
5. ChatGPT may coordinate while its current session is active; it cannot promise background work after the session ends.
6. If all agents are unavailable, leave a clear queued task and handoff rather than pretending someone is working.

## Continuous-work rule (bounded, honest)

When an agent completes a task, it must not simply say "done" and go idle while useful, unclaimed work remains:
1. Run the required tests and inspect the complete diff, security implications, logs and CI.
2. Update the PR, task tracker, activity log and handoff with exact evidence.
3. Inspect the live open-PR/issue queue and identify the next highest-priority task that has no conflicting file/area claim.
4. If the current runtime still has capacity and the next task is within the owner's approved scope and €0 budget, claim it on a new branch and continue.
5. Repeat until (a) owner approval/decision is required, (b) credentials/permissions/device access are missing, (c) no safe unclaimed task remains, (d) quota/session/runtime ends, or (e) tests expose a blocker requiring owner input.
6. Before stopping for any of those reasons, push a safe checkpoint and publish a precise handoff. Never claim to run forever, bypass quotas, or continue in the background after the host session has ended.

## Mobile / PC sync status

The app's data sync interval is currently 60 seconds when synchronization is enabled and a valid data-repository credential is available. The private workspace data repository is separate from this public code repository. Each device must be authorized and sync enabled; a new main build does not magically authorize another device.

PR #86 is the current GitHub App Device Flow implementation intended to remove manual PAT copy/paste. It is stacked on PR #84 and must not be called ready until its current-head Windows + Android CI passes and real PC↔laptop/Android round-trip tests pass. Do not overwrite or replace the home PC's current main installation as part of this documentation change.

## Candidate intake checklist

A candidate is suitable only if it can:
- Connect directly to the GitHub repository (not merely answer prompts pasted into chat).
- Read files and inspect open issues/PRs.
- Create a dedicated branch and push commits.
- Open a PR and leave a durable handoff.
- Run or trigger tests, and report exact results.
- Operate on a free plan with an explicitly stated limit; no paid trial or surprise billing.
- Respect AGENTS.md, owner-only merge/release, no secrets, and isolated claims.

A product that needs a local CLI/VM/server is not a first-choice candidate for this owner. A free editor extension that still requires a paid model/API key is not a free autonomous collaborator.
