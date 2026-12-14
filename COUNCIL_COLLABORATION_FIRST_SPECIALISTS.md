# The Council — collaboration-first specialist system

Version 1.0 · 2026-12-15
Status: owner-confirmed product requirement and implementation contract

## Core principle

The Council is one coordinated team, not a queue of isolated AI workers. Specialists contribute their strongest skills while actively helping one another. A specialist must not become a bottleneck, gatekeeper or reason to stop useful parallel work. Do not duplicate the same full task across two or three agents merely to create the appearance of checking. Divide work into complementary contributions, keep compatible work moving in parallel, and combine the strongest evidence and ideas into one coherent outcome.

## Collaboration lifecycle

1. **One shared goal and brief.** The coordinator states the requested outcome, constraints, deliverable, urgency, available tools and known context. Participants receive the same relevant brief and shared working context, within approved data permissions.
2. **Skill-based, open contribution.** Choose participants by demonstrated capability for each subtask, not rigid job titles. Any member may contribute a useful idea, critique, visual concept, technical observation or improvement outside its primary specialty. A graphic specialist may improve a document's layout; a document specialist may improve a presentation's clarity; a coder may improve a workflow proposal. Specialization guides who leads, never who is allowed to help.
3. **Parallel complementary work.** Split the task into independent or loosely coupled work packages with clear ownership and interfaces. Start them in parallel when safe. Avoid serial hand-offs where the next AI waits unnecessarily. Share intermediate findings early; unblock others and request help when needed.
4. **Cross-pollination during execution.** Participants can review and build on each other's intermediate work. Credit useful contributions in the activity record. Do not protect a role's territory or reject an idea because it came from another specialty.
5. **Risk-based independent checks.** Check important claims, calculations, citations, code, visual consistency and deliverables. Reviewers inspect the actual work and evidence, not merely say “looks good”. A reviewer must add value, not repeat the author's work line by line. Use a second reviewer when risk justifies it; do not mechanically triple-check every trivial action.
6. **Constructive disagreement.** Surface conflicting assumptions and evidence. Run a focused test, comparison or targeted review. Record what was accepted, changed or rejected and why. Do not let disagreement stall unrelated work; continue safe independent tasks while a specific issue is resolved.
7. **Synthesis, not vote-counting.** The coordinator combines the best compatible contributions into one result, removes contradictions and duplication, checks it against the original brief, and identifies remaining uncertainty. Do not select an answer merely because more AIs agree.
8. **Final quality gate and delivery.** An appropriately independent reviewer checks the integrated result against acceptance criteria. Deliver one clear, usable result with sources/evidence, limitations and next steps.

## Anti-bottleneck and anti-duplication rules

- No specialist has an exclusive veto over another specialty's contribution. Only user-approved safety, privacy, cost and release gates can block an action.
- Route around unavailable, slow, quota-limited or low-confidence members using eligible alternatives, while reporting substitutions. Do not wait indefinitely for one AI if the task can progress safely without it.
- Keep one accountable owner per work package, but allow other members to contribute, critique and improve it. Shared ownership of the overall outcome does not mean ambiguous ownership of edits.
- Do not ask multiple agents to independently produce the same entire deliverable unless a genuine blind comparison is useful. Prefer different perspectives, subcomponents or review questions.
- Avoid duplicate tool calls, repeated research, redundant file edits and conflicting commits. Share findings and cite their source once in the shared task record.
- Make review proportional to risk, novelty and impact. Routine low-risk work can use lightweight checks; high-risk security, privacy, data, financial, provider-permission and production changes require stronger independent review.
- If blocked, state the exact blocker and smallest needed input, then continue non-blocked work.
- The coordinator owns momentum, integration and clear decisions; it must not become a single point of failure. Delegate integration support and keep task state visible.

## Specialists are capabilities, not silos or extra seats

The twenty permanent geographic seats remain exactly 5 Europe / 5 Asia / 5 Americas / 5 Other regions-Eurasia. Specialist roles are an overlapping capability layer, not additional permanent seats. One model may hold several specialties; any model may assist outside its primary specialty when it can add value. Select task participants dynamically using measured performance, available tools, reliability, latency, privacy permissions, cost and current availability. The strongest candidate is not automatically usable if its tool or data permissions are absent.

