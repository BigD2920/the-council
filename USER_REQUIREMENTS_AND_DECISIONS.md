# User requirements, decisions and project conversation log
Version 1.0 | 2026-12-14
Status: maintained project source of truth

This is a curated project log of the user's Council-specific requirements and decisions from the conversation. It is intentionally not a dump of unrelated private chat. Future AI contributors must read this file before proposing changes. Where a detail is a proposal rather than an approved setting, that distinction is explicit.

## User's stated intent
The user wants The Council to become a genuinely useful Windows desktop AI workspace, not a mock website or a static list of model names. The long-term goal is a geographically balanced team of twenty strong AI systems that can cooperate, critique one another, and continuously propose ways to improve The Council itself. The user remains the final decision-maker.

## Confirmed user requirements
1. The Council is a separate project, independent of JobHunter and other apps.
2. It must ultimately be a real Windows desktop app with a small floating companion window.
3. The user wants natural voice interaction and live screen sharing.
4. The system should automatically choose relevant specialists and coordinate them; the user may also manually select which AIs join a task.
5. The Council has exactly 20 geographic seats: Europe 5, Asia 5, Americas 5, Other regions/Eurasia 5. This 5/5/5/5 allocation is mandatory and must never be silently changed.
6. The user prefers not to depend too heavily on American or Israeli technology. Membership decisions should be transparent, fair, evidence-based and geographically balanced. Do not treat the Americas as synonymous with the US or Other/Eurasia as synonymous with Israel.
7. The user wants a Russian-origin member represented where legal, available and technically qualified. Never bypass sanctions, payment restrictions or provider terms.
8. The user wants the Council to be the best twenty candidates available at a given time, not a frozen roster. Emerging models should be discovered, tested and compared; weaker or deprecated incumbents may receive same-bloc replacement proposals.
9. Models may be temporarily substituted for task execution when a provider/model is down, rate-limited, quota-exhausted or deprecated, but this is task-level failover, not a permanent seat replacement. Preserve geographic accounting and report which model actually answered.
10. The user wants all twenty active members to participate in Council self-improvement cycles, with proposals, critiques and evidence. The user approves or rejects changes; no autonomous production changes.
11. The user is willing to grant permissions to other AI agents through The Council to unlock useful functionality. Permission must be granular, visible, revocable and scoped; willingness is not blanket consent to every provider or every data category.
12. The system should remain free to use if feasible. Prefer local/open-weight models and free tiers, but do not claim that external free tiers are guaranteed, unlimited or permanent. Paid services and subscriptions require explicit approval.
13. The user asked for a complete project record in GitHub, including enough context, decisions and logs that another AI can understand the project and contribute without restarting discovery.
14. The user requested several distinct visual directions, including futuristic and old-school tribal/round-table aesthetics.
15. The user expects the assistant to continue implementation, not merely provide advice, and intends to have another AI review the work.

## Conversation timeline (Council-specific)
- Initial project: separate AI collaboration desktop app named The Council, with twenty geographically represented AI members.
- User specified five members per bloc: Europe, Asia, Americas and Other regions/Eurasia; a Russian-origin candidate should be included when feasible.
- User requested the best three screen/vision systems and best three voice systems to collaborate; selection must be benchmark-driven rather than assumed.
- User selected live screen understanding, natural voice, automatic collaboration and approval-before-actions as product preferences.
- User asked for the app and project documentation to be maintained in GitHub so multiple AI contributors can work from one source of truth.
- User approved preparing a private GitHub repository and supplied https://github.com/BigD2920/the-council.
- User later clarified that twenty AI members should actively help optimize The Council itself, with proposals presented for user approval.
- User requested a candidate-selection system where they can choose members, and emerging stronger models can be proposed as replacements for weaker members.
- User reiterated the fixed 5/5/5/5 split and preference for low dependence on US/Israeli technology.
- User approved beginning a runnable first version, placing work in the repository and making a real desktop app available.
- User requested that the app remain free and that updates eventually happen automatically in the background.
- User said they are busy and want the AI to carry out as much of the implementation as it can, while being honest about what is actually complete.
- User now explicitly requests that all Council-relevant requirements and decisions be documented in the repository so another AI can immediately understand and continue the project.

