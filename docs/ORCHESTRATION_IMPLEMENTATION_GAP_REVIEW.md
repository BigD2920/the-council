# Second-pass implementation review: orchestration readiness and reliability gaps

**Status:** Static source review; findings for follow-up, not a runtime certification.
**Audit baseline:** `main` at `671815117e8e9c091790f3f703f917d67fa18fe4` (2026-12-16).
**Related proposal:** `docs/ORCHESTRATION_ARCHITECTURE_EVALUATION.md` (PR #98).
**Existing broad audit:** `docs/PROJECT_CODE_AUDIT_2026-12-16.md` (PR #97).
**Scope:** task execution, orchestration, state durability, retries, sync conflict handling and instruction/configuration layout.

## Executive summary

The repository has useful building blocks: a GitHub-SHA compare-and-swap task registry, local SQLite revision checks, per-device sync snapshots, WIP branch/PR checkpoints and an exact-action approval broker. These are valuable foundations.

However, the current product is **not yet a durable, distributed multi-agent orchestrator**. The current task registry coordinates claims; the self-work runner launches local CLI processes; the shared sync service stores device snapshots. These are distinct mechanisms and do not yet provide a single durable workflow engine that can continue executing after the machine hosting the local worker is shut down.

This review intentionally does not repeat AUD-001 through AUD-008 from PR #97. AUD-006 already covers self-reported task identity and missing claim expiry; AUD-003 covers subprocess pipe/deadlock risks. The findings below focus on additional orchestration design gaps and integration behavior.

## Findings

### ORCH-101 — High: task coordination records are not durable workflow-run state

**Evidence**
- `app/src-tauri/src/task_registry.rs`: `TaskRecord` stores task identity, declared agent/provider, title, branch, PR URL, status, claimed paths, dependencies, blockers, next action and timestamps. It has no workflow-run ID, node/step ID, attempt history, typed node inputs/outputs, checkpoint reference, idempotency key, retry schedule, cancellation token or approval reference.
- `task_registry_claim` / `task_registry_update` persist the task record as a single JSON registry object. The registry is explicitly described as coordination metadata, not agent authentication.
- `app/src/selfwork-ui.js`: the execution queue is represented by `data.selfTasks` and UI states such as `nieuw`, `plannen`, `wacht`, `goedgekeurd`, `bezig`, `overdracht`, `fout` and `klaar`.

**Impact**
The registry can tell collaborators who says they own a task and which paths are claimed, but it cannot reconstruct a multi-step workflow's exact execution state after a process restart. A status label and a WIP branch are not equivalent to a durable graph checkpoint. There is no single persisted record connecting workflow run → node → attempt → output/evidence → approval → next node.

**Recommendation**
Introduce a versioned workflow-run record separate from the task-claim record. Persist node transitions and typed artifact references, attempt counters, retry eligibility, cancellation/pause state, config version/hash and approval references. Keep the existing task registry as the ownership/claim service or migrate it behind a compatibility adapter; do not make a graph framework's internal checkpoint the only source of truth.

**Acceptance tests**
- Kill/restart the app after every workflow node and resume from the last committed node without repeating completed side effects.
- Deliver the same event twice and prove idempotent transition handling.
- Prove a stale worker cannot finalize a run after ownership has moved.

### ORCH-102 — High: execution is tied to a running local device, not an always-available worker

**Evidence**
- `app/src-tauri/src/selfwork.rs`: the app resolves a local repository clone and starts the selected local coding CLI through `Command::spawn` in `run_agent_process`.
- `app/src/selfwork-ui.js`: `processTasks` is an in-app loop that selects the next task and invokes Tauri commands such as `self_status`, `self_prepare` and `self_work`.
- `app/src-tauri/src/sync.rs`: `sync_pull` and `sync_push` read/write per-device snapshots in the private data repository. They do not dispatch or execute tasks.

**Impact**
The app can sync task metadata and checkpoints to another device, but this is not remote execution. If the PC running the local CLI is powered off, that local process stops; another device can see the saved state but cannot continue that same local worker unless it independently has the repository, tools, credentials and a compatible execution path. The current sync layer does not supply an always-on worker.

**Recommendation**
Treat execution workers and sync clients as separate roles. Add a worker registration/heartbeat protocol and an execution backend that can run independently of the home PC. A self-hosted worker on an always-on user-controlled host is a possible first deployment; managed hosting remains optional and requires owner approval. If no worker is online, show the task as queued/paused rather than implying it is still running.

**Acceptance tests**
- Shut down the main PC while a task is queued; another device still sees authoritative state.
- Resume on a separately registered worker without copying long-lived credentials into task snapshots.
- Demonstrate backend recovery after worker loss and server restart.

### ORCH-103 — High: retry behavior is fragmented and not governed by one persisted policy

**Evidence**
- `app/src-tauri/src/providers.rs`: `cloud_chat` sends one HTTP request and returns an error for non-success responses; there is no bounded retry loop or persisted attempt record in this call path.
- `app/src/selfwork-ui.js`: usage-limit auto-resume is an optional UI preference with cooldown and a maximum retry count. It applies to a particular self-work interruption path, not to all graph nodes/provider requests.
- The self-work queue stores some retry-related fields on the local task object, but the shared task registry does not persist retry policy or attempt history.

**Impact**
Different execution paths have different failure behavior. A transient provider timeout/rate limit can fail a request immediately, while selected self-work usage-limit failures may enter a cooldown path. There is no common policy that distinguishes transient errors from permanent errors, respects provider Retry-After, enforces an end-to-end attempt/time/cost budget, or survives a process restart as a durable retry schedule.

**Recommendation**
Create a shared, versioned retry-policy contract and classify errors explicitly: transient network/5xx/429, permanent authentication/permission/validation errors, malformed output, cancellation and approval-required. Persist attempt number, error class, next retry time and budget consumption. Never retry permission denials or approval waits. Use idempotency/reconciliation before retrying external side effects.

**Acceptance tests**
- 429 with Retry-After, 5xx, timeout, invalid key, invalid model, malformed output and user cancellation each produce the intended distinct outcome.
- Restart during cooldown and prove the retry budget and next retry time are preserved.
- A retry storm cannot exceed task/global attempt, elapsed-time or cost ceilings.

### ORCH-104 — Medium: same-device snapshot writes fail safely on concurrent updates but have no conflict retry/reconciliation

**Evidence**
- `app/src-tauri/src/sync.rs`, `sync_push`: reads the current file SHA, then performs a contents API PUT using that SHA. Any non-success response is returned as an error; unlike the task registry, this function has no bounded read/compare/retry loop.
- The sync design uses one file per device ID. This prevents different devices from writing the same file, but two windows/processes sharing one device ID can still race on that same file.

**Impact**
A concurrent update to the same device snapshot can cause one push to fail with a stale-SHA conflict. The code does not silently overwrite the newer snapshot (good), but the failed update depends on a later sync trigger and fresh merge/push to recover. This is a reliability gap, not evidence that the current code silently loses the remote version.

**Recommendation**
Add bounded conflict handling: re-pull the latest snapshot, merge using the domain merge rules, then retry with the new SHA. Keep retries bounded and surface a persistent conflict if the merge is ambiguous. Consider a per-device single-writer queue/lock within the app to avoid races between windows.

**Acceptance tests**
- Two simultaneous writes from the same device ID: both logical changes survive after merge/retry.
- A 409/422 stale-SHA response triggers a fresh read and bounded retry, not an infinite loop.
- A genuine malformed or permission error is surfaced and not retried as a conflict.

### ORCH-105 — Medium: self-work task sync uses status rank rather than a versioned state transition

**Evidence**
- `app/src/sync.js`, `mergeSelfTasks`: duplicate task IDs are resolved using a fixed `TASK_RANK` map (`nieuw` through `gestopt`); the higher-ranked status wins, with snapshot order used for ties.
- The same function merges fields such as plan, output, agent and checkpoint branch from the selected winner.
- Task states include recovery, retry and handoff states; these are not a simple irreversible linear progression.

**Impact**
A numeric rank cannot express causality. A deliberately reopened/retried task or a newer recovery transition can lose to an older snapshot whose state happens to have a higher rank. Conversely, equal-ranked states depend on snapshot ordering. This can make two devices disagree about the authoritative current task state even though each snapshot is valid.

**Recommendation**
Give each task a monotonic revision or event sequence and record the transition actor/time. Merge by causal revision/event identity, not by a hand-authored severity rank. Define allowed transitions centrally (including retry/reopen/cancel/handoff) and reject invalid transitions. Preserve independent artifacts/checkpoints separately from the chosen current state.

**Acceptance tests**
- Older `klaar` snapshot versus newer explicit reopen/retry.
- Older `gestopt` snapshot versus a later owner-approved restart.
- Concurrent handoff and completion from two devices.
- Equal wall-clock timestamps and clock skew.

### ORCH-106 — Medium: role prompts and execution instructions remain hardcoded across Rust and JavaScript

**Evidence**
- `app/src-tauri/src/selfwork.rs`: `cloud_plan_system_prompt()` and `cloud_edit_system_prompt()` return fixed prompt strings.
- `app/src/selfwork-ui.js`: `SELF_IMPROVEMENT_TASK`, `planPrompt` and `runPrompt` are template/string constants.
- `app/src-tauri/src/providers.rs`: provider catalog and allowed CLI list are compiled constants.

**Impact**
Instructions and capabilities are distributed across multiple source files and runtime layers. Adding an agent role or changing a workflow requires code edits and a rebuild; it is difficult to version a prompt/config bundle with an in-flight task or to compare behavior between versions. This directly motivates the JSON/YAML proposal, but moving strings alone would not create an orchestrator.

**Recommendation**
Move mutable role/workflow/prompt definitions into versioned config files with strict JSON Schema validation and deterministic hashes. Keep capability enforcement, path allowlists, tool permissions, privacy and approval rules in trusted code/policy services; configuration must not grant permissions or loosen safety constraints. Pin the config version/hash to every run.

**Acceptance tests**
- Malformed, missing, oversized, unknown-field and unsafe config fails closed.
- Existing runs continue using the exact config version/hash with which they started.
- Config changes cannot enable a provider, tool, path, paid service or merge permission.

## Positive controls worth preserving

- `task_registry.rs` uses GitHub Contents API SHA compare-and-swap and bounded retries for registry writes; this is a useful concurrency primitive, although it is not agent authentication or workflow execution.
- `lib.rs` uses SQLite transactions and revision checks to reject stale local workspace writes.
- `sync.rs` keeps device snapshots separate and validates device IDs and JSON payloads.
- `selfwork.rs` has WIP branch/commit/Draft PR handoff mechanisms for interrupted local work.
- `action-policy.js` contains a tested exact-action approval helper (digest, expiry and single-use semantics), but the main app entry point and reviewed chat/companion/screen execution modules do not import or call it. Treat it as an unintegrated control until a production call path is demonstrated.

Do not remove these controls during a framework migration; adapt them behind explicit contracts and regression tests.

## Relationship to PR #97 and implementation ownership

- PR #97 already documents AUD-001 through AUD-008. This file is a complementary orchestration-focused pass, not a replacement or duplicate of that report.
- AUD-003 (subprocess pipe handling) and AUD-006 (self-reported identity / missing lease expiry) are intentionally not duplicated here.
- Existing open PRs own several relevant areas, including `selfwork`, `sync`, `updater`, `providers` and `collaboration`. Do not edit those claimed files from this documentation task. Re-check live claims before creating any implementation PR.
- PR #82 and other in-flight self-work changes must be reviewed/merged in their intended order before implementation conclusions are applied to the latest code.

## Validation limits

- Method: static inspection of GitHub source files on the stated `main` SHA.
- Local JavaScript tests: not run in this session.
- Rust tests/build: not run in this session.
- Windows/WebView2 and Android device tests: not run.
- Live provider retry/failover behavior: not exercised.
- This is not a security certification or proof of production behavior.

## Recommended implementation order

1. ORCH-101: define typed workflow-run/event/checkpoint contracts while preserving the existing task registry.
2. ORCH-102: prove a worker can continue independently of the main PC.
3. ORCH-103: unify persisted retry and idempotency semantics.
4. ORCH-104 / ORCH-105: harden sync conflict recovery and task-state causality.
5. ORCH-106: introduce validated, versioned data-driven instructions.
6. ORCH-107: wire exact-action approval into the real model-action execution gateway before enabling model-triggered computer actions.
7. Only then compare the existing executor against a self-hosted LangGraph proof of concept using the same contracts.

**No runtime changes are authorized by this review.** Framework selection, hosting, new data sharing and production migration remain owner decisions.


### ORCH-107 — High: exact-action approval helper is tested but not wired into the reviewed application execution path

**Evidence**
- `app/src/action-policy.js` implements `proposeAction`, `decideAction` and `verifyAndConsumeApproval`, including action allowlisting, digest binding, expiry and single-use consumption.
- `app/tests/action-policy.test.js` tests those helper functions in isolation.
- The reviewed `app/src/main.js` import list has no import from `action-policy.js`; the app entry point's external-link click handler invokes `open_external` directly.
- The reviewed `chat-ux.js`, `companion.js`, `screen.js`, `chat-queue.js` and `project-chat.js` contain no references to the helper API. No production call site was found in the execution surfaces inspected for this pass.

**Impact**
The unit tests prove the helper behaves as tested; they do not prove that model-proposed actions in the running app are routed through it. The module may be an intentionally staged foundation, but it must not be described as an active enforcement boundary until a real execution path calls it and the action is blocked when approval is absent, expired, changed or replayed.

**Recommendation**
Before enabling model-triggered computer actions, introduce one narrow action-execution gateway. Every model-originated action must be normalized, allowlisted, presented to the owner, approved against the exact canonical action digest, and consumed atomically immediately before execution. Keep direct user-click navigation distinct from model-originated actions. Do not rely on UI-only state as the sole authority for protected actions; the trusted execution boundary must verify the approval.

**Acceptance tests**
- A model-proposed action cannot execute without an owner decision.
- Changed target/parameters invalidate the approval.
- Expired and replayed approvals are rejected at the execution gateway.
- Direct user navigation still works without an unnecessary second approval.
- Tests invoke the same gateway used by production code, not only helper functions in isolation.
