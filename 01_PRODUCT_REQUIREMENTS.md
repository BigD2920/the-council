# Product requirements
Status: Draft for approval | Version 0.1.0

## Main interface
- Home: current session, tasks, provider status, usage and quick actions.
- Companion: compact floating window, always-on-top toggle, drag/resize, collapse/expand, hide/restore, tray, configurable global shortcut, text entry, push-to-talk, mute, screen share/pause/stop, open full dashboard.
- Voice: Dutch by default, interruption/barge-in, device selection, mute, reconnect, transcript; one active speaking model.
- Screen: explicit user start, monitor/window picker, persistent capture indicator, pause/resume/stop, configurable sampling, change detection, UI Automation + OCR + vision, no default raw-media retention.
- Roundtable: 20-seat directory, provider/model/capabilities/region/cost/status, independent first pass, critique, revision, vote, chair synthesis and minority report.
- Optimizer: metrics, model discovery, benchmark results, proposed prompt/routing/UX/performance/security improvements, sandbox and approval flow.
- Settings: providers, per-provider data permissions, cost ceilings, retention, memory, export/delete, approvals and emergency stop.

## User journeys
### Live screen help
1. User activates Share Screen and chooses a display/window.
2. OS capture picker starts capture.
3. Companion shows capture state.
4. Local agent captures frames and relevant UIA metadata.
5. Change detector sends only useful crops/context to selected vision models.
6. User asks by voice or text.
7. Council answers; no click/type action occurs automatically.
8. User pauses/stops at any time.

### Computer action
1. Model proposes one atomic action.
2. Policy engine validates target, parameters and risk.
3. User sees exact action and expected effect.
4. User approves or rejects.
5. Approval token is bound to that exact action and expires.
6. Local executor runs only the approved action.
7. Result is verified and logged. Changed action requires new approval.

### Roundtable
1. Chair defines question and criteria.
2. Privacy filter minimizes the brief.
3. Members answer independently.
4. Members critique claims.
5. Members revise/defend.
6. Members vote with evidence.
7. Chair synthesizes agreement, dissent and unknowns.
8. Verifier checks high-impact claims.

## Non-functional requirements
- UI remains responsive while models run.
- Provider timeout must not freeze app or voice.
- Per-task and monthly cost budgets.
- Authentication, least privilege and secure secrets.
- Clear capture/microphone state.
- Data export/deletion and retention controls.
- Keyboard accessibility and multi-monitor/DPI support.
- Traceable task, provider, latency, cost and approval logs.

## Out of scope for MVP
- Unrestricted autonomous computer control.
- Continuous recording without user action.
- Self-editing production code.
- Guaranteed overlay above secure desktop or exclusive fullscreen.
- All 20 models on every query.
- Automatic purchase or subscription creation.