Initial capability map (roles may overlap and evolve):

- **Software & technology:** architecture, implementation, debugging, QA/testing, automation/integrations, security/privacy, databases/infrastructure.
- **Graphic design & visual communication:** branding, illustration, composition, typography, UI/UX, diagrams, infographics and presentation visuals. At least two strong graphic-design contributors should be available for collaborative visual work, with other specialists welcome to improve the result.
- **Documents & publishing:** at least two complementary document creators (e.g. reports/Word and PDF/manuals/forms/publications), plus editing, technical writing, data/spreadsheet and layout expertise. The two creators divide production work by strength or section; a reviewer checks the integrated document. Graphic specialists may improve visual hierarchy and diagrams.
- **Video & motion:** at least one dedicated video specialist, supported where useful by motion/animation, audio, scripting/storytelling, captioning and visual QA capabilities.
- **Research & knowledge:** research, source criticism, fact-checking, synthesis, data analysis and document extraction.
- **Strategy & operations:** strategy, project coordination, business/product thinking, process improvement and decision analysis.
- **Communication & interaction:** writing, voice/conversation, transcription, translation, presentation and accessibility.
- **Visual intelligence & computer operation:** image/screen understanding, live screen assistance, visual QA and approved computer-operation workflows.

These counts describe desired capability coverage and team composition, not a rigid headcount or a restriction on cross-specialty contributions. The user explicitly expects graphic AIs to contribute even when the user is personally doing graphic work; they can suggest, critique, refine or create complementary elements rather than being excluded.

## Team assembly patterns

- **Documents:** two document creators divide complementary production work; language/technical/layout specialists contribute where useful; an independent reviewer checks accuracy, structure, formatting and completeness. Graphic specialists can improve visual hierarchy and diagrams.
- **Graphic design:** two designers explore complementary directions or divide visual components; UI/UX, branding, writing or research specialists may improve clarity and consistency; QA checks legibility, alignment, typography and export correctness.
- **Video:** video specialist leads the edit/story; motion, audio, script, caption or graphic contributors support as needed; review checks pacing, continuity, sound, text and export. Do not claim video production is possible until an actual compatible tool is connected.
- **Software:** architect clarifies interfaces; developers work on separable modules in parallel; QA/security reviewers inspect actual changes and tests; one integration owner resolves conflicts.
- **Research:** researchers cover distinct sources/questions; source critic and fact-checker challenge evidence; analyst synthesizes; coordinator produces a concise, traceable conclusion.
- **Voice and screen vision:** up to three complementary specialists may collaborate; keep one active speaking voice where appropriate, while other specialists critique and improve the response. Never imply that three models must all speak or block real-time interaction.

## Measurement and honest capability claims

- Maintain role-specific scorecards based on repeatable, relevant tasks. Separate model reasoning quality from tool-enabled practical output and collaboration quality.
- Track task success, factual/technical accuracy, instruction adherence, creativity where relevant, consistency, latency, reliability, tool success, review value, integration quality and resource/cost use.
- Label each score measured, estimated or unknown; store benchmark version, date, task set, sample size, evaluator and evidence. Synthetic benchmark results are not proof of real-world capability.
- “Worldwide Top 3” may be claimed only when a sufficiently broad, current, comparable candidate pool has actually been tested. Otherwise label it “Top 3 tested” or “insufficient evidence”.
- Tool availability is distinct from model intelligence. A model cannot create/edit a file, image or video merely because it has the relevant specialty label; show required connected tools, permissions, formats, limits and cost before assignment.

## Task record and user-facing transparency

For each meaningful collaborative run, record the shared goal; coordinator; participating models and assigned contributions; selection rationale; tools/permissions used; work packages and owners; hand-offs/blockers; review findings and fixes; disagreements and resolution; final synthesis; evidence/outputs; confidence and limitations; elapsed time and resource/cost usage. Avoid storing raw private data or sending it to providers without required consent.

Show progress by work package, not a misleading single spinner. Show which AIs are contributing, reviewing or waiting, what is complete, what is blocked and why, and the next integration milestone. Allow useful work to continue while one contributor is unavailable. The final deliverable should be the best combined result, not a pile of disconnected AI answers.