## Confirmed operating principles
- Dutch is the default UI and conversation language; English technical terms should be pronounced naturally in English in voice mode.
- Work method: inspect → understand → plan → implement → test → document.
- Do not rebuild or replace working systems without justification.
- Do not claim a build, test, install, upload or deployment succeeded unless verified.
- User approval is required for production changes, paid services, external data sharing, irreversible actions and new permissions.
- Keep an auditable decision history, changelog, test evidence, known limitations and rollback instructions.
- Protect secrets and never commit API keys, passwords, recovery codes, private screen captures or private transcripts.

## Important distinctions
- **Seat membership**: a permanent portfolio assignment within one geographic bloc; only user-approved same-bloc replacement changes membership.
- **Task failover**: temporary routing to another eligible model when an endpoint is unavailable; does not change seat membership or the 5/5/5/5 roster.
- **Candidate**: discovered model that is not necessarily legally accessible, API-enabled, benchmarked or active.
- **Active member**: model that has passed the applicable legal, privacy, security, capability and benchmark gates and has been explicitly approved.
- **Permission to connect**: user-approved provider/agent capability scope; not a blanket right to read all files, screens, microphone data or accounts.

## Open decisions (do not assume)
- Exact US-origin and Israel-origin concentration caps. Earlier documentation suggested possible defaults, but these remain proposals until the user confirms them.
- Whether remote sync/backend is needed, or local-first operation is sufficient for the first releases.
- Which external provider accounts the user will connect and which data scopes they will grant.
- Which visual design direction becomes the default.
- Which model candidates become the twenty active seats; benchmark and legal checks are still required.
- Whether any optional paid API is ever acceptable. Default assumption: no paid use without explicit approval.

## Implementation notes — not additional user commitments
- 2026-12-14: An experimental free-first chat path was added using Ollama installed on the user's own PC. The app discovers installed models and calls a fixed loopback endpoint. This is an implementation experiment, not a requirement that The Council must permanently depend on Ollama.
- The user has not yet supplied PC hardware details or confirmed which local model to use. Model recommendations should account for available RAM/VRAM and performance.
- The app does not bundle or silently install Ollama or download models. Users must install the runtime and choose/download a model themselves.


## 2026-12-14 — Shared workspace and project workflow
- User wants Claude-like projects: independent project context, instructions, chats and progress, while avoiding duplicate data entry.
- A single reusable personal profile should support relevant workflows such as vacancies, CVs and applications. Profile fields must be centrally maintained and reused with consent.
- Conversation logs should preserve user prompts and AI responses, with project association and search/export/retention controls planned.
- Long-running project work must continue while the user opens another project/window; show a professional, game-like progress bar with current phase, completed steps, blockers and results.
- Multiple desktop windows should share the same project state.
- Product goal: a unified AI workspace that brings together the useful capabilities the user relies on in Claude and other AI applications. This is a long-term parity goal, not a claim that every third-party capability can be reproduced or used without provider subscriptions/permissions.
- Privacy constraint: personal data is reusable but not indiscriminately broadcast to every model. Ask-first is the default until explicit project/provider permissions exist.

