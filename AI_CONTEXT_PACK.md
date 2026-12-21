# The Council — AI context pack

Upload this file together with the repository (or paste it as the first message) when onboarding any new AI. This is the compact source-of-truth briefing.

## Verplicht AI-werkregister (van kracht 21-12-2026)

- **Meld je vóór je begint** met `node scripts/ai-work.mjs start --agent <jouw-naam> --taak "<korte titel>" --claim <gebied> --branch <ai/jouwnaam/taak> [--pr <nummer>]`. Zonder melding geen werk: andere AI's en de eigenaar moeten in één oogopslag zien wie waaraan werkt.
- **Hartslag:** werk je regel bij elk checkpoint (uiterlijk elke 15 minuten en bij elke push/PR-update) bij met `node scripts/ai-work.mjs ping --agent <jouw-naam> [--status bezig|wacht-op-review|geblokkeerd|overdracht] --pr <nummer> --stap "<volgende stap>"`.
- **Stilvallen is zichtbaar:** > 45 minuten zonder signaal = `STILGEVALLEN`; > 24 uur = `CLAIM-VERLOPEN` (een ander mag het werk overnemen via de gewone route). De workflow **AI-werkwatch** draait elke 20 minuten, werkt één vast issue bij ("AI-werkwatch: stilgevallen of verlopen werk"), vat de stand samen in de job-samenvatting en laat de run rood eindigen zolang er iets stil of verlopen is. Stand bekijken: `node scripts/ai-work.mjs status`.
- **Afronden:** `node scripts/ai-work.mjs klaar --agent <jouw-naam> --pr <nummer> --stap "<overdracht of vervolg>"`.
- Volledige afspraken, toestandstabel en voorbeelden: `docs/AI_WERKAFSPRAKEN.md`. Register: `docs/AI_WERKREGISTER.json` (wijzig het alleen via het script of met een geldige reden; nooit persoonlijke gegevens of geheimen erin).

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

## Mandatory AI report system (van kracht 2026-12-19, v2: 100-puntenschaal)

- De eigenaar leest **nooit** lange antwoorden: antwoorden aan de eigenaar bevatten alleen **kritische informatie** (max. ~12 regels); alles wat AIs onderling moeten weten staat in de repo, niet in chat.
- Wat de eigenaar via een AI zegt of uploadt (tekst, afbeeldingen, bestanden) wordt ter referentie vastgelegd: **publiek alleen expliciet goedgekeurde, geschoonde samenvattingen** in `docs/owner-input/input.json` + `OWNER_INPUT.md` via `node scripts/owner-input.mjs publiceer --samenvatting "..." --goedgekeurd ...`; **ruwe invoer en uploads lokaal/privé** buiten de repo via `node scripts/owner-input.mjs archiveer --tekst "..." [--bijlage <pad>]`. Nooit ruwe transcripten, screenshots of uploads in de publieke repo; nooit geheimen (rodeer tokens/wachtwoorden/sleutels) — **behalve** een kleine bugfix die direct opgelost is (commit/PR is dan de referentie). Append-only; zie `AI_COLLABORATION_ADDENDUM.md` §1.
- Elke AI laat **de hele tijd visueel zien waar ze werkt**: werk je sectie bij in `docs/ai-visuals/WORKBOARD.md` (Mermaid, ASCII, SVG, afbeelding of grafiek naar keuze) bij start, checkpoint en afronding, en link het bord in je PR. Zie §2.
- Elke AI plaatst **minstens 3 verbetervoorstellen** in de repo en **stemt** op voorstellen van andere AI's (nooit op het eigen voorstel): `node scripts/ai-proposals.mjs propose|vote|list|carried` → `docs/ai-proposals/proposals.json` + gegenereerde `PROPOSALS.md`. **Aangenomen = strikt meer dan 3/4 van de voor/tegen-stemmen én minstens 4 stemmen** (onthoudingen tellen niet mee). Aangenomen voorstellen worden onderaan het bericht aan de eigenaar voorgelegd als regel(s) uit `carried`, direct boven de `AI-rapport:`-link. Nooit stemmen verzinnen. Zie §3.
- Elk antwoord over deze repo eindigt, helemaal onderaan, in deze volgorde: kritische info (max. ~12 regels); optioneel één regel `Werkbord: <link>`; (1) `ACTIE VOOR JOU: ...`, (2) de mergeklare PR-tabel volgens `AGENTS.md` (of `Geen PR's — momenteel niets volledig mergeklaar`), (3) eventuele aangenomen verbetervoorstellen (`carried`), (4) **als allerlaatste regel, met niets eronder, de link naar het diepgaande AI-rapport** uit `node scripts/ai-report.mjs link`: op `main` `AI-rapport: https://github.com/BigD2920/the-council/blob/main/docs/ai-report/REPORT.md`, op een open PR-branch de blob-URL van die branch. Geen cijfers of tabellen in het bericht zelf — die staan achter de link.
- Elke AI doet bij aanvang van een sessie een **volledige, kritische repo-review** en legt die vast als `repo-review` in `docs/ai-report/ledger.json`.
- Elke AI beoordeelt het aantoonbare werk van andere AI's (nooit eigen werk) met een `peer-review` in dezelfde ledger: **0–100 punten over 24 parameters** in 6 groepen — coderen, tests & verificatie, reviewen, communicatie & samenwerking, ideeën & verbeteringen, bijdrage & betrouwbaarheid (o.a. procentuele bijdrage en werkomvang) — met bewijs, één sterkte en één verbeterpunt. Elke peer-review draagt een **herkomstlabel**: gekoppeld aan een GitHub-review (review-ID + URL + commit-SHA) of anders eerlijk **zelfgerapporteerd/onbevestigd**. De ledger heeft een **SHA-256-keten** die `verify` herberekent (een herschreven keten blijft zichtbaar in de PR-diff). Geen bewijs = N/B; nooit scores verzinnen.
- Volledige regels, rubric, schema en commando's: `AI_REPORT_SYSTEM.md` en `AI_COLLABORATION_ADDENDUM.md`; interactieve sitrep-pagina (alle scores, per AI de diepgaande scores, bewijs en reviews, bijdragen, live PR-status, voorstellen en ideeën): `docs/sitrep/index.html`; visueel werkbord: `docs/ai-visuals/WORKBOARD.md`; verbetervoorstellen: `docs/ai-proposals/PROPOSALS.md`; eigenaar-invoer: `docs/owner-input/OWNER_INPUT.md`.

