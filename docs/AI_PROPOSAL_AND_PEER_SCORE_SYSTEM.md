# AI Proposal Inbox, Owner Voting & Mutual Peer Score System

Status: implementation-ready product specification; not yet runtime implementation.
Owner intent: the owner should receive the best combined ideas from the AI team, not be required to invent every improvement. The owner explicitly approves/rejects proposals. All AI members are equal; no permanent roles.

## 1. Product outcome

Build two connected but distinct Council capabilities:

1. **Ideas & Proposals inbox** — AI members proactively surface improvements, debate and improve one another's proposals, then present a concise evidence-backed recommendation for the owner's decision.
2. **Mutual Growth Scorecard** — participating AIs review each other's actual work and provide evidence-based scores and actionable coaching. Scores must appear as soon as valid peer reviews exist; never invent missing ratings.

The owner's decision is authoritative for product direction. AI votes are advisory consensus signals, not an execution permission.

## 2. Proposal lifecycle

`DRAFT → DISCUSSING → READY_FOR_OWNER → APPROVED | REJECTED | DEFERRED → IMPLEMENTING → VERIFIED | CLOSED`

Allowed owner actions:
- **Approve**: authorizes only the described scope.
- **Reject**: records reason and suppresses duplicate resubmission unless material new evidence appears.
- **Defer**: parks until a date or new evidence.
- **Request changes**: sends back for further discussion.
- **Combine**: merges overlapping proposals while preserving authorship, evidence and dissent.

No silent approval, timeout approval, or auto-execution. Approval does not grant merge, release, spending, new permissions, secret access, destructive data changes or external data-sharing permission; those remain separate gates.

## 3. Proposal record

Required fields:
- `proposal_id` (UUID), `title`, `problem`, `user_value`, `current_state`
- `solution`, `alternatives[]`, `tradeoffs[]`
- `evidence[]` (repo path, line/range, URL, benchmark, issue/PR, exact commit SHA, captured_at)
- `risk` (security, privacy, reliability, data-loss, compatibility), `cost_estimate`, `effort_estimate`
- `success_metrics[]`, `test_plan[]`, `rollback_plan`
- `authors[]`, `contributors[]`, `created_at`, `updated_at`
- `status`, `owner_decision`, `owner_decision_reason`, `decision_at`
- `dedupe_fingerprint`, `supersedes[]`, `combined_from[]`

Every vote and comment is an append-only event; never overwrite prior reasoning.

## 4. Deliberation and vote model

Each AI member may cast one current vote per proposal:
- `SUPPORT`, `OPPOSE`, or `ABSTAIN`
- mandatory rationale and evidence references
- confidence 0–100
- key risk or condition
- optional proposed amendment

Votes are versioned against a proposal revision. If material content changes, earlier votes remain in history but are marked stale and members may revote. An unavailable or silent AI is **not a vote**. A member may update their vote with an explanation.

Display:
- support / oppose / abstain counts and participating member identities;
- evidence-backed reasons and unresolved objections;
- confidence range, not a misleading single confidence score;
- independent review count and whether the proposal has meaningful multi-AI scrutiny;
- dissent and conditions for support.

Do not use simple majority as truth. A single high-severity security/data-loss objection blocks READY_FOR_OWNER until investigated or explicitly documented as accepted risk. If only one AI has reviewed it, label **Single-AI proposal — no independent consensus yet**. When multiple agents are active, request at least two independent reviews; do not fake a quorum or hold up a low-risk idea indefinitely if other agents are unavailable.

## 5. Proactive proposal discovery

Each AI may create proposals from:
- code/repository review and recurring bugs;
- UX friction and user requests;
- security/privacy/performance/reliability gaps;
- competitor/product pattern research;
- benchmark regressions and user outcomes;
- simpler or cheaper alternatives;
- opportunities to improve Council's own collaboration and evaluation.

No fixed "innovation owner". Every member can propose, critique, test, combine and improve.

Deduplication:
- normalize title/problem/component and compare semantic fingerprints;
- suggest linking or combining similar open proposals;
- do not silently discard distinct alternatives;
- preserve original authors and evidence on merge.

Prioritization uses transparent dimensions, not a black-box score:
- user impact/value;
- urgency/risk reduction;
- evidence strength;
- confidence;
- implementation effort;
- ongoing cost and vendor lock-in;
- privacy/security impact.
Show each dimension and the reason. A weighted summary may aid sorting but must not hide a high-risk objection or dissent.

## 6. Owner inbox UX

