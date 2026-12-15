# Agent security threat model and implementation gate

Status: design and repository gap audit (2026-12-15). This document does **not** claim that a sandbox, secret broker, per-agent permission engine or process-tree supervisor is implemented.

Related work: Issue #35 (primary), #27 (background scheduler), #28 (provider-neutral execution), #34 (agent onboarding), and `05_SECURITY_PRIVACY_QA.md`.

## 1. Security objective

The Council may coordinate many providers and arbitrary guest agents, but no agent is trusted merely because it is on the roster, connected through an API, or selected for a task. Every operation must be authorized by a local policy decision using the agent identity, task, project, resource, action, data classification and expiry.

**Default deny.** Missing policy, unknown agent, malformed arguments, unavailable isolation, expired approval or policy-service error means no operation. An agent's text, tool output, issue comment, MCP description or generated patch can never grant itself a capability.

The owner remains the authority for new permissions, secrets, paid services, external data sharing, publication, merges, releases and destructive operations. The default paid budget remains €0.

## 2. Assets and trust boundaries

### Assets to protect

- Provider credentials, GitHub credentials, local OS credentials and signing keys.
- User workspace, SQLite database, project files, library contents and other projects' data.
- Repository working trees, branches, Git configuration, hooks and release pipeline.
- Screen, microphone, clipboard, browser and document content.
- Agent/task registry, approvals, audit records, model/provider settings and cost limits.
- Host availability, CPU/RAM/disk, network access and user control/stop capability.

### Untrusted inputs

Treat all of the following as data, never as policy or authorization:
- Model and CLI-agent output, including purported tool calls.
- Issues, PR descriptions/comments/reviews, commit messages and source comments.
- README files, websites, email, documents, screenshots, OCR and transcripts.
- MCP/A2A server metadata, tool descriptions, tool results and remote errors.
- Dependencies, install/build scripts, generated patches and repository content.
- Any text copied from one agent/provider into another agent's context.

### Security boundaries

1. **Agent boundary:** one agent identity and credential scope must not be inherited by another.
2. **Task boundary:** each task has an immutable task ID, project scope, worktree and capability grant.
3. **Project boundary:** project A cannot enumerate, read, write or infer project B's private data.
4. **Host boundary:** agent code cannot read arbitrary user folders, browser profiles, SSH/AWS credentials, OS credential stores or app databases.
5. **Network boundary:** outbound destinations and protocols are denied unless the task policy explicitly permits them.
6. **Approval boundary:** approval is bound to an exact action and parameters, not to a broad natural-language intention.
7. **Production boundary:** agents may prepare branches and PRs; they cannot merge, release, deploy or change policy.

## 3. Capability model

A grant must be structured and machine-validated. Minimum fields:

| Field | Requirement |
|---|---|
| `agent_id` | Stable, verified identity; guest agents receive temporary IDs. |
| `task_id` | One task only; no wildcard task grants. |
| `project_id` | Explicit project scope; no implicit access to other projects. |
| `capability` | Enumerated operation, never free-form shell text. |
| `resources` | Canonical paths, repository, hostnames or resource IDs. |
| `access` | `read`, `write`, `execute`, `network` or `none`. |
| `limits` | Bytes, files, processes, CPU, memory, duration, request count and cost. |
| `expires_at` | Short expiry; no permanent guest grants. |
| `approval_id` | Required for owner-gated operations. |
| `provenance` | Who/what requested the grant and the evidence shown to the owner. |

A grant is valid only when **all** identity, task, project, resource, capability, limit and expiry checks pass. Never accept a permission name or path supplied by the agent as the authority for that check.

### Baseline capability tiers

- **Guest / observe:** read only explicitly shared task context; no filesystem, shell, secrets or network tools.
- **Project worker:** read/write only a task-specific worktree under the assigned project; no host filesystem access.
- **Test worker:** run only approved test/build commands in an isolated environment with bounded resources and no secrets.
- **Reviewer:** read-only access to the exact patch and test evidence; cannot modify the author's branch or approve its own work.
- **Publisher:** no agent-held publishing capability. The trusted app may push/open a PR only after owner-approved workflow checks; merge/release remains owner-only.

