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
