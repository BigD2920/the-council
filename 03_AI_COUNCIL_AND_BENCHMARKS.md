# AI Council — membership, fairness and benchmark policy
Status: Candidate framework | Version 0.2.0

## Non-negotiable composition
The Council has exactly 20 active seats, split into four equal geographic blocs:
- Europe: 5 seats.
- Asia: 5 seats.
- Americas: 5 seats.
- Other regions / Eurasia: 5 seats.

The 5/5/5/5 split is a hard invariant, not a target or a score bonus. Every active seat has exactly one primary geographic bloc. A seat can be vacant temporarily if no eligible model meets the minimum quality, legal, privacy and access gates; the system must not silently fill it with a model from another bloc. Show vacancies clearly and keep recruiting candidates for that bloc.

## Fair representation and concentration controls
Geography is only one dimension. Track separately for every candidate: provider headquarters, model origin/development team where verifiable, ownership/control, hosting and processing region, API contracting entity, data residency, language coverage and relevant dependencies. Do not infer model origin solely from hosting region or brand.

User's stated preference: avoid excessive dependence on US and Israeli technology while keeping the four equal geographic blocs and choosing genuinely strong models. Translate this into configurable portfolio constraints:
- Prefer strong non-US candidates when benchmark performance is comparable.
- Avoid provider-family concentration; proposed default maximum: 2 active seats controlled by one provider group, unless the user explicitly overrides.
- Proposed default cap: at most 2 US-origin/provider-controlled seats across the whole Council, not 2 seats in the Americas bloc. The Americas bloc should actively recruit Canadian, Latin American and other eligible regional candidates as well as US candidates.
- Proposed default cap: at most 1 Israel-origin/provider-controlled seat across the whole Council; do not reserve a seat for Israel. If no Israeli candidate is selected, fill the relevant Other/Eurasia seat with a stronger eligible candidate from another underrepresented region.
- These are portfolio defaults to present in the settings and confirm with the user before enforcement. The 5/5/5/5 rule remains fixed.
- Never award or remove a seat because of nationality alone. Apply the same benchmark, safety, legal and privacy gates to all candidates.

The Americas geographic bloc is not synonymous with the United States. The Other/Eurasia bloc is not synonymous with Israel. Candidate searches must deliberately include Canada, Latin America, Africa, Middle East, Central Asia, Russia/Eurasia and Oceania where classification fits the adopted policy. Russia is explicitly requested as a represented origin where lawful and technically available; never bypass sanctions, payment restrictions or provider terms.

## Provisional roster is not a final ranking
Existing candidates are research leads, not confirmed seat holders:
- Europe: Mistral, Aleph Alpha, Apertus, EuroLLM and another eligible European candidate.
- Asia: Qwen, DeepSeek, Kimi, GLM, MiniMax.
- Americas: OpenAI, Anthropic, Google, Meta, xAI, plus a deliberate search for Canadian and Latin American candidates.
- Other regions / Eurasia: YandexGPT (Russia), GigaChat (Russia), Falcon (UAE), Jais (UAE), AI21 (Israel), plus a deliberate search across Africa, Middle East, Central Asia and Oceania.

A provider may be headquartered in one region while its model, ownership or processing footprint spans others. The registry must show this ambiguity instead of pretending geography is always simple. A candidate is not an active seat until API availability, terms, legal access in Belgium/EU, data processing and benchmark results are checked.

## Candidate discovery and seat lifecycle
Maintain two separate collections:
1. Active Council: exactly 20 seats with 5/5/5/5 allocation.
2. Candidate Observatory: unlimited researched and emerging models, including up-and-coming releases.

Lifecycle: discovered → screened → researched → benchmarked → eligible → nominated → user-approved → active → watchlisted/degraded → replacement-proposed → retired/rejected.

Continuously discover new model releases and provider changes, but never auto-install, auto-enable, send user data to, or replace a live seat with a new model. New candidates first run on synthetic/public benchmark data or user-approved test data. Record dated model IDs, versions, prices, terms, API status and evidence.

## User control: choose, pin, veto
The product must provide a Council Roster Manager:
- User can inspect and select a candidate for a specific geographic seat.
- User can pin/lock a seat so the optimizer cannot propose replacing it without first asking.
- User can veto a candidate or provider family.
- User can approve, reject or defer every proposed seat replacement.
- User can choose automatic nomination recommendations versus manual candidate selection.
- Show the reason, benchmark delta, cost, latency, region/origin, data terms, provider concentration impact and expected trade-offs before asking approval.
- A user may explicitly override the proposed US/Israel/provider concentration caps; log the decision and show the resulting composition.
- The system never changes the 5/5/5/5 allocation, provider permissions or data-sharing consent by itself.

## Replacement policy
A seat is not replaced merely because a new model is fashionable or has a higher score on one narrow test. A replacement proposal must:
1. Belong to the same geographic bloc as the seat being replaced.
2. Pass legal availability, API, privacy, security and minimum quality gates.
3. Be tested on the same versioned benchmark suite as the incumbent.
4. Demonstrate a meaningful, repeatable improvement in that seat's assigned tasks, not just aggregate marketing scores.
5. Include real-world latency, reliability, cost per successful task and data-processing trade-offs.
6. Be tested for at least two benchmark runs/releases or a defined validation window, except urgent security/deprecation replacements.
7. Preserve a rollback route to the previous model where still available.
8. Be presented to the user as a proposal. Explicit approval is required before activation.