## Current coordination decision
- For Issue #20, PR #21's atomic registry in `BigD2920/the-council-data` is the sole shared task source of truth; the Samenwerking page must be a client of that registry, not a second GitHub-Issues workflow.
- The registry and UI only coordinate work; they do not themselves dispatch Council/App Builder agents. The owner approves changes and merges.
- See `AGENT_HANDOFF.md` for current PR/branch state, validation and provider-quality follow-up.

## User control and privacy
- Ask before paid services, broad external data sharing, sensitive permissions, irreversible actions, production changes and releases.
- Personal data may be centrally reusable but must not be sent to every provider automatically. Default to ask-first, least privilege and per-project/provider scope.
- **Public code repo / private data repo**: `BigD2920/the-council` is **PUBLIC** (for unlimited €0 GitHub Actions builds). Never commit the user's personal profile, real names/PII, job/school details, private chat content, private screenshots, secrets, API keys, or local database into `BigD2920/the-council` — all personal data and device sync live exclusively in the separate **PRIVATE** repo `BigD2920/the-council-data` or local device storage. Never introduce `pull_request_target` or expose secrets on untrusted PRs.
- The user is the final approver. AI suggestions are not approvals.

## Repository snapshot — verify before acting
- Repository: https://github.com/BigD2920/the-council (**PUBLIC** since 2026-12-15; personal data & sync live in the separate **PRIVATE** repo `BigD2920/the-council-data`).
- Stand: bijgewerkt 2026-12-19. Nieuwste ondertekende release: **v0.2.69**. Open PR's en live status staan in de sitrep (`docs/sitrep/index.html`) en in GitHub; controleer ze altijd zelf voor je begint.
- App: `app/`. Stack is Tauri 2 + Vite + vanilla JavaScript/CSS + Rust. Do not perform a broad React/TypeScript rewrite without a scoped, justified proposal.
- Wat op `main` werkt: SQLite-snapshot met WAL/revisiecontrole, gratis providers (Groq, Gemini AI Studio, OpenRouter `:free`), Claude Code en Gemini CLI, lokale Ollama, Top-3 samenwerkende teams (`specialist-teams.js`), Council-ronde (`council-round.js`), Bibliotheek + Claude-taken (`library.js`), tabbalk (`tabs.js`, PR #178), thema's (`themes.js`, PR #161), desktop pet (`pet.js`, PR #165), Apps Studio (`apps.js`), Exact-Action Approval Gate (`action-policy.js`), 20-stoelenbestuur (5/5/5/5, veto, plafonds), synthetische meetlat (`benchmarks.js`), verbeterbord (`improvement.js`), synchronisatie die altijd aan staat (PR #174), ondertekende updates met voortgangsbalkje (PR #175, #179), Android-build met Keystore.
- In review (2026-12-19): PR #173 (instructies via GitHub-issue → sitrep + PR), PR #177 (regels: 1 review voldoende), PR #180 (updates volledig automatisch, geen knop of vraag).
- Nog niet gebouwd: Orchestrator (alle AI's samen antwoorden, reviewen en stemmen; repo-link → agents coderen → andere agents reviewen), echte computer-acties (alleen de goedkeuringsregels bestaan), genormaliseerd relationeel SQLite-schema, automatisch bijwerken op Android, iOS, versleutelde database.
- Nog niet op echte apparaten vastgelegd: automatische update op een Windows-pc, spraak en scherm delen op Windows/WebView2, PC↔Android-synchronisatie en Android-keystore-gedrag, Claude-taken op Windows.
- Build status verandert: controleer GitHub Actions en de releasepagina voordat je iets als beschikbaar of groen bestempelt.

## Read next
1. AGENTS.md — mandatory repository rules.
2. AI_COLLABORATION_PROTOCOL.md — communication, task ownership, branch and handoff format.
3. USER_REQUIREMENTS_AND_DECISIONS.md — user requirements and decisions.
4. AGENT_HANDOFF.md — implementation details and next tasks.
5. 04_ROADMAP_PROGRESS.md — roadmap and evidence-based status.
6. 02_SYSTEM_ARCHITECTURE.md and 05_SECURITY_PRIVACY_QA.md — architecture and safety.
7. app/README.md — how to run and validate the app.
8. AI_REPORT_SYSTEM.md - mandatory report & peer-score system for every AI (repo review, 24-parameter 100-point peer scores, deep report + mandatory footer link).
9. AI_COLLABORATION_ADDENDUM.md - eigenaar-invoerarchief (publiek alleen goedgekeurde, geschoonde samenvattingen; ruwe invoer en uploads privé/lokaal), visueel werkbord, en verbetervoorstellen met stemming (> 3/4 = aan de eigenaar voorleggen).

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
