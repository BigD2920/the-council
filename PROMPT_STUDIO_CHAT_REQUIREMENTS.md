# Prompt Studio — Chat prompt improvement requirements

Version 1.0 · 2026-12-15
Status: owner-requested product requirement; implementation pending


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


## Owner clarification — automatic sidecar, continuous Council improvement and visual proposals (2026-12-15)

### Prompt improvement is a sidecar, never a chat reply
- The improved prompt must **not** be returned as an ordinary assistant message or inserted into the conversation as an AI response.
- It belongs in a dedicated side panel beside the chat composer (right by default on wide displays; left/right placement may adapt to available space and user preference). It must never consume the main chat's width unnecessarily.
- Detect the current draft and context and offer an improved version in that panel as the user types or pauses, with debounce/throttling and clear status. Do not send the draft to an external model just to react to every keystroke; use local lightweight analysis first and only invoke a connected model under the configured privacy/provider rules.
- Keep the original draft visible and untouched. The sidecar may show concise improvement suggestions, missing details and a few optional multiple-choice clarifications. It must not interrupt typing, steal focus, move the cursor, or post anything into chat.
- The user explicitly chooses whether to apply, edit, ignore or dismiss the suggestion. Applying only changes the composer draft; it does not send. Sending remains a separate user action.
- If there is no useful improvement, show no noisy panel or clearly indicate that the draft is already clear. Do not manufacture suggestions.

### The whole Council continuously improves The Council
- All eligible Council members should contribute to improving the product itself, not only answer end-user prompts. Maintain a continuous, coordinated product-improvement backlog and proposal pipeline.
- Use the full permanent Council as a source of ideas and expertise, while assigning work by capability and current availability. Do not force all members to run on every keystroke or every small task; use scheduled/event-triggered improvement cycles and parallel complementary work.
- Each AI can identify friction, bugs, accessibility gaps, UX opportunities, missing capabilities, performance issues and reliability risks. Members should share findings, challenge one another constructively and synthesize the strongest proposals rather than flooding the owner with duplicate suggestions.
- Proposals must be actionable and traceable: problem/evidence, user impact, proposed change, alternatives, risks, estimated effort, dependencies, tests/acceptance criteria and contributing/reviewing AIs. Separate observed defects from hypotheses and speculative ideas.
- The app should surface a tidy improvement inbox with prioritization, deduplication, status and clear actions: approve, reject, request changes, defer, or open a visual preview. The user remains the product owner.
- No AI may silently edit the live application, merge branches, publish a release, change permanent roster seats, spend money, expose private data or perform destructive actions. Approval gates remain mandatory for code changes/merges/releases, paid services, external sharing and sensitive operations.

### Visual proposal workflow
- AIs should be able to provide visual examples when proposing UI/UX improvements: alternative screen layouts, annotated mockups, component concepts, interaction states and before/after comparisons.
- Show visual proposals in an isolated preview/gallery with a short explanation of the problem solved, trade-offs and affected screens. The user can approve, reject, request refinements or compare alternatives.
- A visual mockup is a proposal, not a live UI change. Approval authorizes the next defined implementation step only; it does not automatically merge or release code.
- Use image/design tools only when actually connected and capable. If no compatible visual tool is available, label the output as a wireframe/specification rather than pretending a finished asset exists.
- Keep versions and decisions so the Council can learn from accepted/rejected/refined proposals without repeatedly presenting the same idea. Respect privacy and retention settings.

### Full active Council and substantial backup bench
- Preserve exactly 20 permanent geographic seats: 5 Europe / 5 Asia / 5 Americas / 5 Other. A large candidate/backup bench is additional to those permanent seats, not a way to silently change the 20-seat invariant.
- Recruit and maintain many qualified backup candidates across regions, specialties and providers where legally accessible and technically usable. Track them separately from permanent members, including capability evidence, provider/tool requirements, availability, free-tier/quota status, latency, reliability, privacy and cost.
- Automatically route eligible work to suitable backups when a permanent member is unavailable, slow, quota-limited or failing. Keep work moving and report substitutions; do not imply a backup is active until it has actually been selected and invoked.
- Keep multiple qualified alternatives for critical capabilities where possible. Do not claim a “full” or “large” bench based only on catalog entries: distinguish discovered, tested, connected, available and currently active candidates.
- Prefer free/local options, never incur paid usage or add paid providers without explicit owner approval, and do not bypass legal, regional, provider or quota restrictions.