## Expanded role ecosystem and self-proposed roles

The capability map is deliberately open-ended. The Council should support a broad, discoverable role catalogue, including at minimum:
- **Research:** web/open-source research, academic research, market/industry research, source verification, literature review, competitive analysis, investigative research, data research and research synthesis.
- **Testing & quality:** software QA, automated testing, manual/exploratory testing, regression testing, usability testing, accessibility testing, performance/load testing, security testing, compatibility testing, fact-checking, document QA, visual QA and acceptance testing.
- **Engineering:** product/solution architecture, frontend, backend, desktop/native, database, DevOps/release, integrations/API, automation, security/privacy and debugging.
- **Design & media:** UX research, UI design, graphic design, branding, illustration, diagramming, presentation design, video editing, motion graphics, animation, audio, voice and captioning.
- **Knowledge & communication:** technical writing, editing, documentation, translation, summarization, teaching, presentation, transcription and accessibility.
- **Business & operations:** product management, project management, strategy, process optimization, operations, finance analysis, legal-information research (not legal advice), risk analysis and customer research.
- **AI operations:** model evaluation, prompt engineering, orchestration, agent/tool integration, benchmark design, data governance, privacy review and cost/latency optimization.

This is not a closed list. Any AI may propose a new role or a specialization split/merge when it identifies a real recurring need. A role proposal must include its purpose, boundaries, expected outputs, required tools, evidence of demand, candidate models, overlap with existing roles, measurable success criteria and estimated resource cost. The Council should compare it against existing capabilities, avoid role proliferation and present it to the owner for approval before making it permanent. Temporary task roles may be created dynamically without changing the permanent roster.

All members remain free to contribute outside their assigned role. Roles are routing hints and accountability labels, not permissions or silos.

## Speed, responsiveness and communication UX

- Optimize for useful first response and perceived responsiveness, not maximum number of model calls. Do not make a full Council round the default for every simple user request.
- Classify tasks by complexity and risk. Simple questions use one fast suitable member; moderate tasks use a small complementary group; complex/high-impact work uses broader parallel collaboration and risk-proportional review.
- Start independent subtasks concurrently where safe. Apply timeouts, cancellation, bounded retries, quota-aware fallback and partial-result synthesis. A slow or unavailable member must not hold the whole task hostage.
- Stream or show a concise acknowledgement quickly, then visible stages such as planning, researching, building, testing and synthesizing. Show which AI is doing what, whether it is waiting, and the next expected event. Do not show fake progress or invented ETAs.
- Any question or approval request from an AI must become an unmistakable, persistent in-app notification/task card, not be buried in a long chat response. Include who is asking, the exact question, why it is needed, urgency/blocking status and clear answer/approve/skip actions. Keep it visible until answered or dismissed, and provide a notification badge/sound only according to user settings.
- Prefer concise user-facing answers by default: result first, key evidence/risks, then optional details. Avoid dumping every agent's raw response. Provide expandable logs/details and a “show full reasoning summary / contributions” affordance without exposing hidden chain-of-thought.
- Allow user-configurable verbosity and collaboration depth. Do not confuse concise delivery with shallow internal work; the Council can do thorough research and testing while presenting a short synthesis.
- Record latency by stage and provider, identify bottlenecks, and benchmark end-to-end task completion. Optimize actual wall-clock time, not merely individual model speed.

## Project instructions and durable source of truth

- The GitHub repository is the canonical shared source of truth for **project-level** requirements, decisions, architecture, prompts/templates, implementation status, issues, handoffs, test evidence and AI activity that contributors need to continue the project.
- When the owner gives a project instruction or makes a decision, the responsible agent must capture a concise, sanitized entry in the appropriate repo document/issue/PR during the same work session, then confirm what was recorded. Do not silently rely on chat history as the only record.
- Agents must read the current project context and check for newer decisions before acting; resolve conflicts by honoring the latest explicit owner decision and documenting the resolution.
- Keep repo records structured, deduplicated and append/update the correct source document rather than copying the same instruction into every file.
- The repository is not a dumping ground for all personal or confidential data. Never commit credentials, API keys, raw private conversations, personal secrets, private health data, employer-confidential material or unrestricted personal files. Such data belongs only in an appropriately secured app/private store or separately permissioned repository, with explicit scoped consent before provider sharing. The repo remains canonical for project instructions and project data, not a blanket mirror of the user's entire life or local app database.
- Distinguish user-approved requirements from AI proposals, assumptions and unverified implementation claims.