A seat may remain unchanged when the challenger is not materially better. A degraded incumbent can be suspended for safety/legal/API failure, with the seat marked vacant until a compliant replacement is approved.

## All-20 collaboration to improve The Council
All 20 active seats participate in scheduled improvement cycles, not necessarily every live user task:
- Review anonymized/aggregated operational metrics where permitted: task success, corrections, latency, cost, failures, user feedback and benchmark regressions.
- Independently identify weaknesses and propose improvements to prompts, routing, benchmark coverage, UX, reliability, privacy and security.
- Critique other proposals and test hypotheses in an isolated sandbox.
- Produce evidence, impact estimate, risks, cost estimate, affected files and rollback plan.
- Submit proposals to a shared Council Improvement Board.
- The chair/verifier consolidates duplicates and exposes disagreement and minority reports.
- The user chooses approve, reject or defer.

AI members may draft code or documentation in isolated branches and open pull requests if the user has enabled that workflow. They cannot merge their own work, write directly to protected main, change permissions, incur paid spend, send new categories of data to providers or deploy without the user's approval. No member gets privileged authority because of its provider or nationality.

## Specialist candidate pools (not certified winners)
Vision/screen: Claude Vision/Computer Use; Gemini multimodal; Qwen-VL; OpenAI multimodal; other eligible challengers.
Voice: OpenAI Realtime/GPT-Live; Gemini Live; ElevenLabs Realtime; Mistral audio sessions; other eligible challengers.
Coding: Claude; OpenAI GPT; DeepSeek; Mistral/Qwen; other eligible challengers.
Documents: Claude; OpenAI GPT; Gemini; Mistral OCR as extraction component.
Research: OpenAI with search tools; Gemini with grounding/search; DeepSeek or another independent reasoning candidate.
Security: deterministic static analysis first; independent AI reviewers second. AI does not replace security tests.

## Top-3 Specialist Teams & Voice / Vision Collaboration
Owner requirement (2026-12-14): every specialist role maintains a **Top-3 team** of distinct, high-performing models (`#1 Primair specialist`, `#2 Foutenchecker & criticus`, `#3 Verbeteraar & verifier`) that actively collaborate via a 3-stage pipeline:
1. **Independent analysis**: all available specialists in the Top-3 team respond independently (preventing anchoring/groupthink).
2. **Constant peer error-checking & critique**: a peer specialist checks all independent answers for factual errors, hallucinations, omissions, contradictions, and prompt-injection attempts.
3. **Improved verified synthesis**: the strongest available specialist integrates the corrections into one improved final answer while honestly disclosing remaining disagreements or uncertainty.

Supported Top-3 roles (clickable to recruit, reorder, remove, or auto-fill in *Council-leden* and *Kandidaten*):
- **Voicechat (`voice`)**: **one active speaking voice** delivers the final Dutch/English reply while all 3 specialists check and improve each other's answer before/during output. Do not stream identical raw audio to three providers by default; share text turns and verify with the Top-3 team.
- **Screen Share / Vision (`screen`)**: one local capture pipeline (or direct Chat screenshot attachment/paste). Up to 3 vision-capable models analyze the frame independently under strict untrusted-data prompt-injection guards, cross-check each other for misread UI/hallucinations, and synthesize one verified improved answer. Zero default raw-media retention.
- **Coding (`code`)**, **Strategy & Reasoning (`reasoning`)**, **Research & Fact-checking (`research`)**, and **Documents & Analysis (`documents`)**: selectable directly in Chat or auto-filled across distinct model families.

## Benchmark suites
Vision: tiny text, dialogs, menus, charts, errors, multiple monitors, DPI scaling, transient UI, coordinate mapping, prompt injection in screen content.
Voice: Dutch naturalness, English code-switching, barge-in latency, turn-taking, noisy mic, device changes, reconnect, tool handoff, factual accuracy.
Coding: bug localization, patch correctness, tests, regressions, dependency and security review.
Research: source quality, freshness, citation coverage, contradiction handling, unsupported claims.
Documents: long-context retrieval, tables/layout, quotation fidelity, page/line traceability, multilingual content.
Council optimization: quality of proposed improvements, reproducibility, regression detection, review usefulness, security impact and cost of experiments.

## Example score weights
Correctness/task success 35%; evidence/traceability 20%; robustness 15%; latency 10%; cost per successful task 10%; privacy/deployment fit 10%. Adjust by domain. Safety, legal availability and minimum quality gates are pass/fail, not compensable by a high score.

## Anti-groupthink
- Hide first-pass responses from other members.
- Rotate chair and adversarial reviewer.
- Require evidence for factual claims.
- Preserve minority reports.
- Detect correlated models/provider families.
- Do not award extra weight based on nationality.
- Do not treat confidence stated by a model as calibrated confidence without historical evaluation.
- Separate model performance from provider marketing and popularity.

## Routing
Simple question: 1 model.
Routine vision: 1 model + local UIA/OCR.
Ambiguous vision: 2 models.
High-impact unresolved vision: 3 models + verifier.
Voice: 1 active speaker.
Complex code: implementer + independent reviewer + tests.
Full council: all 20 only for user-requested, scheduled improvement or high-value tasks with privacy and cost controls.
