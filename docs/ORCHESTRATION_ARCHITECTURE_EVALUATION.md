# Orchestration architecture evaluation: LangGraph, durable state and data-driven agent instructions

Status: Proposed architecture evaluation — no runtime migration approved or implemented
Owner decision: Evaluate first; preserve existing behavior and require approval before introducing paid hosting, new data sharing or production changes.
Related work: Issue #39 (global task graph, atomic claims and evidence-based peer review), Issue #20 (live multi-agent coordination), Issue #15 (cross-device workspace and self-improvement), PR #21 (atomic task registry / shared coordination foundation).

## 1. Executive recommendation

Adopt the architectural principles in this document, but do **not** make LangGraph Cloud a mandatory runtime dependency.

Recommended direction:

1. Define a provider-neutral orchestration contract inside The Council.
2. Evaluate LangGraph as an optional orchestration implementation, with self-hosted deployment as the first serious candidate.
3. Keep task ownership, atomic claims, approvals, audit events and durable project state in Council-controlled services/storage. A graph framework may coordinate execution, but must not become the only source of truth.
4. Move agent roles, workflow definitions, retry policies and policy parameters into versioned JSON/YAML files validated against strict schemas.
5. Migrate incrementally behind a feature flag and retain a tested rollback path.

This avoids replacing one tightly coupled implementation with a new vendor lock-in.

## 2. Current repository baseline and known gaps

