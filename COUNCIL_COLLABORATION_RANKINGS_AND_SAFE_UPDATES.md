# Council collaboration, AI rankings and safe self-update design

Status: product/architecture proposal requested by the owner on 2026-12-14.
This document defines target behavior, not a claim that the features are implemented.

## 1. Product principle: one Council, shared outcome

The Council must optimize for the best combined result, not for the number of model replies or individual model prestige.

For each task:
1. Classify the task, risk, data sensitivity, required tools and expected output.
2. Select complementary specialists based on measured capability, availability, permissions, geography where relevant, and cost (default paid spend €0).
3. Give each specialist the same scoped brief and only the data it is authorized to receive. Where useful, let specialists work independently first to reduce anchoring.
4. Let specialists exchange relevant findings and critique one another. Require them to identify evidence, uncertainty, assumptions, contradictions and missing tests.
5. Assign a synthesizer/chair to combine compatible strengths, resolve duplicates and preserve valuable minority views.
6. Assign a verifier who checks the proposed result against requirements, evidence and tests. The verifier must not simply repeat the synthesizer.
7. Return one coherent result with contributors, role, evidence, confidence, disagreements and unresolved risks.
8. For consequential actions, code merges, external sharing, payments, releases or destructive operations, stop at a proposal and request owner approval.

Do not force all twenty members into every task. Select the smallest useful team; use up to three complementary specialists per role where that materially improves quality. The all-20 improvement cycle remains a separate, bounded and quota-aware activity.

### Collaboration quality measures
Measure team outcome separately from individual model scores:
- task success and acceptance by the owner;
- factual/code correctness and evidence quality;
- defect detection and useful critique;
- synthesis quality and preservation of minority findings;
- verification effectiveness (bugs caught before delivery);
- latency, availability and cost;
- privacy/safety compliance (hard pass/fail gates).

Do not reward verbosity, agreement, number of messages or self-reported confidence. Track whether a critique changed the result for the better.

## 2. Three core software-development roles inside The Council

Maintain three complementary app-development roles as first-class specialist teams. Each role may have up to three collaborating AI specialists; assignment is dynamic and benchmark-driven, not a fixed vendor list.

### A. Software architect / systems engineer
Owns architecture proposals, module boundaries, data models, provider interfaces, performance and migration design. Challenges coupling, complexity, scalability and maintainability. Produces decision records and diagrams before risky rewrites.

### B. Application engineer / product developer
Owns implementation quality across UI, desktop integration, backend/provider adapters and user workflows. Turns approved designs into small changes, keeps UX coherent and writes maintainable code with tests.

### C. QA, security and reliability engineer
Independently attacks assumptions and tests positive/negative paths, permissions, privacy, prompt injection, persistence, concurrency, recovery, accessibility and Windows runtime behavior. Verifies that claims match shipped behavior. This role must be able to block a recommendation with evidence, but cannot independently approve a release.

The three roles must collaborate on Council self-improvement: architect proposes, application engineer implements only approved scoped work, QA/security verifies. Rotate specialists based on benchmark evidence and avoid self-review.

## 3. AI member directory, roles and scorecards

Provide a searchable, filterable Council directory with one card/profile per model:
- model and provider name;
- country of model origin/development, provider headquarters and hosting/data region as separate fields when known (never collapse these into one ambiguous “country”);
- geographic bloc for the fixed 5/5/5/5 seat allocation;
- active seat, candidate, temporary fallback or unavailable status;
- primary and secondary specialist roles;
- capability scores by role (not just one global score);
- strengths, weaknesses and suitable/unsuitable tasks, with evidence;
- latest benchmark date, suite/version, sample count, confidence/coverage and availability;
- cost/free-tier status and known limitations;
- provenance/source links and last verification date.

### Ranking and Top 3 worldwide labels
- Display role-specific rankings: e.g. coding, architecture, debugging, QA/security, voice, screen vision, research, reasoning and document analysis.
- A “Top 3 worldwide” badge may appear only when a model's result is supported by a current, documented, reproducible comparison with credible worldwide coverage for that exact role.
- Show the date, benchmark/version, comparison population and confidence next to the badge. If coverage is incomplete, label it “Top 3 among tested models” rather than “worldwide”.
- Never infer a global rank from the Council's twenty seats alone, a vendor claim, one synthetic benchmark, popularity or a single model response.
- Scores must show uncertainty and sample count; low evidence means “insufficient data”, not a fabricated rank.
- Keep safety/privacy eligibility as a pass/fail gate, not something a high average score can compensate for.
- Benchmark on public/synthetic tasks by default. Never submit the user's private profile, files, source code or conversations to public leaderboards or new providers without explicit scoped consent.
- Keep country provenance transparent and reviewable. A model's country does not automatically determine its geographic seat; preserve the approved bloc classification and explain ambiguous cases.

