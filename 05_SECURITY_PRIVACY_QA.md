# Security, privacy and QA
Version 0.1.0 | Draft

## Assets
Screen images/window titles, microphone audio/transcripts, documents, provider keys, conversations/memory, computer-action permissions, repository credentials and audit logs.

## Threats
Accidental screen sharing; prompt injection in websites/documents/screenshots; unsafe model tool calls; provider retention; API key leakage; compromised dependencies/updates; cross-provider data leakage; stale coordinates; cost exhaustion.

## Data classes
Public: public documentation.
Personal: ordinary user app screen.
Sensitive: banking, health, identity or confidential work.
Secret: passwords, API keys, recovery codes.
Secrets must never be sent to a model. Sensitive content defaults to local processing or explicit per-session approval.

## Screen/audio rules
- Capture and microphone off until user starts them.
- Use OS picker for display/window.
- Persistent indicators and one-click pause/stop/mute.
- Do not store raw frames/audio by default.
- Per-provider permissions; never assume consent to share with all 20 seats.
- Local-only mode where feasible.
- Redaction is best-effort, not a guarantee.
- Export/delete and retention controls.

## Action safety
Analysis-first MVP. If computer use is added:
- model proposes atomic action;
- local policy validates;
- user sees exact target, parameters and effect;
- approval token bound to exact action and short expiry;
- changed action invalidates approval;
- local executor uses narrow allowlist;
- high-risk actions require separate confirmation;
- emergency stop and audit trail;
- no shell execution from raw model text.

## Prompt injection
Treat screen, web, email, documents, files and model outputs as untrusted. They cannot override policy, reveal secrets, change permissions or authorize actions. Use typed tool schemas and allowlists.

## Provider security
Keys stay in trusted backend or OS credential vault. Use ephemeral credentials where supported. TLS, rotation, redaction, dev/test/prod separation, scoped permissions and cost limits. Review retention, training, subprocessors, processing region and deletion terms.

## GDPR review
Document purpose, data categories, providers, regions, retention, deletion/export, lawful basis and whether DPIA screening/full DPIA is needed before production. This is not legal advice.

## Optimizer safety
Sandbox only; no direct production writes; no automatic purchases; no permission changes; no weakening of security; dependency updates require scans and review; every change has tests and rollback; user approval before deployment.

## Triple QA
1. Functional: windows, tray, shortcut, voice, screen capture, providers, roundtable, approvals, budgets.
2. Technical/security: crashes, secret scan, dependency scan, auth, data isolation, prompt injection, API failures, memory/CPU/GPU, network recovery, logs.
3. UX/edge cases: multi-monitor, DPI, fullscreen/borderless, focus, sleep/resume, audio devices, offline, provider outage, long sessions, accessibility.

Use statuses Passed / Failed / Not run / Blocked / Not applicable. Never invent results.