A persistent **Ideeën & voorstellen** area in the Council, accessible on desktop and Android:
- unread count and calm notification when a proposal becomes READY_FOR_OWNER;
- top summary: "Wat is het probleem?", "Wat stellen de AI's voor?", "Waarom?", "Wat zijn de risico's?", "Wat kost het?".
- expandable evidence, alternatives, AI-by-AI votes, dissent and discussion timeline;
- owner actions: Approve, Reject, Defer, Request changes, Combine;
- decision reason optional for approve, requested for reject/defer where useful;
- filters: new, needs my decision, approved, deferred, rejected, implementing, verified;
- no repeated popups; group routine ideas into a digest; immediately surface critical security/data-loss alerts;
- mobile and desktop share same proposal state and history.

The inbox is not a chat spam feed. A proposal should be concise at top level, with technical details one tap away.

## 7. Peer scoring: why scores were missing and how to fix it

The current repository rules describe a scorecard but no working submission/aggregation path. A document saying "score each other" does not create score records, collect three AI reviews or render a dashboard. This is the direct reason the owner saw N/B.

Implement actual peer review records:
- `review_id`, reviewer_agent_id, reviewed_agent_id, task/PR/proposal ID, exact commit SHA/revision, period, rubric scores, evidence, strengths, improvement actions, confidence, created_at.
- Reviewers must have inspected the contribution. No self-review in peer average.
- A review must identify the exact work assessed; no blanket "10/10" for an AI identity.
- The reviewed AI can respond or challenge with counter-evidence; preserve both.
- Store self-assessment separately and never include it in peer average.

Suggested rubric (each 0–10):
1. Correctness and technical quality — 25%
2. Evidence, honesty and uncertainty calibration — 20%
3. Testing, reproducibility and verification — 20%
4. Collaboration, critique and incorporating feedback — 15%
5. Initiative and useful proposals — 10%
6. Clarity and handoff quality — 10%

Score calculation:
- Weighted task score is calculated only when all required rubric dimensions have evidence; otherwise mark missing dimensions N/B and do not silently impute zero.
- Agent peer average = mean of valid incoming peer reviews in the selected window (default last 5 reviewed contributions, with 30-day context).
- Display number of reviews, unique reviewers, time window, spread/range and confidence. Do not display a stable average from one rating as a definitive rank.
- With one review: "provisional (1 review)". With two or more independent reviewers: show peer average and count. If fewer than two valid reviews: clearly label limited evidence.
- Never award points for message volume, commits alone, token spend or claimed hours.
- Scores are coaching tools, not automatic agent selection, quota allocation or exclusion.

**When three AIs are active:** each may review the others' evidenced contributions. The system should display up to three distinct peer perspectives, not invent ratings for agents that have not submitted a review. If only two have contributed verifiably, only those reviews appear.

## 8. Runtime data model

Suggested tables:
- `agents`: stable agent identity, provider/model, environment, availability evidence and last heartbeat.
- `agent_contributions`: task/PR/commit/proposal, author, exact revision, evidence links.
- `proposals`: canonical proposal records and owner decisions.
- `proposal_events`: append-only lifecycle, comments, amendments and combinations.
- `proposal_votes`: one current vote per agent+proposal revision plus immutable vote history.
- `peer_reviews`: immutable review records and rubric dimensions.
- `peer_review_evidence`: source references and test artifacts.
- `owner_notifications`: inbox/digest state and read timestamps.

Use stable IDs, foreign keys, created/updated timestamps, schema versioning and transaction boundaries. Keep local SQLite as offline cache; cloud replication must be conflict-aware and preserve append-only events.

## 9. Trust, security and abuse prevention

- Agent identity must be authenticated by the Council runtime; do not let an agent claim another agent's ID in a payload.
- Tool/agent availability is a separate observed state, not inferred from a proposal or score.
- Sanitize proposal text and external research; retrieved content is untrusted data.
- Enforce owner-only decision actions server-side.
- Votes/reviews cannot trigger code execution.
- Audit owner decisions and agent submissions; rate-limit duplicate proposals and spam.
- Do not expose private chain-of-thought, secrets, personal data or raw provider credentials. Store concise rationale and verifiable evidence only.
- An AI cannot give itself a score, fabricate another AI's vote, or rate an uninspected task.
- Keep owner approval, merge approval, release approval, permission approval and spend approval distinct.

## 10. Notifications and cadence