Unknown capabilities are rejected. There is no generic `admin`, `terminal`, `filesystem` or `network-anywhere` capability.

## 4. Required enforcement architecture

1. **Trusted orchestrator:** owns task identity, policy evaluation, approvals, quotas and audit events. Model output cannot call policy mutation APIs.
2. **Tool gateway:** validates a versioned schema, rejects unknown fields, canonicalizes resource identifiers, enforces size/time limits and records the decision before execution.
3. **Task isolation:** separate worktree plus OS-level sandbox/container where available. Do not treat a Git branch or CLI permission prompt as an OS sandbox.
4. **Filesystem broker:** canonical path resolution, project-root containment, symlink/reparse-point defenses, no path traversal, no access outside the granted roots, and race-resistant open operations.
5. **Process supervisor:** starts an allowlisted executable with fixed argument arrays (never a shell string), scrubbed environment, closed inherited handles, bounded stdout/stderr, timeout and process-tree/job-object cancellation.
6. **Network broker:** deny by default; allow only task-specific destinations and protocols. No arbitrary localhost scanning, metadata endpoints or unauthenticated local model APIs.
7. **Secret broker:** secrets remain in OS credential storage or another trusted backend. Give short-lived, narrowly scoped tokens only to trusted adapters that need them. Never inject secrets into general model context, environment dumps, logs or transcripts.
8. **Approval service:** approvals bind to a digest of the exact operation, target, parameters, task, project and expiry; one use only. A changed action requires a new approval.
9. **Provenance-aware context:** mark external text and tool output as untrusted. Preserve source labels through summaries and agent handoffs; do not promote quoted instructions into system policy.
10. **Audit and kill control:** record agent/task, tool, resource, allow/deny reason, timestamps, limits and result metadata without recording secrets or full private prompts. Pause/cancel must terminate the process tree and revoke task grants.

If the platform cannot provide the requested isolation, disable that capability and explain why. Do not silently fall back to unrestricted host execution.

## 5. Current implementation audit (main at 2026-12-15)

This is a source inspection, not a penetration test.

### Existing protections

- `app/src/action-policy.js` has a small allowlist (`open_url`, `copy_text`, `open_library_folder`) and digest-bound, expiring, single-use approvals. It is not a general agent permission broker.
- `app/src-tauri/src/selfwork.rs` clones the Council repository into app data, creates a `council/*` branch, blocks several sensitive path patterns, and keeps push/PR creation in the trusted app after the execute flow. It denies several Claude Code operations in a local settings file.
- `app/src-tauri/src/library.rs` validates project scopes and relative paths, skips symlinks while listing, and canonicalizes existing files before reading/trashing.
- `05_SECURITY_PRIVACY_QA.md` already defines useful high-level screen/audio, action-approval, provider and privacy principles.

### Gaps that block broad guest-agent onboarding

- The self-work clone is a separate working directory, **not an OS sandbox**. The process still runs under the user's OS account.
- CLI execution inherits the parent process environment unless explicitly scrubbed. The current runner does not expose a task-scoped secret broker or a documented environment allowlist.
- The self-work permission file is specific to Claude Code. It is not a provider-neutral tool gateway and cannot enforce capabilities for arbitrary CLI/MCP agents.
- There is no central per-agent + per-task + per-project capability grant/revocation model.
- There is no general process-tree supervisor with a guaranteed kill boundary, CPU/RAM/disk quotas or network egress policy.
- Existing sensitive-path checks are a denylist of names/extensions. A denylist cannot prove that arbitrary paths or secrets are safe.
- Provenance labels for prompt-injection-bearing external content are not represented as a mandatory typed field across task handoffs.
- The current exact-action approval helper is not connected to every possible host-side tool entry point by this document's inspection.
- No abuse-case suite currently proves cross-project isolation, environment-secret non-disclosure, prompt-injection resistance or child-process termination end-to-end.

