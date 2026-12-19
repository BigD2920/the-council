# The Council — Self-Development Blueprint

Status: proposed roadmap, not a claim that the capabilities already work.
Priority: The Council must become capable of developing its own product. Voicechat is the first flagship programme.

## 1. Destination

The Council is both a user-facing AI workspace and its own engineering organisation. An owner goal such as "improve voicechat" must become a traceable programme:
inspect current code -> define acceptance criteria -> research options -> plan -> assign isolated tasks -> implement -> test -> independent review -> owner approval -> merge/release -> verify installed behavior -> learn from evidence.

External coding assistants (ChatGPT, Kilo, FreeBuf, Claude, etc.) must be distinguished from agents running inside The Council. Never infer local activity from silence or a GitHub branch alone.

## 2. Global systems worth learning from

| System | Borrow | Council application | Caution |
|---|---|---|---|
| OpenHands Agent Server / Agent Canvas | Persistent agent sessions, multiple backends, isolated workspaces, automation and event-driven activity | Provider-neutral coding-agent adapters, isolated task workspaces, durable sessions and activity timeline | Keep ordinary setup simple; do not require users to self-host Docker/VMs |
| LangGraph | Explicit state graphs, durable execution, checkpoints, streaming and human approval gates | Typed, resumable development workflow | Do not add a framework dependency until a small spike proves value in the existing Tauri/JS/Rust stack |
| LiveKit Agents | WebRTC rooms, realtime audio/video/data, sessions, turn detection, interruptions, handoffs | Candidate realtime transport/session layer for voice and later multimodal collaboration | Cloud must remain optional; verify Windows/Android integration and data routing |
| Pipecat | Modular STT/LLM/TTS pipelines, transports and multi-agent handoffs | Candidate provider-swappable voice pipeline | Avoid duplicating orchestration if LiveKit is a better fit |
| LangSmith / OpenTelemetry patterns | Traces, runs, tool events, latency/cost, evals and failure analysis | First-party observability, regression datasets and quality dashboards | No third-party upload of private prompts/transcripts by default |

Research:
- OpenHands: https://github.com/All-Hands-AI/OpenHands
- OpenHands SDK: https://github.com/All-Hands-AI/openhands
- LangGraph: https://docs.langchain.com/oss/javascript/langgraph/overview
- LiveKit Agents: https://docs.livekit.io/agents/
- LiveKit pipelines: https://docs.livekit.io/agents/models/pipelines/
- Pipecat: https://github.com/pipecat-ai/pipecat
- LangSmith observability: https://www.langchain.com/langsmith/observability

These are research references, not approved dependencies or paid services. Verify current license, version, platform support, hosting and cost before adoption.

## 3. P0 — Engineering control plane

This is the foundation. Without it, autonomous self-development is only a prompt queue.

### Canonical task record
Every task must carry: stable ID; goal and acceptance criteria; programme; accountable agent/provider/role; availability evidence; state and phase; heartbeat/checkpoint/last event/next action; branch/base SHA/claimed paths; dependencies/blockers; tests and CI evidence; reviewer and reviewed SHA; PR; merge/release state; post-install verification.

GitHub PRs/issues remain authoritative for code review and merge. The private task registry is coordination metadata. Local events must be buffered and synced safely. A task is not "done" because an agent says so; evidence is required.

### Event-driven activity
Create a versioned allowlisted event schema:
task_created, task_claimed, agent_started, phase_changed, heartbeat, checkpoint_saved, file_claimed, file_released, tool_started, tool_finished, test_started, test_finished, blocker_added, owner_input_requested, handoff_created, commit_pushed, pull_request_opened, review_submitted, task_completed, task_failed, task_cancelled.

Each event: event_id, task_id, agent_id, provider_id, timestamp, sequence, session_id, branch, optional commit SHA, safe summary and evidence links. Never store chain-of-thought, secrets, full private chats or credentials.

The UI must distinguish live, idle, stale, blocked, awaiting owner and finished. Show last verified timestamp and source. A stale heartbeat is not proof of failure. If an external AI cannot emit events, show only verifiable GitHub activity and mark local activity "unknown".

