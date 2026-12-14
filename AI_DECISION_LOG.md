# AI decision log

Record durable project decisions, not every discussion. Each entry must identify whether it is user-approved, a proposal, or a technical observation.

## Decision record format
- ID:
- Date:
- Status: user-approved | proposed | observation | superseded
- Context:
- Decision / proposal:
- Alternatives:
- Consequences:
- Approver:
- Related issue / PR / commit:

## Current durable constraints
- DEC-001 — Status: user-approved. The Council is a standalone project and must not be coupled to JobHunter.
- DEC-002 — Status: user-approved. AI roster must preserve exactly 5 Europe / 5 Asia / 5 Americas / 5 Other regions-Eurasia seats.
- DEC-003 — Status: user-approved. The default paid-service budget is €0; do not add paid dependencies or incur spend without explicit approval.
- DEC-004 — Status: user-approved. AI agents may propose improvements, but the user approves consequential changes, expanded permissions, paid services and releases.
- DEC-005 — Status: user-approved. Project context should be shared to avoid duplicate data entry, with privacy-aware scopes and consent before external sharing.
- DEC-006 — Status: technical policy. GitHub Issues/PRs and sanitized repository docs are the shared engineering record; private chats, personal profile data, credentials, raw screen/audio and private conversation transcripts do not belong in Git.
- DEC-007 — Status: observation. The current desktop preview's progress percentages are manually updated; automatic task/agent telemetry is not yet connected.


- DEC-008 — Status: user-approved. Every substantive implementation change must receive independent peer review by at least one contributor other than its author; higher-risk changes should receive additional relevant specialist review when available. Contributors should actively challenge one another, verify fixes, and submit evidence-based improvement proposals. The user remains final approver for consequential changes. Review effort must be risk-based and respect privacy, provider permissions and the €0 default budget.
