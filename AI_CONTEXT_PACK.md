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
- User wants comprehensive logs, memory, voice chat, live screen sharing, a small floating companion and safe background updates.
- The user wants any capable AI to understand the repository quickly and contribute without re-discovering the project.

## User control and privacy
- Ask before paid services, broad external data sharing, sensitive permissions, irreversible actions, production changes and releases.
- Personal data may be centrally reusable but must not be sent to every provider automatically. Default to ask-first, least privilege and per-project/provider scope.
- Do not commit the user's personal profile, job history, private chat content, secrets or local database into Git.
- The user is the final approver. AI suggestions are not approvals.

## Repository snapshot — verify before acting
- Repository: https://github.com/BigD2920/the-council (private).
- Active development branch at writing: feature/001-windows-desktop-mvp.
- PR #3: https://github.com/BigD2920/the-council/pull/3.
- App: app/. Current preview stack is Tauri 2 + Vite + vanilla JavaScript/CSS + Rust. Do not perform a broad React/TypeScript rewrite without a scoped, justified proposal.
- Local Ollama chat is experimental and uses a fixed loopback Rust adapter; Ollama and a genuinely local model must be installed separately.
- Workspace persistence has a SQLite snapshot implementation with WAL and revision checks; inspect current Rust source before changing it. It is not yet a normalized relational message/task store.
- Projects, central profile, project-scoped chat, conversation log, progress cards and native project windows exist in preview source. Verify actual runtime behavior.
- Voice and live screen capture are not implemented. AI multi-agent orchestration, autonomous repository work, signed background updater and provider adapters are not implemented.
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