The existing architecture document already proposes an orchestrator/task queue, policy and approval engine, provider adapters, model registry and audit log. The repository also contains an atomic task-registry direction (Issue #39 / PR #21) and a cross-device sync design.

The current implementation and documentation must be treated carefully:

- The task registry and collaboration UI are coordination foundations; they do not automatically prove that every connected AI provider can be dispatched as an autonomous worker.
- The current self-work executor and provider integrations have documented limitations. Do not describe the product as a fully autonomous multi-provider graph until end-to-end tests prove it.
- Local SQLite persistence is useful for device-local workspace state, but it is not by itself a shared, always-available task backend when the primary PC is offline.
- Existing sync behavior and conflict rules must be inspected before any task-state migration. Do not silently use last-write-wins for ownership, approvals or task transitions.
- Existing user approval, privacy, €0 default budget and 5/5/5/5 roster rules remain authoritative.

Before implementation, contributors must inspect the latest source, PR #21 and all open claims. This document does not authorize edits to another agent's branch or claimed files.

## 3. Orchestration options

### Option A — LangGraph Cloud

Potential strengths:
- Managed graph execution and persistence capabilities can reduce infrastructure work.
- Useful primitives for resumable, stateful workflows and human approval pauses.
- Operational convenience if a managed service is acceptable.

Risks and questions:
- Hosting, execution and persistence costs must be verified against the user's €0 default budget; do not assume a free tier is sufficient or permanent.
- Adds an external operational dependency and potential vendor lock-in.
- Requires a data-processing/privacy review: task prompts, project context, agent outputs, tool results and checkpoints may leave the user's own infrastructure.
- Cloud availability and account limits become part of Council availability.
- Cross-device access still requires a deliberate Council identity, authorization and shared-data design; Cloud does not solve product sync by itself.

Decision: keep as an optional deployment candidate only. Do not select it as the default without a verified cost, privacy, data residency, outage and export/exit assessment.

### Option B — LangGraph self-hosted

Potential strengths:
- Reuses graph, state-transition and checkpoint abstractions while keeping deployment under Council control.
- Can be hosted alongside a Council backend and connected to existing provider adapters.
- Can potentially run locally for development and in a user-controlled server environment for shared availability.

Risks and questions:
- The team must operate, secure, monitor, back up and upgrade the service.
- A server that lives only on the main PC still fails the requirement that tasks remain accessible when that PC is off.
- Database/checkpointer configuration, concurrency semantics, migrations and recovery guarantees must be tested rather than assumed.
- Language/runtime boundary must be evaluated against the current Tauri + React/TypeScript + Rust architecture. Avoid adding a Python service solely because the framework is popular unless its benefits justify the deployment and maintenance cost.

Decision: preferred LangGraph candidate for a controlled proof of concept, subject to language/runtime and operational fit.

### Option C — Council-owned orchestrator

Potential strengths:
- Maximum control over dependencies, data model, deployment, cost and integration with existing Rust/TypeScript code.
- Can directly reuse Council task contracts, atomic claims, approval records and audit events.
- Avoids framework-specific workflow definitions becoming the canonical product model.

Risks:
- Council must implement and maintain scheduling, durable execution, retry/backoff, graph transitions, cancellation, recovery, observability and concurrency correctly.
- Reinventing mature workflow primitives can create reliability defects and slow delivery.
- A home-grown orchestrator must pass the same crash, duplicate-execution and concurrency tests as any framework.

Decision: retain as the fallback and integration boundary, not as an excuse to rebuild every graph primitive from scratch.

### Comparative decision matrix

| Criterion | LangGraph Cloud | LangGraph self-hosted | Council-owned |
|---|---|---|---|
| Operational burden | Lower initially | Medium/high | High engineering burden |
| Infrastructure control | Lower | High | Highest |
| External dependency | High | Framework dependency | Lowest |
| €0 predictability | Must be verified | Depends on hosting | Depends on hosting/operations |
| Tauri/Rust integration | Requires service boundary | Requires service boundary | Can fit existing stack |
| Durable state | Verify plan/config guarantees | Configure and test checkpointer | Must implement and test |
| Vendor/framework portability | Lower | Medium | Highest |
| Recommendation | Optional, not default | Prototype candidate | Keep as stable contract/fallback |

No final framework selection is made by this document.

## 4. Target architecture and responsibilities

Keep a clear boundary between the orchestration engine and Council's authoritative domain services.

### Council-owned domain services

- **Agent Registry:** provider/model identity, capabilities, availability, quota/circuit state and permissions. An agent's declared capability is not proof that the capability works.
- **Task Manager / Task Graph:** task IDs, dependencies, subtasks, priorities, deadlines, risk, acceptance criteria, ownership and lifecycle.
- **Atomic Claim Service:** lease expiry, heartbeat, fencing token and path/module claims. A stale worker must not be able to commit results after its lease has expired.
- **Approval Engine:** exact proposed action, affected files/resources, immutable proposal digest, expiry, user decision and audit record. A model cannot approve its own action.
- **Policy Gateway:** provider permissions, data classification, tool allowlists, cost ceilings and geographic roster invariants. Policy is enforced outside model-generated instructions.
- **Audit/Event Store:** append-only lifecycle and decision events with correlation IDs and evidence references.
- **Artifact/Result Store:** versioned outputs, test evidence, review findings and PR links; secrets and unnecessary raw personal data are excluded.

### Orchestration adapter

Expose a narrow interface so the product can swap an execution engine without rewriting the app:

- create or resume a workflow run;
- submit a typed event/input;
- read current run status and checkpoint metadata;
- request cancellation;
- pause for an owner decision;
- resume only after the approval service records an authorized decision;
- return typed outputs and evidence references.

The adapter must not bypass task claims, provider permissions, approval checks or audit logging.

### Graph execution lifecycle

1. Discover eligible, authorized agents and unclaimed tasks.
2. Validate task schema, budget, sensitivity, deadline and acceptance criteria.
3. Build a dependency graph and detect cycles before dispatch.
4. Atomically claim task and file/path scope.
5. Execute independent, non-conflicting subtasks in parallel.
6. Persist each state transition and checkpoint.
7. Validate outputs against typed schemas and evidence requirements.
8. Run risk-based independent review and required tests.
9. Retry only retryable failures under bounded policies.
10. Pause for owner approval before protected changes, external sharing, paid usage, release or merge.
11. Publish result, PR and handoff; discover the next eligible task without silently expanding permissions.

## 5. Durable state, checkpointing and retry policy

A framework checkpoint is an execution snapshot, not the entire Council database. Store domain state and execution state separately, linked by stable IDs.

Minimum persisted fields:
- workflow_run_id, task_id, parent_task_id and project_id;
- workflow/config/schema version;
- current node/step and typed input/output references;
- agent/provider/model identity and attempt number;
- lease owner, lease expiry, heartbeat and fencing token;
- idempotency key and side-effect status;
- created/updated timestamps and last successful checkpoint;
- cancellation/pause state and approval reference;
- error class, retryability, sanitized diagnostic and next retry time.

Retry requirements:
- bounded attempts, exponential backoff with jitter and maximum elapsed time;
- respect provider Retry-After/rate-limit signals where available;
- distinguish transient network/5xx/429 failures from invalid credentials, policy denials, malformed output and permanent 4xx failures;
- never retry a denied permission or missing owner approval as if it were a transient error;
- enforce per-task and global cost/token/time ceilings;
- circuit-break repeatedly failing providers and expose their status;
- make external side effects idempotent or require reconciliation before retry;
- persist attempt records so restart does not reset retry budgets;
- cancellation and approval waits must survive process restart.

Exactly-once execution must not be promised across arbitrary providers and tools. Use at-least-once delivery with idempotency, fencing and explicit side-effect reconciliation where required.

## 6. Data-driven instructions and configuration

Move mutable role/workflow content out of source-code string literals into version-controlled configuration. Suggested layout:

```text
config/
  schema/
    agent.schema.json
    workflow.schema.json
    retry-policy.schema.json
    policy.schema.json
  agents/
    coordinator.yaml
    researcher.yaml
    developer.yaml
    reviewer.yaml
    tester.yaml
  workflows/
    research-and-synthesis.yaml
    code-change-review.yaml
    bug-fix.yaml
  retry/
    provider-defaults.yaml
  policies/
    approval-rules.yaml
    provider-permissions.yaml
```

Configuration may define:
- role purpose, capabilities and expected output schema;
- allowed workflow nodes and handoff conditions;
- model-selection hints (never hard-coded provider credentials);
- bounded retry parameters and timeouts;
- review requirements and evidence expectations;
- prompt templates and version identifiers.

Configuration must **not** be allowed to:
- grant provider, filesystem, shell, network or secret access;
- override user approval requirements;
- modify the 5/5/5/5 roster invariant;
- increase spending limits or enable paid services;
- disable audit, validation, sandboxing or policy enforcement;
- authorize merge, release or destructive operations.

Validation and loading rules:
1. Validate every file against a pinned JSON Schema before activation.
2. Reject unknown critical fields, invalid enum values, unsafe paths and out-of-range values.
3. Resolve configuration by explicit version; never silently reinterpret an old run using new instructions.
4. Record the exact config version/hash on every task and workflow run.
5. Keep secrets in the existing approved secret store, never in JSON/YAML.
6. Use safe YAML parsing (no arbitrary object construction/tags), size limits and path allowlists.
7. Test malformed, missing, duplicate and incompatible configuration.
8. Stage proposed config changes; require review/owner approval before activating policies that affect permissions, cost or production behavior.
9. Support rollback to the last known-good config bundle.

Prompts are data, but they are still untrusted inputs at runtime. Tool authorization must be enforced by code outside the prompt.

## 7. Cross-device and offline behavior

The main PC must not be the only host for shared long-running tasks. A durable shared backend or user-controlled always-available host is required for work to continue while the PC is off.

Requirements:
- PC, laptop and mobile clients authenticate to the same account/workspace and read the same authoritative task state.
- Local SQLite remains a cache/offline workspace, not a competing authority for shared task ownership.
- Claims, approvals and state transitions use server-side transactions/compare-and-swap or equivalent concurrency control.
- Device reconnect reconciles by event/version, not blind last-write-wins for task ownership or approvals.
- Clients can show cached state while offline and clearly label it stale.
- A device may submit work while offline, but must not assume its claim or approval succeeded until the server confirms it.
- No long-lived provider/GitHub secret is copied to another device through task checkpoints.
- If the shared backend is unavailable, workers pause safely and resume from durable state after recovery.

Hosting and sync costs must be disclosed and approved before deployment. Do not assume LangGraph Cloud automatically provides the complete cross-device Council data plane.

## 8. Security, privacy and governance

- Default deny for tools and provider access; grant narrow, task-scoped capabilities.
- Treat prompts, repository files, model output, webpages and tool results as untrusted data.
- Separate policy evaluation from LLM reasoning and prompt instructions.
- Bind every approval to a canonical digest of the exact action and scope; any material change invalidates approval.
- Never let an agent approve its own production change, merge its PR or deploy.
- Keep audit records for task claims, provider calls, retries, approvals, cancellations and external side effects.
- Redact secrets and minimize personal/project data in logs and external provider payloads.
- Maintain the hard 5 Europe / 5 Asia / 5 Americas / 5 Other regions-Eurasia roster rule.
- Default paid-service budget remains €0; no paid hosting, API, database or framework plan without explicit owner approval.
- Preserve the existing separation between public code repository and strictly private user data repository.

## 9. Incremental migration plan

### Stage 0 — Repository and runtime audit (no behavior change)
- Map existing task registry, scheduler, self-work runner, provider adapters, SQLite workspace persistence and private data sync.
- Identify active PR claims and owners; do not overlap or rebase their branches.
- Document actual dispatch paths, persistence boundaries, retry behavior and known gaps with file/test evidence.
- Produce a dependency and threat-model review.

Exit: reviewed current-state diagram and gap matrix; no claims that unimplemented behavior exists.

### Stage 1 — Contracts and configuration loader
- Define typed task, agent, workflow, event, checkpoint and approval contracts.
- Add JSON Schemas and safe JSON/YAML parsing.
- Add deterministic config version/hash and validation tests.
- Convert one low-risk agent role to config as a vertical slice; compare behavior against the existing implementation.

Exit: invalid config fails closed; old runs retain old config semantics; no permission can be widened by config.

### Stage 2 — Orchestration adapter and proof of concept
- Build a small workflow with plan → specialist task → verifier → owner approval → PR handoff.
- Run the same contract against a Council-owned test executor and a LangGraph self-hosted prototype.
- Measure restart recovery, concurrency, observability, latency, resource use and operational complexity.
- Do not send real personal data or add paid services during evaluation.

Exit: evidence-based framework decision and rollback plan.

### Stage 3 — Durable execution and fault handling
- Persist workflow state, leases, fencing tokens, attempts and checkpoints.
- Add bounded retry/backoff, idempotency and provider circuit breakers.
- Add fault-injection tests for crash, restart, duplicate event, stale worker, network loss and provider quota/error.

Exit: no lost task state, no stale worker can finalize a claimed task, no duplicate protected side effect.

### Stage 4 — Shared backend and device clients
- Make shared task state authoritative on an always-available backend.
- Connect PC/laptop/mobile clients with authenticated subscriptions and safe offline cache.
- Validate simultaneous updates and conflict recovery on at least two real devices.

Exit: work remains observable and resumable when the main PC is shut down.

### Stage 5 — Gradual rollout
- Feature-flag the new executor per workflow.
- Shadow-compare old/new plans and outputs where safe.
- Migrate one workflow at a time; keep rollback to the previous executor.
- Remove old orchestration only after parity, recovery and security acceptance criteria pass.

Exit: owner approves rollout after evidence review.

## 10. Acceptance and test strategy

Required automated tests:
- schema validation: valid, malformed, missing, unknown, oversized and incompatible configs;
- config hash/version pinning and rollback;
- graph cycle detection and deterministic transition validation;
- atomic claim races, lease expiry, heartbeat and fencing-token rejection;
- retries for timeout/429/5xx, permanent 4xx, malformed model output and policy denial;
- restart from every checkpoint and approval pause;
- duplicate event delivery and idempotent side effects;
- cancellation during each workflow phase;
- provider circuit-breaker open/half-open/recovery;
- budget and deadline ceilings under retry storms;
- two devices updating the same task and stale/offline client reconciliation;
- prompt-injection attempts in task context and config values;
- confirmation that agents cannot grant permissions, approve themselves, merge or deploy.

Required integration/end-to-end scenarios:
1. One task is split into two independent subtasks and executed in parallel without overlapping claims.
2. One worker crashes after checkpoint; a successor resumes without losing completed work.
3. Provider returns rate-limit and transient errors; retry respects limits and does not exceed budget.
4. Owner approval pauses the graph; restart preserves the exact pending action; only the owner decision resumes it.
5. Main PC is powered off; laptop/mobile still see shared task status and the backend can continue eligible work.
6. A stale worker attempts to write after lease expiry and is rejected.
7. An untrusted prompt/config attempts to enable shell or secret access and is denied by the policy gateway.
8. Rollback switches a workflow to the previous executor/config without corrupting task records.

Record exact commands, commit SHA, CI run and device/runtime evidence. A green unit test suite alone is not proof of multi-device or 24-hour reliability.

## 11. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Framework lock-in | Council-owned contracts and exportable task/event records |
| Cloud cost surprise | €0 default, explicit cost ceiling and owner approval |
| Main PC outage | Shared always-available backend; local PC is a client/worker |
| Duplicate execution | Idempotency keys, fencing tokens and side-effect reconciliation |
| Stale or unsafe config | Schema validation, signed/versioned bundles, staged activation and rollback |
| Prompt injection | External policy gateway; config cannot grant capabilities |
| Migration breaks existing work | Feature flags, one workflow at a time, parity tests and rollback |
| Multiple agents overwrite work | Atomic claims, file/path ownership, branch/PR rules and independent review |
| False autonomy claims | End-to-end evidence and explicit status for unsupported capabilities |

## 12. Open decisions for the owner

No decision is needed to accept this evaluation document. Before implementation beyond a no-cost prototype, the owner must decide:

1. Which deployment boundary is acceptable: self-hosted backend on a separate always-on host, an existing user-controlled server, or a managed service?
2. Is a Python service acceptable if LangGraph's benefits justify an additional runtime next to Tauri/Rust/TypeScript?
3. What hosting and database costs, if any, may be considered? Default remains €0 until explicitly changed.
4. Which data categories may leave the user's controlled infrastructure, and to which providers/regions?
5. Which workflow should be the first migration pilot? Recommendation: a low-risk research/synthesis workflow, not code execution or updater/self-work.

## 13. Explicit non-goals

This proposal does not:
- install LangGraph or add any runtime dependency;
- provision a cloud account, database or hosting;
- move user data to a new provider;
- change existing provider permissions or paid-service limits;
- replace the existing task registry before compatibility is proven;
- implement autonomous code execution, merge or deployment;
- claim that retries/checkpointing or cross-device task continuity are already working.

## 14. Source documents and related work

- `02_SYSTEM_ARCHITECTURE.md` — current proposed system architecture.
- `AGENTS.md` and `AI_COLLABORATION_PROTOCOL.md` — mandatory contributor, branch, claim and approval rules.
- `PROVIDER_PERMISSIONS_AND_FAILOVER.md` — provider permissions and free-first fallback.
- `docs/COUNCIL_SELF_WORK.md` and `docs/council-selfwork-policy.json` — self-work boundaries.
- Issue #39 — global task graph, atomic claims and evidence-based peer review.
- Issue #20 — live multi-agent work coordination.
- Issue #15 — synchronized workspace and self-improving Council.
- PR #21 — atomic task registry / coordination foundation (inspect current merged/open status before implementation).

---
Prepared by ChatGPT as a repository architecture proposal. Documentation only; implementation and framework selection remain pending review and explicit owner approval.