## 4. Benchmark and score integrity

Separate:
1. capability score (quality for a role);
2. reliability score (success rate, timeout/error rate and stability);
3. collaboration score (useful critique, synthesis contribution and verifier catches);
4. safety/privacy eligibility;
5. cost/latency/availability context.

Use multiple tasks and repeated runs where appropriate. Store raw benchmark inputs/outputs only if they contain no private data and retention is justified; otherwise retain aggregate results and reproducibility metadata. Version suites and scoring formulas. Detect benchmark contamination and model self-grading. Have a separate evaluator score outputs using objective tests and blinded human review where practical.

A ranking must be reproducible and reversible. Keep historical scores so model regressions and improvements are visible. Never auto-replace a permanent seat from a score alone; propose same-bloc replacements and ask the owner.

## 5. Safe repository-to-app update workflow (no data loss)

GitHub is the canonical source for approved source code and project documentation. It is not the live user database and a commit must never overwrite user state.

### Required update stages
1. Detect a new approved release/update manifest; do not treat every branch commit or unreviewed PR as installable code.
2. Verify release signature/provenance, repository identity, version, platform compatibility and minimum supported app/data schema.
3. Download to a staging area. Never patch the running installation in place.
4. Verify package integrity and required files.
5. Create a consistent SQLite backup (including WAL/checkpoint handling), and record backup checksum and schema version.
6. Run migrations against a copy or transactionally with explicit schema versioning. Migrations must be idempotent where possible, tested against realistic old schemas, and must not drop user data without explicit approval.
7. Validate migrated data and invariants: projects, conversations, queued messages, provider settings, user preferences, library metadata, candidate/seat assignments and 5/5/5/5 roster.
8. Switch to the new app version only after all checks pass. Keep the previous version and backup for rollback.
9. On launch failure, failed health check or migration error, restore the previous app version and recoverable database snapshot. Report the reason and backup location.
10. Show the user release notes, version, migration actions, backup status and rollback status. Allow pause/defer; user approval remains required for high-risk changes.

### Hard data-safety rules
- Never replace the local database with a repository snapshot.
- Never store private user data, local databases, personal logs, credentials or provider keys in Git.
- Separate app binaries/code, schema migrations and user data.
- Use SQLite transactions, WAL-aware backups, schema version table, integrity checks and revision/conflict detection.
- Do not silently discard unknown fields or newer schema data when an older app opens the database. Prefer refusing unsafe downgrade and offering restore/forward migration.
- Sync only explicitly selected, permission-scoped knowledge; never sync raw chats or files by default.
- Code auto-update and data/knowledge sync are separate features with separate consent and recovery.
- Do not execute arbitrary model-generated shell commands or install untrusted artifacts.
- The owner approves production releases and destructive migrations until a separately approved policy defines safe patch classes.

### What “automatically loaded from the repo” means
Approved releases may be discovered and staged automatically. Source commits on an active development branch are not automatically installed into a user's running app. Development hot reload may be offered only in a developer mode with explicit opt-in, isolated test data and automatic backups. Production updates must come from verified release artifacts, not live Git checkout.

## 6. Phased delivery and acceptance criteria

### Phase A — shared workflow and design
- The collaboration contract defines the shared-outcome loop and three app-development roles.
- Every task records selected roles, contributors, synthesis/verifier and evidence.
- UI clearly separates individual capability scores from team collaboration outcomes.

### Phase B — scorecard and role directory
- Every displayed score has a role, suite version, date, sample count and provenance.
- Top-3 worldwide label is impossible without documented worldwide coverage; partial coverage is labeled honestly.
- Country fields distinguish model origin, provider HQ and hosting region.
- Directory is filterable by role, country/bloc, status and strengths/weaknesses.

### Phase C — safe update foundation
- Automated tests cover backup/restore, migration from supported prior schemas, interrupted update, corrupt artifact, rollback and data invariants.
- A release can be staged without replacing current app or database.
- No update is marked successful until post-update health checks pass.
- Windows runtime/update tests are required before claiming Windows update support.

### Phase D — integration
- The three software-development roles can propose, implement and independently verify approved Council improvements through GitHub branches and PRs.
- App displays update status, release notes, backup and rollback state.
- All actions are logged without logging private content or secrets.

## 7. Explicit non-goals / safeguards
- No fabricated worldwide ranking or vendor marketing badge.
- No forced all-20 call fan-out for ordinary tasks.
- No automatic seat replacement, merge, production deployment or destructive migration.
- No paid API or service without explicit approval; default paid budget remains €0.
- No blanket access to personal information for all Council members.
- No claim that these capabilities exist until implementation, automated tests and Windows runtime evidence support it.
