# The Council — AI context pack

Upload this file together with the repository (or paste it as the first message) when onboarding any new AI. This is the compact source-of-truth briefing.

## Mission
Build The Council, a genuinely usable Windows desktop AI workspace with projects, shared user context, chat history, background tasks, voice, screen sharing and a geographically balanced 20-seat multi-agent council. It is a standalone project and must remain separate from JobHunter.

## User's confirmed priorities
- Real Windows desktop app, not merely a web mock-up.
- Dutch by default.
- Exactly 20 geographic seats: 5 Europe / 5 Asia / 5 Americas / 5 Other regions-Eurasia. This distribution is a hard invariant.
- Prefer geographic and provider diversity; avoid excessive dependence on US/Israeli technology. Include Russian-origin candidates only where legal, accessible and technically qualified; never bypass sanctions or provider restrictions.
- Dynamically discover and benchmark new models. The user manually approves permanent same-bloc seat replacement.
- Temporary task failover does not change seat membership.
- All twenty members should eventually contribute to self-improvement proposals and critiques; the user approves changes.
- Projects have their own instructions, files, tasks, conversations and progress, while relevant personal information is entered once and reused with consent.
- Long-running work continues while the user opens other windows/projects; show trustworthy progress, phase, blockers and outputs.
- Keep the system free-first: €0 paid-service budget by default. Free tiers may expire or change; do not promise unlimited free access.
- **Top-3 collaborating specialist teams per role (always-on peer error-checking)**: the user explicitly wants Top-3 specialist teams for **Voicechat** (1 speaking voice, 3 specialists checking and improving each other for errors), **Screen Share / Vision** (3 vision specialists checking each other for errors/hallucinations), **Coding**, **Reasoning/Strategy**, **Research**, and **Documents** — all clickable to recruit, assign roles, promote, remove, or auto-fill.
- **Chat ergonomics & non-interrupting message queue**: `Enter` submits messages (`Shift+Enter` inserts a newline), users can upload/paste (`Ctrl+V`)/drag screenshots directly into Chat (analyzed by the Top-3 Vision team, never stored on disk by default), and users can keep typing and queue follow-up messages (`Berichten in wachtrij`) while The Council is working without interrupting the active run.
- User wants comprehensive logs, memory, voice chat, live screen sharing, a small floating companion, safe background updates, and a future **mobile version** (tracked in GitHub Issue #9).
- The user wants any capable AI to understand the repository quickly and contribute without re-discovering the project.

## User control and privacy
- Ask before paid services, broad external data sharing, sensitive permissions, irreversible actions, production changes and releases.
- Personal data may be centrally reusable but must not be sent to every provider automatically. Default to ask-first, least privilege and per-project/provider scope.
- Do not commit the user's personal profile, job history, private chat content, private screenshots, secrets or local database into Git.
- The user is the final approver. AI suggestions are not approvals.

## Repository snapshot — verify before acting
- Repository: https://github.com/BigD2920/the-council (private).
- Active development branches/PRs: PR #3 (`feature/001-windows-desktop-mvp` → `main`), PR #8 (`ai/antigravity/consolidate-baseline` → `feature/001-windows-desktop-mvp`), PR #10 (`feature/complete-council-mvp` → `feature/001-windows-desktop-mvp`).
- App: `app/`. Current preview stack is Tauri 2 + Vite + vanilla JavaScript/CSS + Rust. Do not perform a broad React/TypeScript rewrite without a scoped, justified proposal.
- On `feature/complete-council-mvp` (PR #10, v0.14.1): SQLite snapshot persistence with WAL/revision checks, free cloud providers (Groq, Gemini, OpenRouter `:free`) + Claude CLI + local Ollama, Top-3 collaborating specialist teams (`specialist-teams.js`), clickable role assignment & seat recruitment, Chat screenshot upload/paste & `Enter`-to-send, Council Companion (`Ctrl+Alt+C` + tray + always-on-top mini-window), Council Vision (live screen sharing + multimodal `providers.rs`), Council Voice, Exact-Action Approval Gate (`action-policy.js`), 20-seat governance (veto + concentration caps), live synthetic benchmark suite (`benchmarks.js`), and All-20 anonymized Improvement Board (`improvement.js`).
- Not yet built: signed background updater, real OS mouse/keyboard action executor (policy gate exists), normalized relational SQLite schema, mobile version (Issue #9), and real Windows hardware runtime verification of the new features.
- Build status changes over time: check GitHub Actions and verify an uploaded installer artifact before claiming download availability.

## Read next
1. AGENTS.md — mandatory repository rules.
2. AI_COLLABORATION_PROTOCOL.md — communication, task ownership, branch and handoff format.
3. USER_REQUIREMENTS_AND_DECISIONS.md — user requirements and decisions.
4. AGENT_HANDOFF.md — implementation details and next tasks.
5. 04_ROADMAP_PROGRESS.md — roadmap and evidence-based status.
6. 02_SYSTEM_ARCHITECTURE.md and 05_SECURITY_PRIVACY_QA.md — architecture and safety.
7. app/README.md — how to run and validate the app.

## How to start work
First report: (a) what you inspected, (b) current branch/commit, (c) latest CI status, (d) one small task you propose to own, (e) files you expect to edit. Then work only on that scoped task in a dedicated branch and open a PR. Do not overwrite another agent's unreviewed changes.

## Handoff report
- Task and PR/branch:
- Files changed:
- Behavior implemented:
- Commands/tests actually run and exact outcomes:
- CI run URL and status:
- Known bugs/limitations:
- Security/privacy/cost implications:
- Decisions needed from the user:
- Best next task:


## Collaboration-first specialist system (owner-confirmed 2026-12-15)
- The Council must behave as one coordinated team: complementary parallel work, open cross-specialty contributions, early sharing, risk-based independent checks, constructive conflict resolution and one integrated best result. No specialist may bottleneck or claim exclusive ownership of an idea.
- Do not duplicate the same whole task across multiple AIs just to triple-check it. Give each contributor a complementary work package; independently review important/high-risk outputs against actual evidence. Keep unrelated work moving while a blocker is resolved.
- Specialist roles are overlapping capabilities, not additional permanent seats. Preserve 5/5/5/5 geographic seats. Any member can help outside its primary specialty when useful.
- Desired capability coverage includes two complementary document creators, at least two graphic-design contributors and a dedicated video specialist, with reviewers/supporting skills selected dynamically. Graphic AIs must still be allowed to contribute when the user is personally doing graphic work.
- The coordinator synthesizes the strongest contributions into one coherent deliverable, removes duplication/conflicts, records review findings and explains uncertainty. Track progress per work package and show blockers/substitutions.
- Read COUNCIL_COLLABORATION_FIRST_SPECIALISTS.md for the full role map, collaboration lifecycle, anti-bottleneck rules, scorecards and logging contract.


## Prompt Studio in Chat (owner requirement, 2026-12-15)
The user wants a right-side prompt improver in the chat screen with a few relevant optional multiple-choice questions to clarify important missing details. It must preserve the draft, show what changed, support apply/edit/regenerate/discard/revert, and never auto-send. Questions are task-aware and skippable; no generic long form on every message. It must be responsive, free-first, privacy-aware and integrated without breaking typing or queued messages. Read PROMPT_STUDIO_CHAT_REQUIREMENTS.md for acceptance criteria and design details.