### Durable orchestration
Use a typed state machine:
queued -> preflight -> ready -> claimed -> planning -> implementation -> tests -> independent_review -> owner_approval -> merged -> release_verification -> completed.
Side states: waiting_capacity, blocked_dependency, blocked_owner, retry_wait, cancelled, failed.

Required: persist before/after side effects; idempotency keys; bounded retries; cancellation; safe shutdown; checkpoint/handoff on quota loss; restart recovery; offline event buffer; one active writer per claimed path; reviewers/testers separate from implementer. No auto-merge, permission changes, paid spend or release without owner authorization.

Start with a small internal implementation. Evaluate LangGraph/OpenHands only in a time-boxed spike against security, licensing, runtime footprint, mobile support and operational complexity.

## 4. P1 — Voicechat first flagship programme

Goal: reliable, natural Dutch/Flemish voice conversation on Windows and Android, with interruption, reconnect, provider fallback and transparent permissions.

### V0 — Audit and contract
- Map current voice UI, app/src/voice.js, Rust commands, provider adapters, permissions and tests.
- Separate working behavior, CI evidence and real-device evidence.
- Define latency, turn-taking, interruption, reconnect, battery and privacy requirements.
- Compare cascaded STT -> LLM -> TTS, turn-based speech-to-speech, full-duplex speech-to-speech and hybrid realtime input + controlled TTS.

### V1 — Audio lifecycle
- Device selection, permission lifecycle, mic level, mute/unmute, output selection, audio focus and cleanup.
- Explicit states: idle, requesting_permission, connecting, listening, thinking, speaking, interrupted, reconnecting, failed.
- No microphone activation without visible user action and OS permission.

### V2 — Natural conversation
- Streaming speech recognition/output; Dutch and Flemish-friendly voice options; adjustable speaking speed.
- Reliable voice activity/end-of-turn detection, barge-in, echo handling, silence timeout, push-to-talk and hands-free.
- Stop/interruption must immediately stop queued audio.

### V3 — Provider-neutral runtime
- Separate transport, STT, LLM, TTS and turn-detection interfaces.
- Health checks, capability matrix, provider quota/cost preflight and fallback.
- €0 paid-service default; no paid fallback without explicit approval.
- Secrets in native secure storage; explicit provider consent for audio routing.

### V4 — Council voice roles
- One speaker by default. Optional specialist consultation happens behind the scenes; no cacophony of multiple voices.
- Show which roles contributed and what evidence was checked.
- Independent verifier for factual or action-oriented answers.

### V5 — Real-device quality gate
- Windows + Android tests: permissions, revocation, headsets/Bluetooth, background/foreground, phone-call interruption, network loss/reconnect, long sessions, low battery and app restart.
- Automated state-transition, cancellation, race, duplicate-audio, stale-callback and resource-leak tests.
- Measure p50/p95 time-to-first-audio, end-of-turn latency, interruption latency, failure rate and user correction rate.
- Ship only after both platforms pass agreed thresholds.

### Voice architecture decision
Prototype LiveKit and Pipecat in isolated spikes against the existing stack. Compare self-hosted €0 operation, optional hosted mode, Windows/Android/Tauri integration, WebRTC reconnect, Dutch quality, turn detection, interruption, latency, license, privacy and maintenance. Investigate LiveKit first as realtime transport/session candidate, while retaining cascaded STT/LLM/TTS for provider choice and cost control. Pipecat remains a measured alternative. No final adoption before prototype evidence.

## 5. P2 — Screen sharing and visual context
- Windows capture picker and Android MediaProjection.
- Start/pause/resume/stop/revoke; pause must actually stop capture.
- Visible OS/app indicator; no recording by default.
- Adaptive frame transport, reconnect, OCR/UIA and vision adapters with explicit scope.
- Redact secrets/unrelated windows where possible.
- Test permission denial, app switching, multiple displays, rotation, lock screen, backgrounding, reconnect and revocation.

## 6. P3 — Council as its own product team

All AI members are equal peers; there is no permanent lead, reviewer, tester or architect. Members can take temporary, task-specific hats by agreement, while keeping independent review separate from implementation. One accountable writer owns each scoped task, but authorship does not grant hierarchy or decision authority.

