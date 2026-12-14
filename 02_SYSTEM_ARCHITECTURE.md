# System architecture
Status: Proposed | Version 0.2.0

## Architecture
Windows desktop (Tauri 2 + React/TypeScript)
  ├─ Main dashboard
  ├─ Separate always-on-top companion webview
  └─ Local native agent (Rust)
       ├─ Windows.Graphics.Capture
       ├─ UI Automation
       ├─ OCR and frame change detection
       ├─ tray and global shortcuts
       ├─ local secret access
       └─ approval-gated action executor
             │ TLS / WebRTC / WebSocket
             ▼
Backend
  ├─ Authentication/session service
  ├─ Orchestrator and task queue
  ├─ Policy/approval engine
  ├─ Provider adapters
  ├─ Model registry and candidate observatory
  ├─ Geographic roster allocator (hard 5/5/5/5 invariant)
  ├─ Benchmark and replacement evaluator
  ├─ Council Improvement Board
  ├─ Usage/cost meter
  ├─ Audit log
  └─ Optimization sandbox
       ├─ Voice providers
       ├─ Vision providers
       ├─ Coding/research/document providers
       └─ 20 active Council seats + candidate pool

## Desktop recommendation
Use Tauri 2 with a separate webview window for the companion. Tauri documents an always-on-top window API, global-shortcut plugin, transparent/custom window chrome and window sizing. The native Rust boundary handles Windows-specific capture and permission-sensitive operations.

Always-on-top is not a guarantee above secure desktop, exclusive fullscreen, protected content or every game overlay. Validate borderless/windowed use and multi-monitor behavior.

## Screen pipeline
1. User chooses a display/window using Windows.Graphics.Capture system picker.
2. Capture locally; show persistent OS/app indicator.
3. Read foreground app/window metadata.
4. Query Windows UI Automation for accessible control roles/names/values/bounds.
5. OCR text that UIA does not expose.
6. Detect meaningful screen changes.
7. Redact sensitive regions where feasible.
8. Send only required crops and structured context to approved provider(s).
9. Do not retain raw frames by default.

Screen content is untrusted data. Prompt injection in webpages/documents cannot change Council policy or authorize actions.

## Voice pipeline
- One active realtime speaker.
- Provider-neutral adapter.
- Backend creates short-lived credentials; never ship long-lived API keys in desktop JS.
- Secondary models can review transcript/context silently.
- Support interruption, mute, device selection, reconnect and graceful close.
- Never have multiple models speak simultaneously.

## Orchestrator
Classify intent and sensitivity → enforce provider permissions → choose smallest sufficient model set → run specialists in parallel if useful → validate typed results → verify important claims → synthesize one response → log cost/latency/errors.

## Roster governance service
- Store exactly 20 active seat records partitioned into four fixed blocs of five.
- Enforce geographic bloc membership at nomination and activation; no cross-bloc substitution.
- Keep an unlimited candidate observatory separate from active seats.
- Track provider HQ, model origin, ownership/control, processing region, API entity, terms, legal availability and evidence separately.
- Apply configurable provider-family and country concentration constraints; show US/Israel concentration transparently.
- User can choose a candidate for a seat, pin/lock it, veto candidates/providers, and approve/reject/defer replacement proposals.
- A seat remains vacant rather than being filled from the wrong bloc when no candidate passes required gates.
- New candidates are benchmarked against the incumbent on the same versioned suite.
- A replacement proposal includes quality delta, confidence/repeatability, cost, latency, privacy, region, provider concentration and rollback.
- No model can change the roster, permissions or data-sharing policy by itself.

## Council Improvement Board
All 20 active seats may participate in scheduled improvement cycles using permitted aggregate metrics and explicitly approved test data. They independently propose, critique and test changes to prompts, routing, benchmarks, UI, reliability, privacy and security. Proposals go to a shared board with evidence, affected components, cost, risk, tests and rollback. Agents may prepare isolated branches/PRs when enabled; they cannot merge their own work, push directly to protected main or deploy. User approval remains mandatory for production changes, paid services and new external data sharing.

## Core contracts
CouncilTask: taskId, sessionId, taskType, sensitivity, objective, contextRefs, expectedSchema, maxCost, deadlineMs, requiresUserApproval.
SpecialistResult: taskId, providerId, modelId, status, summary, findings[{claim,evidenceRefs,confidence,caveats}], estimatedCost, latencyMs.
CouncilSeat: seatId, geographicBloc, providerId, modelId, modelVersion, originEvidence, providerGroup, status, pinnedByUser, lastBenchmarkId.
CandidateModel: candidateId, providerId, modelId, version, geographicBloc, originEvidence, apiStatus, legalStatus, dataTerms, benchmarkStatus.
ReplacementProposal: seatId, incumbentId, challengerId, benchmarkDelta, costDelta, privacyImpact, geographicImpact, rationale, rollbackPlan, approvalStatus.

## Roundtable protocol
Independent first pass → critique → revision → advisory vote → chair synthesis → targeted verification. Preserve minority reports. Vote count is not truth.

## Storage
Local SQLite: preferences, cache, offline queue, device state.
Windows Credential Manager: local secrets where appropriate.
Backend PostgreSQL: sessions, task metadata, model registry, candidate observatory, seats, benchmarks, proposals, approvals, audit.
Object storage only for user-approved retained artifacts. Add Redis/queue only when real concurrency warrants it.

## API boundary proposal
POST /sessions
POST /voice/sessions
POST /screen/sessions
POST /tasks
GET /tasks/{id}
POST /approvals
POST /approvals/{id}/decision
GET /models
GET /models/candidates
GET /council/seats
POST /council/seats/{id}/pin
POST /council/seats/{id}/nominate
GET /council/replacements
POST /council/replacements/{id}/decision
GET /benchmarks
POST /roundtables
GET /roundtables/{id}
GET /improvement/proposals
POST /improvement/proposals/{id}/decision

All endpoints require auth, authorization, input validation, rate limits and audit logging.