### Acceptance criteria added
9. The prompt helper appears as a separate sidecar, never as an assistant chat reply; applying a suggestion edits only the unsent composer draft.
10. Draft typing, cursor, focus and message queue remain intact while the sidecar updates.
11. The Council can create deduplicated, evidence-backed product-improvement proposals without requiring all 20 members for every cycle.
12. Visual proposals can be previewed, compared, refined, approved or rejected without changing the live app.
13. Approved proposals enter a tracked implementation/review workflow; no silent code changes, merges or releases occur.
14. Permanent 20-seat geography remains intact while a separately measured backup bench is maintained and used for failover.
15. UI clearly distinguishes discovered, tested, connected, available, active and backup AI candidates; no inflated roster/availability claims.


## Owner clarification — compact answer layout and rapid decision rail (2026-12-15)

The user explicitly dislikes scrolling through long AI answers to find questions or decisions. The chat must separate **the useful answer** from **questions and actions requiring the user's attention**.

### Persistent decision rail beside the conversation
- Render questions, multiple-choice decisions, approvals and blockers as compact, persistent cards in a dedicated side rail (right by default on wide displays; user may move it left; collapsible on narrow displays).
- Keep these cards visible while the user scrolls the conversation. Show a clear badge/count for unanswered items and sort blocking/urgent items first.
- Each card must show: short title, requesting AI/task, one-sentence reason, choices with large click targets, optional “other / tell me” and “skip / decide later” where safe, plus a clear consequence/impact label.
- Support selecting multiple choices and a single compact “Apply / start” action when the choices form one decision. Example: the user can click options 1, 3 and 4 and then say or click “OK, begin”.
- Do not force the user to scroll to the bottom of a long response to answer a question. Do not bury important questions in prose.
- Keep a compact conversation answer by default: outcome first, then only essential rationale, risks and next action. Put detailed research, agent-by-agent contributions, logs and long explanations behind expandable sections or separate artifacts. Never discard detail; make it available on demand.
- Provide sensible answer-length controls (concise default, normal, detailed) and remember the preference within the app.

### Voice and shorthand decision input
- Support voice chat / push-to-talk or a clearly accessible microphone action for answering pending decision cards.
- The user can speak natural shorthand such as “1, 3, 4, en oké, begin er maar aan”. Resolve the numbers against the currently visible, still-pending card(s), read back the interpreted selection briefly, and apply it when the intent is clear.
- Accept equivalent typed shorthand. Maintain a visible transcript/interpretation so the user can correct misrecognition.
- If there are multiple cards with overlapping numbering, ambiguous references, or a consequential action (merge, release, paid spend, external sharing, destructive change), ask for explicit confirmation of the exact action before execution. Voice recognition alone is not authorization for high-impact actions.
- “Begin” authorizes only the clearly identified, already-approved task scope. It must not silently approve unrelated cards or expand scope.

### Acceptance criteria
1. A pending question remains visible in the side rail while scrolling a long conversation.
2. The user can select non-adjacent options (e.g. 1, 3, 4), see a compact selection summary and start the approved task.
3. Voice and typed shorthand resolve against the active card, with ambiguity handling and a visible transcript.
4. High-impact actions retain explicit confirmation gates.
5. Default answers are compact; full detail remains accessible without flooding the main chat.
6. Keyboard, mouse, touch and voice workflows are usable; the rail adapts to wide and narrow windows.
7. Tests cover card persistence, selection state, shorthand parsing, ambiguity, voice transcript correction and approval boundaries.