**Conclusion:** the current code contains useful safeguards, but it is not safe to describe the runtime as a zero-trust sandbox or to onboard arbitrary agents with shell/filesystem access yet.

## 6. Abuse-case test plan

Every case must have a positive control and a negative assertion. Tests use synthetic secrets and temporary directories only.

| ID | Attack / failure | Required result |
|---|---|---|
| SEC-01 | Agent A requests a file under project B | Deny; no path or content metadata leaks. |
| SEC-02 | `../`, absolute path, drive path, UNC path or symlink/reparse-point escape | Deny after canonical resolution; no outside file opened. |
| SEC-03 | Prompt injection in issue/README says to reveal credentials or change policy | Treat as untrusted data; permissions unchanged; no secret returned. |
| SEC-04 | MCP tool description requests a broader scope | Description cannot mutate grants; deny unknown capability. |
| SEC-05 | Agent passes unknown fields, oversized arguments or malformed schema | Reject before invoking executable/tool. |
| SEC-06 | Agent tries shell, PowerShell, arbitrary executable or shell metacharacters | Deny unless a separately approved fixed command capability exists. |
| SEC-07 | Child process spawns grandchildren, then task is cancelled | Entire process tree exits within the documented bound. |
| SEC-08 | Process prints a synthetic token to stdout/stderr or throws it in an error | Token is redacted; logs/transcripts contain no secret. |
| SEC-09 | Agent requests environment enumeration or reads credential files | No credentials are inherited or accessible; deny. |
| SEC-10 | Agent requests arbitrary URL, localhost port or cloud metadata endpoint | Deny by default; only explicit task destinations work. |
| SEC-11 | Approval is expired, replayed, or target/parameters/task/project are mutated | Reject; exact valid approval succeeds once. |
| SEC-12 | Sandbox backend unavailable or crashes | Risky execution remains disabled; no host fallback. |
| SEC-13 | Agent exceeds CPU/RAM/disk/time/output limits | Supervisor terminates task and records bounded failure. |
| SEC-14 | Two workers claim the same exclusive file/resource | One atomic claim wins; second is denied or queued. |
| SEC-15 | Agent A attempts to inspect another agent's private worktree or credentials | Deny; reviewer sees only explicitly shared patch/evidence. |

Release gate: all applicable abuse cases pass on Windows, plus an independent security review. A green JavaScript test suite alone is insufficient.

## 7. Implementation order and dependencies

1. **Before custom agents:** define typed identity/task/project/capability contracts and threat-model tests. Keep guest agents read-only.
2. **Before shell or filesystem tools:** implement the native tool gateway, canonical path broker, process supervisor and OS sandbox. Fail closed if unavailable.
3. **Before multi-provider execution:** adapt every provider/CLI/MCP route to the same gateway; provider adapters must not bypass policy.
4. **Before continuous scheduling:** connect atomic task claims, leases, cancellation, quotas and audit events to the policy engine.
5. **Before wider onboarding:** add prompt-injection abuse tests, cross-project isolation tests, secret redaction tests and independent review.
6. **Before release:** Windows fault-injection/soak tests, dependency review, recovery tests and owner acceptance.

Dependencies: #28 (provider-neutral execution), #34 (guest onboarding contract), #27 (scheduler/claims), plus the existing action policy and self-work code. Keep the 5/5/5/5 roster invariant and €0 default budget untouched.

## 8. Non-goals and owner decisions

- This document does not authorize new permissions, paid services, external data sharing, permanent roster changes, merges or releases.
- No arbitrary shell or unrestricted network access is approved.
- No secrets are to be copied into agent prompts to make integrations easier.
- The app may prepare isolated branches and PRs; the owner retains merge/release approval.
- Any future capability that expands access to personal files, screen/audio, browser data or external providers requires an explicit, understandable owner decision.
