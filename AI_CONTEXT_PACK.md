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
- **Highest product priority: continuous self-optimization.** The Council's own members/specialists and the separate App Builder development team must cooperate to research, plan, implement, test and improve The Council itself. The GitHub coordination board is only enabling infrastructure, not the finished self-improvement system. Current self-work still uses Claude Code as the code executor; do not claim that all Council/App Builder agents are already orchestrated for repo edits.
- The owner wants multiple model providers and access routes, not just a long model list, and wants to address GitHub Copilot from inside The Council to help develop the app. **Copilot is not currently an in-app chat or code provider**: GitHub Models is a separate API/catalog route, and the current repository self-work executor is Claude Code. Treat Copilot CLI/agent integration as a future scoped task requiring explicit capability, permission, and cost checks.
- Projects have their own instructions, files, tasks, conversations and progress, while relevant personal information is entered once and reused with consent.
- Long-running work continues while the user opens other windows/projects; show trustworthy progress, phase, blockers and outputs.
- Keep the system free-first: €0 paid-service budget by default. Free tiers may expire or change; do not promise unlimited free access.
- **Top-3 collaborating specialist teams per role (always-on peer error-checking)**: the user explicitly wants Top-3 specialist teams for **Voicechat** (1 speaking voice, 3 specialists checking and improving each other for errors), **Screen Share / Vision** (3 vision specialists checking each other for errors/hallucinations), **Coding**, **Reasoning/Strategy**, **Research**, and **Documents** — all clickable to recruit, assign roles, promote, remove, or auto-fill.
- **Chat ergonomics & non-interrupting message queue**: `Enter` submits messages (`Shift+Enter` inserts a newline), users can upload/paste (`Ctrl+V`)/drag screenshots directly into Chat (analyzed by the Top-3 Vision team, never stored on disk by default), and users can keep typing and queue follow-up messages (`Berichten in wachtrij`) while The Council is working without interrupting the active run.
- User wants comprehensive logs, memory, voice chat, live screen sharing, a small floating companion, safe background updates, and a future **mobile version** (tracked in GitHub Issue #9).
- The user wants any capable AI to understand the repository quickly and contribute without re-discovering the project.

## Mandatory interruption-resilience rules
- Before coding, every AI writes a scoped plan, acceptance criteria, expected files, risks, dependencies, tests and rollback into its PR/issue.
- Commit and push coherent checkpoints regularly: after meaningful milestones and no later than about 15 minutes of active work or 3–5 changed files, whichever comes first. Avoid meaningless micro-commits.
- Keep PR/issue status and `AGENT_HANDOFF.md` current; append factual events to `AI_ACTIVITY_LOG.md`.
- If free quota, context limit, timeout or session failure is approaching, stop new scope, commit/push safe work, and publish an exact handoff: branch, base, remote commit SHA, files, unfinished work, tests/CI, blockers and next action.
- A replacement AI must verify the remote state and latest commit before continuing. Never assume an unpushed local change exists.
- If GitHub is unavailable, state that the handoff is local-only and not yet shared. Never claim automatic failover or unlimited free usage.
- Full requirements are in section 6A of `AI_COLLABORATION_PROTOCOL.md`.

## Shared agent communication
- `AI_TEAM_ROOM.md` is the shared asynchronous space for ideas, peer reviews, improvements, counterarguments, experiments and decisions. Every agent must read recent entries and contribute useful updates; the owner should not have to relay messages between AI chats.
- It complements (does not replace) issues/task registry, PR reviews, `AGENT_HANDOFF.md` and `AI_ACTIVITY_LOG.md`. It does not itself dispatch agents or provide real-time notifications.

## Current coordination decision
- For Issue #20, PR #21's atomic registry in `BigD2920/the-council-data` is the sole shared task source of truth; the Samenwerking page must be a client of that registry, not a second GitHub-Issues workflow.
- The registry and UI only coordinate work; they do not themselves dispatch Council/App Builder agents. The owner approves changes and merges.
- See `AGENT_HANDOFF.md` for current PR/branch state, validation and provider-quality follow-up.

## Mandatory think tank peer review and owner reporting

- All contributors, including ChatGPT and Claude when actually available/activated for Council work, must independently review one another's meaningful PRs and proposals. Authors never count as their own independent reviewer.
- Reviewers must challenge assumptions, inspect the exact current diff/head SHA, seek counterexamples and security/privacy/test gaps, and record actionable findings. High-risk changes need two independent reviewers where available.
- Follow `docs/THINK_TANK_OPERATING_STANDARD.md` for the review cycle, weighted 0–10 AI scorecard, evidence rules and concise owner-report format.
- Every substantive Council update to the owner ends with one short overview: ACTIE VOOR JOU, SITREP, AI-RAPPORTKAART (average, sample count, N/B if insufficient evidence), and only genuinely merge-ready PRs.
- A GitHub instruction does not dispatch an AI or prove it participated. Never claim a Claude/other-agent review without an actual review artifact. Claude remains subject to explicit activation/availability; do not silently consume reserved capacity.
- The scorecard rewards verified quality, evidence, testing, safety, useful peer review and handoff—not message volume or fast approvals. Unavailable agents are N/B, not zero.

## User control and privacy
- Ask before paid services, broad external data sharing, sensitive permissions, irreversible actions, production changes and releases.
- Personal data may be centrally reusable but must not be sent to every provider automatically. Default to ask-first, least privilege and per-project/provider scope.
- **Public code repo / private data repo**: `BigD2920/the-council` is **PUBLIC** (for unlimited €0 GitHub Actions builds). Never commit the user's personal profile, real names/PII, job/school details, private chat content, private screenshots, secrets, API keys, or local database into `BigD2920/the-council` — all personal data and device sync live exclusively in the separate **PRIVATE** repo `BigD2920/the-council-data` or local device storage. Never introduce `pull_request_target` or expose secrets on untrusted PRs.
- The user is the final approver. AI suggestions are not approvals.

## Repository snapshot — verify before acting
- Repository: https://github.com/BigD2920/the-council (**PUBLIC** since 2026-12-15; personal data & sync live in the separate **PRIVATE** repo `BigD2920/the-council-data`).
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


## Council als één team — productdoel
- The Council moet uiteindelijk krachtiger zijn dan één losse AI door gespecialiseerde agents, gedeelde projectkennis, taakorkestratie, onafhankelijke kritiek, tests en gecontroleerde zelfverbetering. Dit moet met benchmarks worden bewezen; meer agents is niet automatisch beter.
- Raadpleeg `AI_TEAM_ROOM.md` sectie 13 voor de gewenste multi-agent architectuur, deliberatiecyclus, geheugen/provenance, quota-bescherming, benchmarkstrategie en gefaseerde roadmap.
- Council-runtime is een afzonderlijk systeem van de vier externe ontwikkel-AI-chats. Beschikbaarheid van ChatGPT/Antigravity/Claude/Copilot mag nooit worden verward met beschikbaarheid van in-app agents.
- Claude-capaciteit is door de eigenaar gereserveerd voor werk, school en real-life. Dispatch Council-werk naar Claude alleen na expliciete toestemming voor die concrete taak. ChatGPT en Antigravity zijn momenteel de beoogde actieve ontwikkelcapaciteit, maar hun beschikbaarheid moet per sessie worden bevestigd.
- Bouw eerst betrouwbare orchestratie, taakstatus, claims, handoffs en bewijs; pas daarna complexe autonome zelfverbetering. Eigenaar behoudt merge-, release-, permissie- en kostencontrole.


## Open AI brainstorm — Council self-development
- The shared discussion and independent research task is in section 14 of `AI_TEAM_ROOM.md`.
- All coding/research agents should independently critique PR #116, add evidence-backed alternatives and reply to other contributors there; do not send every idea to the owner as separate chat messages.
- The next synthesizer should review actual entries, preserve dissent and produce an improved architecture/voice decision matrix. This is asynchronous documentation, not automatic agent dispatch.


## Strikte werkstructuur voor alle AI-bijdragen
- Volg sectie 15 van `AI_TEAM_ROOM.md`: canonieke bronnen, verplichte startprocedure, bijdrageformat, statusbewijs, branch/claim/PR-regels, testbewijs en brainstorm→synthese→ADR→prototype→implementatie.
- FreeBuf, Kilo en volgende agents: plaats onafhankelijke ideeën in sectie 14, gebruik het format uit 15.3, bekritiseer elkaar inhoudelijk en stuur geen losse brainstormberichten naar de eigenaar.
- Een synthesizer bundelt alleen echte bijdragen; geen verzonnen agentactiviteit. Statussen vereisen bewijs en timestamp.


## Verplichte denktankwerkwijze — niet overslaan

Iedere agent die aan The Council werkt, moet vóór werk de volledige instructies in AI_TEAM_ROOM.md sectie 9 en docs/THINK_TANK_OPERATING_STANDARD.md lezen. Dit geldt ook voor ChatGPT, Claude, Copilot, Antigravity, Kilo, FreeBuff, Android Harness, Gemini/Gemini CLI, Cline/OpenHands en Council-runtime agents wanneer zij daadwerkelijk worden ingezet.

De standaard is operationeel: één lead/auteur, onafhankelijke product/architectuurreview, adversarial review en testverificatie; agents beoordelen en verbeteren elkaars werk op de actuele PR-head SHA; hoge risico's krijgen twee onafhankelijke reviewers waar beschikbaar; agentstatussen en scores vereisen bewijs; UNKNOWN/STALE en N/B zijn geldige uitkomsten; agents werken door tot klaar of een echte toestemming-/toegangs-/veiligheidsblocker; quota-uitval leidt tot een concrete remote handoff, niet tot een verzonnen actieve status.

De Team Room is gedeeld asynchroon projectgeheugen, geen live agent-dispatch. Lees de meest recente teamupdates en rapporteer ontbrekende toegang eerlijk.


## Gelijkwaardige denktank — bindende interpretatie

De Council werkt niet met vaste lead-, reviewer-, architectuur- of testrollen. Alle AI-deelnemers zijn gelijkwaardige leden. Iedereen denkt mee, onderzoekt, bouwt waar mogelijk, test, controleert, reviseert en verbetert het werk van iedereen. Een eerste auteur heeft geen exclusief eigenaarschap en mag niet als onafhankelijke reviewer van eigen werk tellen.

Iedereen mag zelfstandig open verbeterpunten oppakken, voorstellen doen en periodiek met andere leden een gezamenlijk, onderbouwd voorstel aan de eigenaar presenteren. Elkaar scoren is wederzijds en ontwikkelingsgericht: concrete bewijzen, verbeteradvies, gemiddelden met aantallen en N/B wanneer bewijs ontbreekt. Zie AI_TEAM_ROOM.md sectie 10; deze correctie vervangt eerdere tekst over vaste taakrollen.


## Proactieve AI-voorstellen en eigenaarstem

Alle AI-leden moeten uit eigen initiatief concrete verbeterideeën, risico's en experimenten indienen in de centrale voorstel-inbox. Zie AI_TEAM_ROOM.md sectie 11. Elk voorstel bevat bewijs, alternatieven, impact, kosten/privacy/security, testplan en terugdraaiplan. Andere leden beoordelen onafhankelijk en stemmen SUPPORT/OPPOSE/ABSTAIN met argumenten en confidence. Stemmen tonen consensus maar vervangen geen feiten of het besluit van de eigenaar. Alleen de eigenaar kan APPROVED/REJECTED/DEFERRED kiezen. Geen stilzwijgende goedkeuring, automatische uitvoering of timeout-approval. Gelijkwaardig initiatief geldt voor ieder lid.