## Coordination integrity: agents must not work against one another

The Council must coordinate writes and task ownership so contributors cannot unknowingly overwrite, duplicate, invalidate or block one another.

- **Shared task registry:** before substantive work, every agent claims a task with a unique task ID, goal, owner, status, branch/PR, files or resources it intends to touch, dependencies, expected deliverable and acceptance criteria.
- **Conflict detection and file ownership:** overlapping edits to the same file/module/resource require explicit coordination. Prefer separate files/modules and clear interfaces. If overlap is unavoidable, designate one editor/integrator and have others submit review notes or patches against a clearly defined hand-off; never race-write the same file.
- **Branch isolation:** agents work on dedicated branches/worktrees and submit PRs. Never force-push, overwrite, amend another agent's work, or commit directly to another agent's branch without explicit coordination and authorization.
- **Dependencies and hand-offs:** record what another task needs, who owns it and when it is ready. A dependent task must not assume upstream work is complete until the owner reports completion with evidence.
- **Concurrency control:** use atomic task claims/leases for shared resources where supported. Claims have an expiry/heartbeat so abandoned or crashed agents do not lock work forever. Before reclaiming an expired claim, check the latest branch, PR and activity record; never infer abandonment from silence alone.
- **Integration ownership:** one named integrator resolves merge conflicts and validates the combined result. Contributors must communicate interface changes early and avoid incompatible assumptions.
- **No destructive competition:** do not delete, revert, disable, replace or invalidate another agent's work without an explicit linked reason, evidence and coordination with its owner. If a change conflicts, pause only the conflicting part and continue independent work.
- **Escalation:** when agents disagree, create a concise conflict record (decision needed, competing proposals, evidence, impact, owner). Continue safe independent work; do not silently override or let a disagreement deadlock the whole project.

### Mandatory progress reporting

Every agent must report observable work in the shared task registry/activity log:
1. **Claimed / started:** task ID, objective, owner, branch/PR, files/resources, planned approach and acceptance criteria.
2. **In progress:** concise milestone updates when state materially changes; report what is completed, what is next and whether another task is blocked. Do not spam every keystroke.
3. **Needs input / blocked:** exact question or blocker, who must respond, why it blocks, what can continue meanwhile. Surface user-facing questions as persistent visible notifications.
4. **Review:** link the PR/commit, summarize changed files, list tests actually run and known risks.
5. **Completed:** explicitly mark done only when acceptance criteria and required tests/reviews are met; link commit/PR/evidence and state any remaining limitations.
6. **Paused / cancelled / failed:** report why, current safe state, unfinished work and hand-off owner. Never leave a task appearing active or complete when it is not.

The user-facing activity view should distinguish queued, claimed, in_progress, blocked, review, done, failed, paused and cancelled; show agent, task, current action, last update, next step and blockers. Stale activity must be visibly marked stale rather than presented as live. Completion requires evidence, not an agent's unsupported done message.


## Decision rail, concise answers and voice-first interaction

Do not make the user hunt through long assistant messages for questions or approval requests. Put all pending questions, choices, blockers and approvals in a persistent decision rail beside the conversation. It stays visible while chat scrolls, shows an unread/pending count, and prioritizes blocking items. Cards identify the requesting agent/task, ask one clear question, explain why it matters, and offer direct choices plus safe skip/defer options.

The default chat response is concise and result-first. Detailed research, individual agent contributions, logs and technical evidence remain available in expandable details or linked artifacts rather than being dumped into the main conversation.

The user may answer by clicking multiple non-adjacent choices, typing shorthand, or speaking naturally (e.g. “1, 3, 4, and start”). Resolve shorthand only against unambiguous active cards; show the interpreted choices and allow correction. A “start” instruction applies only to the clearly identified approved task. Merges, releases, paid spend, external sharing and destructive actions still require explicit confirmation of the exact action.
