# System architecture
Status: Proposed | Version 0.1.0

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
  ├─ Model registry and benchmarks
  ├─ Usage/cost meter
  ├─ Audit log
  └─ Optimization sandbox
       ├─ Voice providers
       ├─ Vision providers
       ├─ Coding/research/document providers
       └─ Roundtable members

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

## Core contracts
CouncilTask: taskId, sessionId, taskType, sensitivity, objective, contextRefs, expectedSchema, maxCost, deadlineMs, requiresUserApproval.
SpecialistResult: taskId, providerId, modelId, status, summary, findings[{claim,evidenceRefs,confidence,caveats}], estimatedCost, latencyMs.

## Roundtable protocol
Independent first pass → critique → revision → advisory vote → chair synthesis → targeted verification. Preserve minority reports. Vote count is not truth.

## Storage
Local SQLite: preferences, cache, offline queue, device state.
Windows Credential Manager: local secrets where appropriate.
Backend PostgreSQL: sessions, task metadata, model registry, approvals, audit, optimization proposals.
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
GET /benchmarks
POST /roundtables
GET /roundtables/{id}
POST /optimization/proposals
POST /optimization/proposals/{id}/decision

All endpoints require auth, authorization, input validation, rate limits and audit logging.
