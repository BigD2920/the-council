# Product requirements
Status: Draft for approval | Version 0.1.0

## Main interface
- Home: current session, tasks, provider status, cost/latency/errors metrics, usage and quick actions.
- Chat: project-scoped chat with safe Markdown/tables, `Enter` to send (`Shift+Enter` newline), direct screenshot upload / `Ctrl+V` clipboard paste / drag-and-drop (routed to Top-3 Vision specialists without default disk retention), selectable Council-ronde or Top-3 specialist teams, and a **non-interrupting message queue** (`Berichten in wachtrij`) with preserved draft/cursor while The Council works (prioritize, edit, delete, auto-send when done).
- Companion: compact floating window, always-on-top toggle, drag/resize, collapse/expand, hide/restore, tray, configurable global shortcut (`Ctrl+Alt+C`), `Enter`-to-send text entry, non-interrupting message queue, team selector, open full dashboard.
- Voice: Dutch by default, interruption/barge-in, device selection, mute, reconnect, transcript; **Top-3 Voicechat specialist team** collaborating behind the scenes (independent answers → peer error-checking → improved answer) while **one active speaking voice** delivers the verified result.
- Screen: explicit user start, monitor/window picker, persistent capture indicator, pause/resume/stop, best-effort redaction, change detection, **Top-3 Screen Share / Vision specialist team** analyzing frames independently, checking each other for errors/hallucinations, and synthesizing an improved answer; no default raw-media retention.
- Roundtable & Recruitment: 20-seat fixed 5/5/5/5 directory + clickable Top-3 specialist team manager (`Council-leden`, `Kandidaten` Observatory, `AI-verbindingen`), independent first pass, peer error-checking critique, revision/improved synthesis, chair synthesis and minority report.
- Optimizer: metrics, model discovery, versioned synthetic benchmark suite with prompt-injection safety gate, proposed prompt/routing/UX/performance/security improvements, and owner approval flow.
- Settings: providers, per-provider data permissions, cost ceilings (€0 default), retention, memory, export/delete, privacy wipes, approvals and emergency stop.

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
