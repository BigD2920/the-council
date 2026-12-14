# Provider permissions, agent access and free-first failover
Status: architecture proposal | 2026-12-14

## Design goals
- Keep the product free by default.
- Avoid hard dependency on one provider, model family or cloud region.
- Allow user-authorized AI agents to collaborate on code and product improvements.
- Make permissions explicit, least-privilege, revocable and auditable.
- Separate temporary task routing from permanent twenty-seat membership.

## Permission model
Every provider/agent integration has a capability manifest:
- Identity: provider, organization, model, model version, region/origin evidence.
- Capabilities: text, vision, audio input, audio output, tool use, code review, repository read, repository write, issue/PR creation.
- Data classes: public project docs, source code, user-provided files, screen frames, OCR text, voice transcript, account data, secrets.
- Scope: selected repository, selected branch, selected task, selected session, selected files or approved time window.
- Limits: max tokens, max requests, max spend (default zero for paid), concurrency and expiry.
- Controls: read-only by default; separate grants for branch writes, PR creation, screen sharing, voice and computer actions.
- Audit: who received what scope, when it was granted, what data was sent, what actions were attempted and whether they were approved.

A model cannot expand its own permissions or delegate beyond its grant. Permission requests must state purpose, exact data, destination, duration, cost, retention and revocation path. The user can deny or revoke at any time.

## Recommended permission tiers
1. **Public project reader** — reads repository docs explicitly marked safe for external AI review.
2. **Private code reviewer** — reads selected source files and PR diff; cannot write.
3. **Branch contributor** — may create commits on a dedicated branch, subject to repository token scope; cannot push to main or merge.
4. **Issue/PR assistant** — may create issues and draft PRs, never merge or deploy.
5. **Session vision guest** — receives only selected screen frames/crops and the user's prompt, for the current session.
6. **Voice participant** — receives only the explicitly shared audio/transcript stream; no implicit screen or file access.
7. **Computer-action executor** — disabled by default; receives one exact, short-lived, approved atomic action at a time.

Do not combine all tiers into a single “give AI full access” switch.

## Provider/model outage and quota fallback
A provider may be unavailable because of network failure, maintenance, model retirement, API changes, rate limits, quota exhaustion, account restrictions or a free-tier limit. A model does not normally “expire” like a subscription token; APIs and free quotas can change or be withdrawn, and specific model versions can be deprecated.

Implement a provider-neutral circuit breaker:
- States: healthy → degraded → open/cooldown → half-open probe → healthy.
- Detect timeout, 429/rate-limit, 5xx, invalid model, auth/permission error and quota exhaustion separately.
- Apply bounded exponential backoff with jitter and respect provider retry headers.
- Do not retry non-idempotent tool actions automatically.
- Never loop endlessly or multiply requests across twenty members.
- Record reason, timestamp, provider/model, retries and task outcome.

Fallback selection order:
1. Another already-authorized model with the required capability and acceptable privacy/region policy.
2. A local model runtime if installed and suitable (e.g. user-installed Ollama/llama.cpp model); no cloud data transfer.
3. A free-tier model only if its current terms, quota and data policy are verified and the user has enabled it.
4. Ask the user if no permitted free fallback exists.

A fallback must preserve the task's data permissions and sensitivity level. If a vision task fails, do not send the screen image to a text-only provider. If a provider is not authorized for a data class, it is not eligible regardless of quality.

## Seat membership vs task fallback
- A temporary fallback can answer a task without changing the official Council roster.
- Log the seat's intended member and the actual fallback provider/model separately.
- The 5/5/5/5 seat count never changes because a provider is temporarily down.
- If a seat is unavailable for an extended period, create a same-bloc replacement proposal; only the user can approve permanent replacement.
- If no qualified model exists in that bloc, mark the seat unavailable/vacant; never silently borrow from another bloc.

## Cost policy
- Default paid-service budget: €0.
- No paid API call, subscription, billing change or paid cloud resource without explicit user approval.
- Display estimated cost before enabling paid use and actual usage afterwards.
- Free tiers are best-effort, not guaranteed. Keep local-only functionality and graceful offline mode.
- Do not claim the entire future product is cost-free if external providers, hosting, signing certificates or infrastructure may charge.

## Multi-agent collaboration protocol
- User chooses which agents/providers are connected and grants each a role.
- A task coordinator creates a minimal task packet: objective, relevant files, constraints, acceptance criteria and allowed actions.
- Agents work independently or in parallel only on non-conflicting scopes.
- A reviewer/critic checks evidence and tests; an agent cannot approve its own changes.
- Repository writes occur only on isolated branches. Main remains protected.
- The Council records provenance: which model proposed, authored, reviewed and tested each change.
- Conflicts are resolved by a human maintainer or a designated chair; model vote is advisory.
- The user approves sensitive data sharing, paid usage, policy changes, merges to protected main and releases.

## Privacy and legal notes
Provider connection is not equivalent to consent to send every kind of data. Display provider location, ownership, subprocessors, processing region, retention, training use, API terms and EU/Belgian availability. Recheck before enabling a provider and when terms change. Do not bypass sanctions, regional restrictions, account restrictions or terms of service.
