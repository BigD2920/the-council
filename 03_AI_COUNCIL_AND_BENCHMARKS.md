# AI Council — membership and benchmark policy
Status: Candidate framework, not a final model ranking | Version 0.1.0

## Rule
20 geographic seats are model/provider candidates, not a promise that every named model has a production API, is accessible in the user's jurisdiction or is best for every task. Track provider headquarters, model origin, hosting/data region and language capability separately.

## Provisional geographic roster
Europe (5): Mistral; Aleph Alpha; Apertus; EuroLLM; one additional European candidate selected after research.
Asia (5): Qwen; DeepSeek; Kimi; GLM; MiniMax.
Americas (5): OpenAI; Anthropic; Google; Meta; xAI.
Other regions / Eurasia (5): YandexGPT (Russia); GigaChat (Russia); Falcon (UAE); Jais (UAE); AI21 (Israel).

Russia is explicitly represented. Russia is transcontinental; placing Russian seats in the final group is a roster convention, not a strict geography statement. Provider access, sanctions/payment, legal availability, API status and data terms must be checked before activation. Never bypass provider restrictions or sanctions. Unavailable seats remain visibly unfilled until a lawful alternative is researched.

## Specialist candidate pools (not certified winners)
Vision/screen: Claude Vision/Computer Use; Gemini multimodal; Qwen-VL; OpenAI multimodal as additional challenger.
Voice: OpenAI Realtime/GPT-Live; Gemini Live; ElevenLabs Realtime; Mistral audio sessions as additional challenger.
Coding: Claude; OpenAI GPT; DeepSeek; Mistral/Qwen as challengers.
Documents: Claude; OpenAI GPT; Gemini; Mistral OCR as extraction component.
Research: OpenAI with search tools; Gemini with grounding/search; DeepSeek or another independent reasoning candidate.
Security: deterministic static analysis first; independent AI reviewers second. AI does not replace security tests.

## Voice collaboration
One model speaks. Two background models may review transcript, language quality, context or fallback. Do not stream identical audio to three providers by default; that multiplies cost and data exposure.

## Vision collaboration
One local capture pipeline. UIA/OCR first, vision when needed. For difficult tasks, send selected frames/crops and structured context to up to three independent models. Compare findings and preserve disagreements.

## Benchmark suites
Vision: tiny text, dialogs, menus, charts, errors, multiple monitors, DPI scaling, transient UI, coordinate mapping, prompt injection in screen content.
Voice: Dutch naturalness, English code-switching, barge-in latency, turn-taking, noisy mic, device changes, reconnect, tool handoff, factual accuracy.
Coding: bug localization, patch correctness, tests, regressions, dependency and security review.
Research: source quality, freshness, citation coverage, contradiction handling, unsupported claims.
Documents: long-context retrieval, tables/layout, quotation fidelity, page/line traceability, multilingual content.

## Example score weights
Correctness/task success 35%; evidence/traceability 20%; robustness 15%; latency 10%; cost per successful task 10%; privacy/deployment fit 10%. Adjust by domain. Safety and minimum quality gates are pass/fail.

## Model lifecycle
candidate → researching → benchmarking → approved → degraded/suspended → retired.
Store provider, model ID/version, region, modalities, tool support, API status, data terms, pricing snapshot, benchmark suite version, scores, latency, failure rate and last verified date.

## Anti-groupthink
- Hide first-pass responses from other members.
- Rotate chair and adversarial reviewer.
- Require evidence for factual claims.
- Preserve minority reports.
- Detect correlated models/provider families.
- Do not award extra weight based on nationality.
- Do not treat confidence stated by a model as calibrated confidence without historical evaluation.

## Routing
Simple question: 1 model.
Routine vision: 1 model + local UIA/OCR.
Ambiguous vision: 2 models.
High-impact unresolved vision: 3 models + verifier.
Voice: 1 active speaker.
Complex code: implementer + independent reviewer + tests.
Full council: all 20 only for user-requested or high-value tasks with cost controls.
