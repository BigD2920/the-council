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