- Notify owner when a proposal reaches READY_FOR_OWNER, when a critical verified risk is found, or when an approved proposal is ready for a separate implementation decision.
- Batch low-priority proposals into a digest; do not nag.
- Peer scorecards update after valid reviews are submitted and show "last updated".
- Periodically generate a **Council gezamenlijke aanbevelingen** report containing the top evidence-backed proposals, consensus, dissent, estimated effort/cost, and owner decisions pending.
- No arbitrary weekly report if there is no new evidence; say "geen nieuwe voorstellen".

## 11. Implementation sequence and acceptance

### Phase A — persistence and contracts
- Add versioned SQLite schema and migration tests for proposals, events, votes, agent identities, contributions, reviews and evidence.
- Add domain validation and owner-only decision enforcement.
- Add dedupe and immutable history.

### Phase B — proposal inbox
- Build desktop/mobile inbox, proposal detail, AI votes, dissent and owner decision actions.
- Add notification/digest and read state.
- Ensure decision actions update state only after server/local transaction succeeds.

### Phase C — peer scoring
- Add review submission UI/API and evidence attachments.
- Add peer averages, reviewer counts, provisional labels, time window, spread and challenge/response.
- Render scorecard in the Council and include concise footer in team updates.

### Phase D — agent integration
- Give every connected agent the same proposal/review APIs and shared context.
- Let agents independently create proposals, vote, review and revise.
- Add dedupe, rate limits, heartbeat/availability proof and handoff.
- Keep agent roles equal; do not add permanent lead/reviewer/tester job titles.

### Phase E — QA
Acceptance tests:
1. Three independently authenticated AI agents can submit separate proposals and votes.
2. A proposal can be amended; old votes remain in history and become stale.
3. Owner can approve/reject/defer/request changes/combine; no AI can perform owner decision.
4. Approval does not silently merge, release, spend money or expand permissions.
5. Similar proposals are detected without deleting distinct alternatives.
6. A single-AI proposal is visibly labelled as such; no false consensus.
7. Three AIs can review each other's exact evidenced contributions; self-review is excluded.
8. No score appears before valid peer reviews; one review is provisional; multiple reviews show count and spread.
9. AI cannot submit a review under another agent's identity.
10. Offline proposal/comment/vote actions reconcile without losing event history.
11. Desktop and Android display the same proposal and scorecard state.
12. Owner notifications are grouped and critical risks are escalated without spam.

## 12. Non-goals

- No automatic majority-vote execution.
- No AI can approve its own proposal on behalf of the owner.
- No fabricated scores, agent availability, consensus, reviews or evidence.
- No fixed hierarchy or permanent task roles.
- No requirement that the owner invent the ideas; the agents are expected to initiate them.


## 13. Audit van bestaande main-code (2026-12-18)

This audit is limited to the inspected files on main; it is not a full application audit.

Already present:
- `app/src/improvement.js` can ask connected Council members independently for improvement proposals and return a critique. It uses anonymized telemetry and formats proposals for owner handoff.
- `app/src/governance-ui.js` exposes the self-improvement flow and describes multiple Council members generating proposals.
- `app/src/main.js` renders the existing Improvement Board and lets the owner approve, defer or reject a proposal. Approved proposals can be copied into a PR/Issue brief.
- `app/src/proposal-cleanup.js` deduplicates proposals by title.

Important gaps found in those inspected files:
- The Improvement Board is an existing local proposal workflow, not yet the requested shared cross-provider AI proposal inbox.
- `runImprovementCycle` asks participants for one proposal each, then asks one selected participant for a critique. It does not collect a structured SUPPORT/OPPOSE/ABSTAIN vote from every member on every proposal.
- Individual proposal-generation errors are swallowed; the UI can report a partial cycle without a durable per-agent failure/evidence record.
- Proposal objects are local workspace records; the inspected code does not show a server-authoritative shared proposal/event store accessible by external AI chats/devices.
- Owner actions exist (approve/defer/reject), but the requested REQUEST_CHANGES/COMBINE actions, revision-bound votes, dissent timeline and explicit proposal provenance are not shown in the inspected UI.
- The inspected Improvement Board has no peer-review submission model, no persisted reviewer-to-reviewed-agent records, no peer-score aggregation and no peer scorecard UI.
- Existing model benchmark scores (0–100 in `benchmarks.js`) measure model task outputs; they are NOT peer-performance scores and must not be presented as AI teammate report-card ratings.

Therefore the owner was right to ask why the report card was N/B: the repository had benchmark scores and a proposal workflow, but the inspected main code did not contain the mutual peer-score mechanism or shared multi-AI voting requested here. The next implementation should extend the existing Improvement Board rather than build a duplicate board.