Development loop:
1. Owner goal -> feature brief and acceptance criteria.
2. Inspect code, tests, issues, PRs and decisions.
3. At least two available agents independently assess major architecture choices; unavailable agents are not counted as reviewers.
4. Compare evidence, record dissent and select a design.
5. Split tasks by dependencies and exclusive file claims.
6. Implement in isolated branch/workspace with checkpoints.
7. Test engineer runs focused tests, full suite, platform builds and security checks.
8. Independent reviewer checks exact head SHA.
9. Owner receives one approval packet: risks, evidence, PR links, rollback.
10. After merge, verify actual Windows/Android artifact and installed behavior.

Self-improvement boundaries:
- Council may propose, plan, test and prepare PRs within granted scope.
- It may not rewrite safety rules, approval gates, permissions, roster invariants, data-retention policy, cost ceiling or release authority.
- Every change needs rollback and migration compatibility.
- Security-sensitive changes need independent review and explicit owner approval.
- Measure defect rate, task success, regression rate and time-to-fix; suggestions alone are not self-improvement.

## 7. P4 — Remaining product programmes
1. Mobile parity and reliable PC/laptop/Android sync, offline queue and conflict resolution.
2. Chat: project isolation, search, attachments, streaming, cancellation and context quality.
3. Memory: user-controlled, provenance-aware, editable/exportable/deletable and opt-in.
4. Specialist teams: vision, coding, research, documents and verifier; benchmark against single-agent baseline.
5. Roster: exactly 20 seats and 5/5/5/5 invariant; verified metadata and same-bloc replacement.
6. App Studio: templates, preview, export, tests and secure project workspaces.
7. Observability: run timeline, cost/latency/quality, errors and notifications.

## 8. QA, security and release gates
Every programme needs unit/integration/E2E tests; Windows/Android builds; real-device checks for OS capabilities; privacy and permission review; secret scanning and prompt-injection defense; offline/reconnect/restart/concurrency recovery; accessibility/responsive/performance/battery checks; dependency/license audit; €0 default; rollback and migration test.

Green CI proves only the checks that ran. It does not prove real-device behavior, voice quality, production reliability or successful upgrade of an existing installation.

## 9. Milestones

| Milestone | Deliverable | Exit condition |
|---|---|---|
| M0 Engineering control plane | Task/event model, timeline, claims, heartbeat, checkpoints, restart recovery | Honest activity and recovery/concurrency tests pass |
| M1 Voice MVP | Windows + Android voice, Dutch speech, mute, device selection, interruption | Real-device smoke tests and permission/cancellation tests pass |
| M2 Voice quality | Turn detection, reconnect, fallback, latency metrics and verifier | Measured thresholds met; no unapproved paid route |
| M3 Screen sharing | Safe capture, pause/stop/revoke, visual context | OS indicators and real-device tests pass |
| M4 Self-development loop | Brief -> plan -> tasks -> branches -> tests -> review -> owner approval | One real Council feature built end-to-end through this loop |
| M5 Mobile/sync parity | Offline queue, conflict handling and shared workspaces | PC/laptop/Android round-trip and restart recovery pass |
| M6 Council intelligence | Specialist routing, benchmarks, memory provenance and roster governance | Multi-agent quality beats baseline without unacceptable cost/latency |
| M7 Production readiness | Signed installer, updater, backups, rollback | Clean install, upgrade and rollback verified |

## 10. Immediate execution order
1. Reconcile this plan with current main, open PRs and 04_ROADMAP_PROGRESS.md; respect all existing claims.
2. Audit current voice implementation and tests; deliver file-by-file gap report and platform evidence matrix.
3. Write Voice Architecture Decision Record and LiveKit-vs-Pipecat-vs-current-stack spike plan.
4. Wire existing activity-event draft to the real registry and scheduler; add heartbeat/checkpoint/restart recovery.
5. Start Voice V0/V1 only after checking active claims; split UI, audio lifecycle and provider adapter into non-overlapping tasks.
6. Run independent architecture review; count only actual responses.
7. Deliver the first Windows + Android voice MVP before expanding scope.

## 11. Definition of real self-development
The goal is reached only when the owner can say "improve voicechat" and The Council can inspect its source/runtime, produce a grounded plan, dispatch authorized agents with honest live status, prevent conflicting edits, recover from quota/app/network loss, produce tested PRs, obtain independent review on the exact commit, present a safe approval packet and verify the installed result after owner merge/release. Until then, describe the capability as partial.