## 2026-12-14 — Owner decisions with Claude (thread "Maak The Council af")
- The Council must become the ONLY program the owner opens: a "super AI" that integrates all useful AI features (skills, plugins, projects, files, libraries of information and assets).
- Free cloud AIs with owner-made free accounts/keys are allowed for The Council (exception to "no API keys"). No paid AI services; the owner pays only for their existing Claude plan and has Gemini Pro via school.
- Claude (via Claude Code, owner's subscription) has a fixed seat, by default as chair writing the final answer (1 Claude request per round) to save Claude usage; free AIs do the bulk work.
- Gemini gets a fixed place too (AI Studio free key; `-latest` aliases preferred).
- Wanted: live activity panel showing what each AI is doing (built); in-app guidance on which models to add (small version built); specialist teams of ≥3 strong models per skill (voice, screen sharing, …); a regularly updated overview of AI strengths/weaknesses where a newly dominant model can be elected in.
- The Council should repair and improve itself (self-improvement loop with PRs and owner approval).
- Everything must be documented in this repository and the program itself must live here.
- Owner asked to be frugal with Claude usage (34% of the weekly limit on Monday evening): further features should preferably be developed by The Council itself.
- 2026-12-14 20:02: owner allows sharing personal info (life, work, study, health) with The Council; everything should be stored. Built: profile + memories go to the council per the "Standaard delen" setting. Employer (confidential work) documents still need a separate explicit yes. Owner also wants The Council to use this repository (self-improvement loop, not built yet).
- 2026-12-14 20:07: owner allows employer (work) documents too, to be handled with integrity: they may be stored in the owner's own PRIVATE repository so the council can consult them. Never store passwords or secrets. Recommended: a separate private knowledge repository, not this code repository (not created yet).
- 2026-12-14 20:07: the sidebar ("werkruimte") must stay visible while scrolling (built).
- 2026-12-14 20:09: Kandidaten page: bigger text, flags, clear plus/minus points, at least 3 specialists per task, filters per country, scanning for AIs instead of entering them by hand, and clear counts of how many members per region and which specialists are still needed (small version built in v0.12.0).
- 2026-12-14 20:16: use up to 20 council members while other models stay "on the bench"; it must be extremely easy and eventually manage itself, with the owner only monitoring (built in v0.13.0: rotation, bench substitutes, auto-arrange, daily self-management).
- 2026-12-14 20:52 (with Antigravity): owner added **a mobile version of The Council** to the roadmap/backlog (tracked in GitHub Issue #9). Target platform (Android/iOS, Tauri 2 Mobile vs PWA) and safe sync/key architecture remain open decisions to confirm before implementation; default paid budget stays €0.

## 2026-12-14 — Owner requirements on clickable recruitment, Top-3 specialist collaboration & Chat UX (with Antigravity)
- **100% clickable model recruitment & role assignment**: the owner reported that earlier preview screens did not make it obvious or clickable how to recruit models and assign roles. Every recruitment and role-assignment workflow must be immediately clickable, clear, and professional across *Council-leden* (Top-3 specialist teams + direct same-bloc seat recruitment), *Kandidaten* (AI Observatory cards with `＋ Aan raad`, `Op de bank`, and `＋ Geef rol` plus visual confirmation banners), and *AI-verbindingen*.
- **Always-on Top-3 collaborating specialists with constant error-checking and improvement**:
  - The owner explicitly requires **3 collaborating specialists per role** working together for the best possible result, **constantly checking each other for errors, hallucinations, and omissions and improving the final answer**.
  - Specifically highlighted by the owner:
    - **Top-3 Voicechat team**: best 3 models for voicechat collaborating in the background (independent answer → peer error-checking & critique → improved synthesis) while **1 active voice speaks** the verified final answer.
    - **Top-3 Screen Share / Vision team**: best 3 vision/screen-share models analyzing screens/screenshots independently, checking each other for mistakes and hallucinations, and producing one verified improved answer.
    - Additional Top-3 specialist teams for **Programmeren (Coding)**, **Strategie & moeilijke vragen (Reasoning)**, **Onderzoek & bronkritiek (Research)**, and **Documenten & analyse (Documents)**, selectable directly in Chat or auto-filled in 1 click.
- **Chat UX, screenshot workflow & non-interrupting message queue**:
  - **`Enter` sends a message** in Chat, Companion, Voice, and Screen inputs; **`Shift+Enter` inserts a newline** (respecting IME composition).
  - **Direct screenshot support in Chat**: users can attach (`📎 Screenshot`), paste from clipboard (`Ctrl+V`), or drag-and-drop screenshots directly in Chat. Attached screenshots are routed automatically to the Top-3 Vision/Screen specialists with prompt-injection guards and are never stored on disk by default.
  - **Non-interrupting Queued Messages (`Berichten in wachtrij`)**: while The Council is working, the user must be able to keep typing (without losing draft text or cursor position across live UI updates) and queue follow-up messages (including screenshots) that wait visibly above the composer — with collapse/expand, prioritize (`→`), edit (`✎`), and delete (`🗑`) controls — and send automatically once the running task finishes without interrupting it.
- **Repository persistence of owner prompts**: the owner explicitly asked that all of these requirements be recorded in the repository (`AGENTS.md`, `AI_CONTEXT_PACK.md`, `USER_REQUIREMENTS_AND_DECISIONS.md`, `01_PRODUCT_REQUIREMENTS.md`, `03_AI_COUNCIL_AND_BENCHMARKS.md`) so every future AI contributor automatically uses them without losing context. Raw private screenshots remain excluded from Git.



## Collaboration-first specialist cooperation — confirmed 2026-12-15
The user explicitly confirms that collaboration is the central principle of The Council. AIs must complement one another, share work, contribute ideas across specialties, check important work and come together to produce the strongest integrated result. They must not bottleneck one another, duplicate work unnecessarily or behave as isolated departments. Specialization means each AI is assigned work it is particularly good at; it does not mean other AIs are forbidden from helping. For example, graphic-design AIs should still contribute suggestions, critique, refinements and complementary assets even when the user is personally doing graphic work.

The user wants capability coverage that includes two complementary document creators, two graphic-design specialists and one dedicated video specialist, supported by reviewers and other relevant capabilities. These are desired specialist capabilities/team composition, not new permanent geographic seats. The existing twenty-seat 5/5/5/5 invariant remains unchanged.

The user asks that Claude and every future AI contributor read and follow this requirement when continuing app development. It must inform both the app's collaboration behavior and future engineering decisions. See COUNCIL_COLLABORATION_FIRST_SPECIALISTS.md for the detailed operating contract, role map, team patterns, anti-bottleneck rules and measurement requirements.


## Prompt Studio in Chat — owner proposal confirmed 2026-12-15
The user wants the chat composer to help turn rough requests into strong AI prompts, because prompt quality materially affects results. The preferred interaction is a prompt-improvement panel on the right side of the chat screen, accompanied by a small number of context-sensitive multiple-choice questions when important details are missing.

Product behavior requirements:
- Keep the normal chat composer fast and uncluttered. The helper should be visible beside the composer on wide screens and collapsible/accessible on smaller windows; it must not permanently consume half the chat area.
- Offer an explicit “Verbeter prompt” action and optionally a clearly labelled suggestion when useful. Never silently rewrite the user's text, replace their original, or send an improved prompt without the user's action.
- Ask only the few questions that materially change the result. Use concise multiple-choice options tailored to the task (for example: doel, doelgroep, gewenste output/formaat, stijl/toon, detailniveau, beperkingen, deadline or available materials). Do not show a generic long questionnaire on every message.
- Make answers optional. Include “maakt niet uit / kies zelf” and “weet ik nog niet” where appropriate; infer safe defaults only when reasonable and label assumptions.
- After answers, produce one clear improved prompt with objective, context, task, constraints, output format and success criteria where relevant. Preserve the user's intent, language, facts and constraints; do not invent facts or add unapproved personal data.
- Show a compact before/after or change summary so the user can see what was clarified. Provide actions to apply to composer, edit further, regenerate, or discard. Preserve the original draft and make undo/revert easy.
- Do not automatically execute, send, share files or trigger tools just because the prompt was improved. The user remains in control of sending and any external data sharing.
- The improved prompt should be task-aware and benefit from the Council's collaboration: a prompt specialist may structure it, while relevant domain specialists can point out missing requirements. Avoid making a slow multi-agent round mandatory for every keystroke; use lightweight local rules or one fast available model for routine refinement, with optional deeper collaborative refinement for complex/high-stakes tasks.
- Support templates or prompt profiles for recurring work (e.g. research, coding, documents, graphic design, video, planning), but keep them editable and do not lock users into rigid forms.
- Explain why a question is being asked when it is not obvious. Ask one question at a time when that is faster than presenting a compact set of independent choices.
- Keep prompt enhancement free-first, use already connected eligible models or local logic, and never call a paid endpoint or add a new provider without explicit approval. Respect provider permissions and project privacy settings.
- Record prompt versions only according to the user's chat/history settings. Do not retain hidden prompt drafts or send them to providers without the normal consent and provider controls.

Acceptance criteria for implementation:
1. A user can type a rough request and open a right-side prompt helper without losing draft text or cursor state.
2. The helper asks a small, relevant set of optional questions, not a fixed questionnaire.
3. The user can skip every question and still receive a useful improvement.
4. The generated prompt preserves the original intent and displays meaningful changes/assumptions.
5. Apply, edit, regenerate, discard and revert work predictably; no auto-send occurs.
6. The panel adapts to narrow windows and does not block the normal chat workflow or queued messages.
7. Provider use, privacy, cost and errors are transparent; if no model is available, a useful local/template-based fallback remains.
8. Tests cover prompt preservation, optional answers, no auto-send, undo/revert, responsive state and failure fallback.

This is a product requirement for Claude and all future contributors to consider in chat UX and multi-agent orchestration. The exact visual design and implementation approach remain open to implementation review; do not perform a broad chat rewrite.


## 2026-12-15 — Additional owner requirements

- Council roles must cover a broad ecosystem, especially capable researchers and testers/QA. All AIs can contribute across specialties; roles are not silos.
- AIs may proactively suggest new roles or specialization changes when backed by recurring need, clear responsibilities, candidate capability evidence and measurable outcomes. Owner approval is required before permanent role changes; temporary task roles may be used dynamically.
- The app must feel fast. Simple requests should not wait for a full Council round. Use complexity/risk-based routing, parallel complementary work, timeouts, cancellation, quota-aware failover and progressive results.
- Show clear live status of what the Council is doing and make AI questions/approval requests unmistakable and persistent until handled. Default user-facing answers should be concise, with optional expanded details.
- GitHub repository is the canonical shared source of truth for project-level instructions, requirements, decisions, architecture, work status, handoffs and test evidence. Record project instructions/decisions in the appropriate repo file/issue/PR during the same work session.
- This does not authorize putting all personal or confidential information in a code repo. Secrets, credentials, raw private conversations, sensitive personal data and employer-confidential materials must remain in appropriately secured private storage with scoped consent for any provider sharing.


## 2026-12-15 — Owner priority: automatic repository updates and Theme Studio
- Immediate priority: stop requiring manual installer downloads. The installed app should check, download, verify, stage, install and restart automatically from the canonical approved GitHub release, with visible progress and recovery.
- Distinguish installed-app binary updates, safe local development-workspace Git sync, and approval-gated self-improvement delivery. A source-code commit is not an installable binary; CI must build and verify releases. Never overwrite the running installation directly from arbitrary repository source.
- Council self-development must use isolated agent branches, tests, independent review and explicit owner approval before merge/release. Preserve uncommitted local work and other agents' changes.
- Settings must include an extensive Theme & Layout Studio: custom colours/HEX values, live preview, curated presets, light/dark palettes, accessibility controls, adjustable/reorderable sidebars and panels, chat width/density/typography, saved workspace layouts, import/export and reset.
- Delivery order: (1) reliable automatic updater/release pipeline, (2) safe repo sync and approval-gated self-improvement, (3) Theme & Layout Studio. These are requirements, not claims of existing implementation.


## 2026-12-15 — One synchronized Council across devices and self-improvement
- The owner wants the desktop PC, laptop and future phone to behave as one Council, with aligned approved software versions and a shared workspace.
- Separate three layers: platform-specific signed app releases from one version/source commit; conflict-safe workspace/data sync; and Git-based development collaboration. Never confuse a source-code sync with a runnable app update.
- Windows PC/laptop are first; design the data protocol and device identity/revocation model to support Android/iOS later. Respect mobile OS/store update rules; do not promise silent mobile installation where prohibited.
- Shared workspace should include approved projects, conversations, memories, preferences, knowledge references and task state. Keep device-specific settings, hardware/local model inventories, paths, caches and credentials local.
- Important records need revisions, conflict detection/resolution, tombstones and offline queues; last-write-wins must not silently erase concurrent edits.
- The Council should discover and benchmark new AI candidates, propose same-bloc replacements and improve its code through multi-agent isolated branches, tests, independent review and PRs. Exact 5/5/5/5 seats remain invariant; owner approves permanent membership changes, production merges, new permissions and paid spend.
- Detailed implementation program and main-branch audit: GitHub Issue #15. Requirements only; no cross-platform runtime completion is claimed.
