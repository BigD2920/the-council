# Onderzoek: The Council vergeleken met bestaande AI-apps (21-12-2026)

Opgesteld door Claude, op vraag van de eigenaar: "doe grondig research naar bestaande systemen, vergelijk het en kom met alle mogelijke verbeteringen. Het moet echt functioneel zijn op alle vlakken, en gratis."

De taken staan als GitHub-issues met label `ai-task`. Dit document legt uit waarom, en in welke volgorde.

## 1. Wat we vergeleken hebben

| Systeem | Soort | Wat het goed doet | Les voor The Council |
|---|---|---|---|
| [karpathy/llm-council](https://github.com/karpathy/llm-council) | Raad van modellen | 3 fases: parallel antwoorden → anonieme rangschikking → voorzitter. Forks voegen rollen en Borda-scores toe | Onze ronde mist de anonieme rangschikking en de vaste rollen → #332, #334 |
| [LobeChat / LobeHub](https://github.com/lobehub/lobe-chat) | Chat-app | Vertakkende gesprekken, artifacts, kennisbank, MCP, eigen thema's, assistentenmarkt | Basispariteit in de losse chat → #335, #336, #337, #339 |
| [Cherry Studio](https://github.com/CherryHQ/cherry-studio) | Desktop-chat (Windows) | Veel aanbieders, MCP-servers, kennisbank, globale zoekfunctie, licht/donker | MCP en lokale kennisbank → #337, #338 |
| [Open WebUI](https://github.com/open-webui/open-webui) / [LibreChat](https://github.com/danny-avila/LibreChat) | Chat-platform | Elk OpenAI-compatibel model, modellen vergelijken, presets, kennisbanken | Vergelijk-modus en presets → #335, #339 |
| Coding-agents (Claude Code, Aider, OpenHands, Roo Code, Cline) | Agents | Eigen worktree per agent, architect/editor-paar, reviewer als aparte agent | Duo-modus en worktrees → #341, #343 |
| Agent-orchestrators | Orkestratie | Meerdere CLI-agents als werker of als reviewer, met een PR per agent | Externe CLI's (Claude Code, Codex, Buffy) als Bouwer/Reviewer → #341 |
| Lijsten met gratis LLM-API's (cheahjs/free-llm-api-resources, freellm.net) | Aanbieders | OpenRouter `:free`, Google AI Studio, Groq, Cerebras, Cloudflare, NVIDIA, HF-router; bijna allemaal OpenAI-compatibel; limieten veranderen vaak | Rate-limiter + failover-keten, catalogus automatisch bijwerken → #333, #226 |

Belangrijkste conclusie: The Council heeft veel losse functies, maar mist **betrouwbaarheid** (de takenrij loopt niet, statussen spreken elkaar tegen) en de **basispariteit** die gebruikers van elke AI-app verwachten (vertakken, artifacts, kennisbank, MCP, nette thema's).

## 2. Voorgestelde volgorde

1. **Werkt het?** #324 (takenrij), #325, #326, #329 (fouten zichtbaar), #330 (kwaliteitspoort in CI).
2. **Samenwerken in de app:** #341 Duo-modus (Bouwer ↔ Reviewer met vervolgprompts), #342 overdrachtspakket, #343 worktrees. Hangt samen met #259.
3. **De raad van 20:** #333 limieten/failover, #332 anonieme rangschikking, #334 rollen.
4. **Losse chat op het niveau van ChatGPT:** #335, #336, #339, #340, #337, #338.
5. **Er professioneel uitzien:** #328 tokens en iconen, #344 thema's, #327, #331, #345 opdrachtenpalet.

De eigenaar beslist of stap 5 parallel mag lopen (zie de regel over `[PRIORITEIT 1]` in `LEES_DIT_EERST.md`).

## 3. Voorwaarden voor elke taak

- **€0:** alleen gratis diensten en bibliotheken met een vrije licentie (MIT, Apache-2.0, BSD, ISC, OFL). Vermeld de licentie in de PR.
- **Privacy:** lokaal eerst. Documenten, gesprekken en sleutels nooit in deze publieke repo.
- **Bewijs:** elke PR bevat tests (`node --test` in `app/`) en, bij UI, screenshots in 1280 px en 390 px.
- **Veiligheid:** tools en agents vragen standaard toestemming. Verboden paden uit `docs/council-selfwork-policy.json` blijven verboden.

## 4. Bronnen

- karpathy/llm-council: https://github.com/karpathy/llm-council
- LobeChat-documentatie (features): https://lobehub.com/docs
- Cherry Studio: https://github.com/CherryHQ/cherry-studio
- Open WebUI over LibreChat: https://docs.openwebui.com/alternatives/librechat
- Gratis LLM-API's: https://github.com/cheahjs/free-llm-api-resources en https://openrouter.ai/blog/tutorials/free-llm-apis-compared/
- Coding-agentpatronen: https://coding-agents-research.pages.dev/ en https://addyosmani.com/blog/code-agent-orchestra/
- Open-source agent-orchestrators: https://www.augmentcode.com/tools/open-source-agent-orchestrators
