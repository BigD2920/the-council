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
16. The central product priority is continuous optimization of The Council itself: the Council's specialist/member capability should work together with the separate App Builder development team to research, plan, build, test and improve the app, while preserving user approval gates. Shared coordination is foundational infrastructure, not the end goal.
17. The user wants many AI models and multiple providers/access routes, and wants GitHub Copilot usable from inside the app to help develop The Council. Providers (access routes/accounts) must be distinguished from the models they expose; current Copilot chat is not integrated into the app. The user is currently relying on this Copilot agent alone to lead the repository work.

## Conversation timeline (Council-specific)
- Initial project: separate AI collaboration desktop app named The Council, with twenty geographically represented AI members.
- User specified five members per bloc: Europe, Asia, Americas and Other regions/Eurasia; a Russian-origin candidate should be included when feasible.
- User requested the best three screen/vision systems and best three voice systems to collaborate; selection must be benchmark-driven rather than assumed.
- User selected live screen understanding, natural voice, automatic collaboration and approval-before-actions as product preferences.
- User asked for the app and project documentation to be maintained in GitHub so multiple AI contributors can work from one source of truth.
- User approved preparing a private GitHub repository and supplied https://github.com/BigD2920/the-council.
- User later clarified that twenty AI members should actively help optimize The Council itself, with proposals presented for user approval.
- 2026-12-15: The user emphasized that self-development is the most important goal: The Council must work on itself with the power of the Council plus the App Builder development team, and continuous optimization must remain central.
- 2026-12-15: The user showed a nonsensical final response from `allam-2-7b` after Gemini returned HTTP 503 and OpenRouter free quota was exhausted. They want dependable model/provider fallback, broader provider choice, and an in-app path to use Copilot for Council development. The screenshot suggests the current round may fall back to the first successful small model as final writer; this requires a verified code fix, not an assumed automatic update.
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

## 2026-12-15 — Shared agent coordination source of truth
- For Issue #20, the owner explicitly chose PR #21's atomic registry in the private `the-council-data` repository as the only shared task source of truth. The app's Samenwerking page must use that registry rather than maintain a parallel GitHub Issues workflow.
- The owner approved the existing GitHub credential with `Contents: Read and write` on only `BigD2920/the-council-data`. The registry stores task metadata, not private conversation content, credentials, or personal documents.
- Registry-based coordination is enabling infrastructure, not the finished self-optimization system: Council specialists and the App Builder team still need a separately scoped, owner-approved research → plan → build → test → PR workflow.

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

- 2026-12-14 (Claude thread): The Council must update itself automatically from the repo without the owner touching an update button or downloading versions. Owner chose: private repo + one GitHub key in the app (built v0.15.0, release on every merge into main).
- 2026-12-14: run on 2 PCs and a phone with versions and chats in sync. Owner chose "first only the 2 PCs" via a private data repo `the-council-data` (built v0.15.0, opt-in); the phone app comes later.
- 2026-12-14 21:56: wanted: an "Apps" tab for the owner's apps (TeamPulse, StudyBuddy, Webshop Projectplanner, …) where new apps can be developed with a dedicated Council dev team (3 specialists per role), Claude as lead. Scope proposal pending.
- 2026-12-14 22:04: Apps tab — owner chose the small version first. The development team is a separate team from the council with more roles (researcher and whatever app development needs), 3 specialists per role, Claude as leader (built v0.16.0 with 8 roles).
- 2026-12-14 23:09: owner wants ALL personal variables from every project stored in the separate private data repo (`the-council-data`) so the council knows them without re-entering (job help, work, study, …), and the council must keep track of everything. Example: "I want to earn money fast" should use location, realistic income, work situation, and household context stored privately. Built v0.17.0: knowledge files in `kennis/` of the private data repo + automatic remembering. Personal data never in this code repo.
- 2026-12-15 (owner decision — **PUBLIC code repo / PRIVATE data repo**): The owner intentionally made `BigD2920/the-council` **PUBLIC** to unlock unlimited €0 GitHub Actions builds (Windows + Android), while keeping `BigD2920/the-council-data` strictly **PRIVATE** for all personal data, chats, memories, knowledge files, and multi-device sync. Every AI contributor (Claude, ChatGPT, Copilot, Antigravity, local agents) must treat `BigD2920/the-council` as publicly readable worldwide: never commit real personal details (names, emails, pets, addresses, employer/school specifics, private transcripts, screenshots, audio, API keys, or tokens), always use generic fictional placeholders in tests/examples, and never add unsafe `pull_request_target` workflow triggers or expose GitHub Secrets on untrusted PRs.


## 2026-12-15 — Universeel gedeeld projectgeheugen voor alle AI's

De eigenaar beslist dat **iedere AI waaraan hij projectinformatie of instructies geeft, deze informatie duurzaam in de repository moet vastleggen**, zodat hij niet telkens dezelfde context opnieuw hoeft te geven en geen kennis in afzonderlijke AI-chats verloren gaat.

Dit geldt voor blijvende instructies, vereisten, prioriteiten, voorkeuren, ideeën, correcties, feedback, besluiten en relevante taakcontext van alle toegelaten AI-agenten.

Verwerkingsregels:
- Getrouwe, beknopte samenvatting; geen ruwe chattranscripten of verborgen redeneringen.
- Blijvende eisen/besluiten in dit bestand; algemene agentregels in `AGENTS.md` / `AI_COLLABORATION_PROTOCOL.md`; ideeën en kruisreviews in `AI_TEAM_ROOM.md`; concrete taken in de task registry/issues/PR's; voortgang en overdracht in `AGENT_HANDOFF.md` / `AI_ACTIVITY_LOG.md`.
- Nieuwe instructies die botsen met bestaande beslissingen worden als gedateerde correctie/vervanging vastgelegd; oude geschiedenis wordt niet stilzwijgend verwijderd.
- De agent bevestigt welk bestand en welke gedeelde commit/PR de informatie bevat. Lokale of chat-only notities zijn geen gedeeld geheugen.
- Als een agent niet kan schrijven/pushen, moet die beperking eerlijk worden gemeld; geen valse claim dat de repo is bijgewerkt.

Privacy: `BigD2920/the-council` is publiek en mag nooit echte persoonsgegevens, privégesprekken, screenshots/audio, vertrouwelijke bestanden of geheimen bevatten. Persoonlijke of vertrouwelijke context hoort uitsluitend in de private `BigD2920/the-council-data`-repository of beveiligde lokale opslag, met passende toestemming en toegangscontrole. Als een AI geen veilige toegang heeft, moet die om een veilige route vragen en mag die data niet naar de publieke code-repo kopiëren.
