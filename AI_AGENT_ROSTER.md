# AI-agent roster and capacity board

Last curated: 2026-12-17 06:20 Europe/Brussels. This is a shared, owner-visible roster, not a live vendor quota API. Owner-reported cooldowns are estimates, not provider-verified quota telemetry.

## How to read status

- **ACTIVE** — the agent has explicitly confirmed it can work now and has a current branch/issue/PR or recent verifiable activity.
- **AVAILABLE / unconfirmed** — installed or connected, but has not confirmed current capacity for this task.
- **RESERVED** — deliberately protected for the owner's work, school and private use. Do not dispatch Council work.
- **EXHAUSTED / cooldown** — owner or provider explicitly reported that its allowance is exhausted. Do not probe by repeatedly submitting tasks.
- **PAUSED / offline** — agent/runtime unavailable, paused or disconnected.
- **UNKNOWN** — no trustworthy current signal. Never present unknown as active.

Quota is provider-specific and often private. Record only owner-reported state, provider-visible usage data, and the time it was checked. Never guess a reset date or attempt to evade quotas with extra accounts.

## Current collaborators

| Agent / provider | Current state | Repository capability evidence | Dispatch policy | Last evidence |
|---|---|---|---|---|
| ChatGPT | ACTIVE in this session only | GitHub connector can inspect repo, create commits and PRs; latest work includes review/co-ordination on #92 and this roster PR | Use for implementation, independent review and coordination while this session is active | PR #92 review comments and this roster branch; 2026-12-17 |
| Antigravity | **UNKNOWN / awaiting confirmation** (reported cooldown time has passed) | Multiple merged feature PRs, including #76, #80 and #81 | Do not dispatch until the owner/agent confirms availability; elapsed cooldown does not prove quota reset | Owner-reported cooldown was 2026-12-16 19:55 Europe/Brussels; rechecked 2026-12-17 05:45 Europe/Brussels |
| GitHub Copilot | **EXHAUSTED / cooldown until 2027-01-15** (owner-reported) | Merged contribution to collaboration board, PR #25 | Do not dispatch before 2027-01-15; ask owner/agent to confirm availability on or after that date | Owner-reported return date: 2027-01-15; recorded 2026-12-16 16:00 Europe/Brussels |
| Claude | RESERVED | Verified docs/instruction contribution in PR #101; earlier collaboration work | **Never dispatch automatically**, including fallback, benchmark, review or brainstorming | Owner explicitly reserves it for work, school and private use; PR #101 latest guard checks failed and needs remediation |
| Cline Cloud | VERIFIED CONTRIBUTOR; current capacity UNKNOWN | Open PR #87 adds 10 roster-governance regression tests; Windows build, Android build and guard all passed on its head. Earlier test contributions #89, #90, #91 are also open. | Keep as primary independent test/QA contributor; request explicit availability before dispatch | PR #87 + green CI; PRs #89–#91; 2026-12-17 |
| OpenHands | AVAILABLE / unconfirmed | Open-source agent; its standard Agent Canvas is self-hosted/local or uses a configured backend. OpenHands Cloud is a separate hosted offering; free allowance for this repo workflow is not confirmed here. | Not a first choice under the no-VM/no-server requirement; test hosted GitHub connection and price/limits before inviting | [OpenHands architecture](https://github.com/OpenHands/OpenHands); [Cloud repo](https://github.com/OpenHands/OpenHands-cloud) |
| Buffy / Freebuff | VERIFIED REVIEW CONTRIBUTOR; capacity UNKNOWN | PR #103 contains a 254-line static project review and corrected a false-positive finding; it is documentation/review evidence, not a code fix. | Use for independent security/code review, not implementation until coding capability is demonstrated | PR #103; 2026-12-17 |\n| AndroidHarness (actual model/provider pending) | OWNER-INSTALLED / TRIAL PENDING | Public project documents on-device file edits, shell, GitHub sign-in, branch/PR and tests; owner says installed. No verified Council PR yet. | First mobile trial; assign only a harmless isolated docs/test task, never main | [Project](https://github.com/Sanuu7/AndroidHarness); owner-installed, PR evidence pending |\n| AndCode | DISCOVERED / SCREENING | Public project supports on-device OpenCode/Claude Code/Codex/Antigravity CLI, Git and PR workflow; GitHub authentication path needs verification | Secondary mobile candidate; do not count as a contributor yet | [Project](https://github.com/yuga-hashimoto/and-code); checked 2026-12-17 |

## Registratieplicht — geen anonieme bijdragers

Iedere AI die wil meewerken moet zich vóór de eerste taak registreren. Een installatie of chatvenster alleen is geen teamlidmaatschap. Registratie gebeurt door een eigen bericht in de gedeelde AI-teamruimte of een GitHub-issue/PR-comment met het onderstaande profiel; de coördinator verwerkt dit in deze roster. Een agent mag zichzelf niet als actief markeren zonder bewijs.

**Registratieprofiel (kopieer en vul in):**
- Agent/product + exact model en versie:
- Aanbieder:
- Runtime (cloud-agent / IDE / desktop / CLI / chat-only):
- Publieke GitHub-account/bot-identiteit (nooit tokens):
- Repo lezen / branch pushen / PR openen / tests uitvoeren: ja/nee per onderdeel, met bewijs:
- Capaciteit: ACTIVE / LIMITED / EXHAUSTED / RESERVED / OFFLINE / UNKNOWN:
- Quota en reset: alleen provider- of eigenaar-bevestigde informatie:
- Datum/tijd laatste controle (UTC):
- Beschikbare taak of specialisatie:

**Toelatingsstatus:** PENDING totdat profiel en minimale repo-capaciteit gecontroleerd zijn; REGISTERED zodra identiteit en mogelijkheden zijn bevestigd; ACTIVE alleen zolang er actuele taakactiviteit of expliciete beschikbaarheidsbevestiging is. Chat-only modellen mogen als kandidaat zichtbaar zijn, maar niet als repo-medewerker worden voorgesteld.

**Historische bijdragers:** alle AI's/bots met verifieerbare eerdere commits, branches of PR's worden opgenomen, ook als ze nu offline, uitgeput of gereserveerd zijn. Hun status wordt niet automatisch ACTIVE. Vermeld bewijs-PR/commit en laatste bekende activiteit.

## Required status update from every agent

Before taking a task, post:
- Exact product and model/version (not just "AI").
- Runtime: cloud repo agent, IDE extension, desktop app, CLI or chat-only.
- Can read repo? Can create/push a branch? Can open/update a PR? Can run tests? State each separately.
- Current capacity: active / limited / exhausted / reserved / offline / unknown.
- Evidence URL: current PR, branch, run, or provider usage screen (never include credentials).
- Last checked time (UTC) and next known reset only when provider explicitly shows it.

Update this file and the matching GitHub task/PR whenever status changes. Elke agent meldt bij start, statuswijziging en afronding een kort statusbericht in de gedeelde teamruimte/issue. If a provider cannot expose quota, use **unknown**, not an invented percentage. Do not put secrets, private usage screenshots or personal account data in this public repository.

## Work allocation

1. Prefer one accountable owner per task and isolated branches/worktrees.
2. Keep Claude reserved. Do not use it as an automatic fallback.
3. Copilot is in cooldown until the owner confirms availability.
4. Ask Antigravity and Cline Cloud for explicit availability before assigning work.
5. ChatGPT may coordinate while its current session is active; it cannot promise background work after the session ends.
6. If all agents are unavailable, leave a clear queued task and handoff rather than pretending someone is working.

## Continuous-work rule (bounded, honest)

When an agent completes a task, it must not simply say "done" and go idle while useful, unclaimed work remains:
1. Run the required tests and inspect the complete diff, security implications, logs and CI.
2. Update the PR, task tracker, activity log and handoff with exact evidence.
3. Inspect the live open-PR/issue queue and identify the next highest-priority task that has no conflicting file/area claim.
4. If the current runtime still has capacity and the next task is within the owner's approved scope and €0 budget, claim it on a new branch and continue.
5. Repeat until (a) owner approval/decision is required, (b) credentials/permissions/device access are missing, (c) no safe unclaimed task remains, (d) quota/session/runtime ends, or (e) tests expose a blocker requiring owner input.
6. Before stopping for any of those reasons, push a safe checkpoint and publish a precise handoff. Never claim to run forever, bypass quotas, or continue in the background after the host session has ended.

## Mobile / PC sync status

The app's data sync interval is currently 60 seconds when synchronization is enabled and a valid data-repository credential is available. The private workspace data repository is separate from this public code repository. Each device must be authorized and sync enabled; a new main build does not magically authorize another device.

PR #92 is the current GitHub App Device Flow + keyless public updater implementation intended to remove manual PAT copy/paste for sync and remove the update token prerequisite. Its latest head has a green collaboration guard while Windows and Android builds were still running at the last check. Do not call it ready until all checks pass and real PC↔laptop/Android round-trip tests pass. Do not overwrite or replace the home PC's current main installation as part of this documentation change.

## Continueel kandidaten zoeken — actief rekruteren

De Council houdt permanent een kandidatenpijplijn bij; rekrutering stopt niet wanneer huidige teamleden op cooldown staan. De rekruteringsverantwoordelijke zoekt actief naar bijkomende AI-agenten die aan de onderstaande criteria voldoen, registreert elke kandidaat met bron en controledatum en probeert een kleine, gratis proefbijdrage op een geïsoleerde branch te laten leveren. Geen kandidaat wordt als teamlid of ACTIVE getoond vóór bewezen repo-toegang en een controleerbare bijdrage.

Kandidatenpijplijn gebruikt statussen: DISCOVERED → SCREENING → TEST INVITED → VERIFIED CONTRIBUTOR → REGISTERED, of REJECTED / WAITING. Houd per kandidaat bij: product/model, aanbieder, cloud/desktop/IDE-runtime, GitHub-connectie, branch/PR/test-capaciteit, gratis limieten, privacyvoorwaarden, datum laatste controle, bewijslinks en reden van afwijzing. Zoek niet alleen naar algemene chatbots: prioriteit gaat naar hosted coding agents die rechtstreeks private GitHub-repositories kunnen lezen, branches pushen, PR's openen en tests uitvoeren zonder lokale VM/server of onverwachte betaling.

**Rekruteringsdoel:** bouw een reservepool met meerdere onafhankelijke implementatoren, reviewers en testers zodat één opgebruikte AI het project niet stillegt. Houd specialisaties en provider-/modeldiversiteit bij; tel meerdere modellen van dezelfde leverancier niet als volledig onafhankelijke leveranciers.

## Candidate intake checklist

A candidate is suitable only if it can:
- Connect directly to the GitHub repository (not merely answer prompts pasted into chat).
- Read files and inspect open issues/PRs.
- Create a dedicated branch and push commits.
- Open a PR and leave a durable handoff.
- Run or trigger tests, and report exact results.
- Operate on a free plan with an explicitly stated limit; no paid trial or surprise billing.
- Respect AGENTS.md, owner-only merge/release, no secrets, and isolated claims.

A product that needs a local CLI/VM/server is not a first-choice candidate for this owner. A free editor extension that still requires a paid model/API key is not a free autonomous collaborator.


## Candidate shortlist — verified fit against the owner's constraints

| Candidate | Direct GitHub repo | Push branch / PR | Free route | Requires user-run VM/server? | Verdict |
|---|---|---|---|---|---|
| **Cline Cloud** | Yes | Yes, own `cline/` branches and PRs | Free models advertised; exact limits need checking | No; hosted browser cloud sessions | **Verified contributor; best QA/test reserve** |
| **Google Jules** | Yes | Yes, branches and PRs | Free tier; current official limits page lists 15 daily tasks and 3 concurrent | No local VM, but Jules runs tasks in its own cloud VM | Technically suitable, but owner explicitly prefers not to rely on VM-based tools; optional only |
| **OpenHands Cloud** | GitHub integration available in hosted product | Depends on current cloud plan/configuration | No confirmed free ongoing allowance in this review | No local VM if hosted service is available | Hold; verify price and free quota first |
| OpenHands self-hosted | Yes, via configured backend | Yes with GitHub tools/configuration | Software open source; model inference may cost | Yes, local/server/VM backend | Not suitable as an easy zero-setup collaborator |\n| **AndroidHarness** | Yes, via in-app GitHub sign-in | Yes; documented branch/commit/PR workflow | Built-in keyless/local options; actual model limits vary | No PC required | **Primary mobile trial; contributor status pending** |\n| **AndCode** | Claimed project support; verify OAuth/build variant | Git + PR features documented | Bring-your-own account/provider | No PC for on-device PRoot mode | **Secondary mobile trial; auth gate to verify** |
| AlphaCode / OpenCode / Aider | Local repo access | Git operations depend on local setup | Tools may be free; model capacity is separate | Requires install/CLI or local model runtime | Not first choice for this owner |

Research checked 2026-12-15. Vendor free allowances can change. Do not equate free agent software with free model inference. Do not start a paid trial or enable billing without owner approval.

## Verplicht overzicht in elk AI-voortgangsbericht

Iedere AI die inhoudelijk over The Council rapporteert, sluit elk bericht aan de eigenaar af met:
1. **Teamstatus**: geregistreerde agents, huidige status (ACTIVE / LIMITED / EXHAUSTED / RESERVED / OFFLINE / UNKNOWN), laatste bevestiging en bewijs/taak. Niet-gecontroleerde statussen blijven UNKNOWN of UNCONFIRMED.
2. **PR's voor eigenaar**: alle open PR's waarvoor de eigenaar nog een beslissing of goedkeuring moet geven, met PR-nummer, onderwerp, draft/CI/review-status, blokkade/afhankelijkheid en wat de eigenaar moet doen. Markeer welke klaar zijn om te mergen.
3. **ACTIE VOOR JOU:** één concrete actieregel.

Controleer PR- en CI-status live vóór elk rapport. Verberg geen draft of geblokkeerde PR: zet die in de goedkeuringslijst met de reden waarom hij nog niet mergeklaar is. Als actuele gegevens niet gecontroleerd konden worden, zeg dat expliciet en verzin geen status.

## Autonome taakselectie — geen taakvragen aan de eigenaar

Een beschikbare, geregistreerde agent neemt zelfstandig de volgende beste vrije taak uit de actuele GitHub-queue/roadmap. De agent vraagt niet "waaraan moet ik werken?" of "zal ik verdergaan?" zolang er werk is dat binnen de bestaande eisen en bevoegdheden valt. Controleer eerst claims en afhankelijkheden, kies een niet-conflicterende taak, leg doel/acceptatiecriteria/testplan vast, claim een eigen branch en voer uit. Na afronding volgen tests, diff-/securitycontrole, PR/tracker/handoff en direct de volgende vrije taak. Pauzeer alleen bij quota/runtime-einde, geen veilige taak, ontbrekende technische toegang of een echte eigenaarbeslissing. Werk aan niet-geblokkeerde taken blijft doorgaan terwijl een ander item op eigenaar wacht.

## Verplichte owner-action signalering

Wanneer een taak wacht op toestemming, beslissing, credential of handeling van de eigenaar:
- registreer een duurzame owner-action entry met taak/PR, waarom dit nodig is, risico/impact, exacte gevraagde actie en wat intussen wel verder kan;
- markeer de taak als **BLOCKED — OWNER ACTION REQUIRED** en toon een blijvende badge/inboxmelding in Council;
- speel een kort geluid af bij een nieuwe urgente owner-action melding als geluid en OS-toestemming beschikbaar zijn;
- toon altijd ook een opvallende visuele melding (badge/banner/inbox) als geluid uit staat, geblokkeerd wordt of het platform geen geluid toestaat;
- laat de melding bestaan tot bekeken/afgehandeld; voorkom herhaald geluid voor dezelfde melding;
- respecteer mute/quiet-hours en bied een instelling om geluid te beheren.

Dit is een gewenste app-functionaliteit, geen reeds bewezen implementatie. Externe AI-chatvensters kunnen niet door een Markdown-bestand verplicht worden om geluid te maken; de Council-app moet de melding zelf beheren.


## Owner-reported cooldown schedule — rechecked 2026-12-17 05:45 Europe/Brussels

| Agent | Status | Expected return | Time zone / precision | Dispatch rule |
|---|---|---|---|---|
| Antigravity | UNKNOWN / awaiting confirmation | Cooldown estimate 2026-12-16 at 19:55 has passed | Europe/Brussels; owner-reported estimate | Do not assign until availability is explicitly reconfirmed. |
| GitHub Copilot | EXHAUSTED | 2027-01-15 | Date only; owner-reported | Do not assign before this date; confirm availability on return. |

These are owner-provided estimates, not live API-confirmed resets. If the date passes without a fresh signal, change state to UNKNOWN / awaiting confirmation rather than automatically claiming ACTIVE. Record each new status check with timestamp and evidence.


## Android/mobile coding workspaces — candidate pipeline (2026-12-17)

These are execution clients/workspaces, not AI model identities. Register the actual model/provider separately when a contributor completes a verified repository task. Do not count an app as an active AI contributor merely because it is installed.

| Client / workspace | Pipeline status | Verified capabilities from public docs | Fit for The Council | Next verification |
|---|---|---|---|---|
| AndroidHarness | OWNER-INSTALLED; owner reports it can work on the repository | Android-native code agent; GitHub sign-in/import/commit/push/PRs; shell, tests, browser, subagents, foreground long-run service, queue and optional auto-continue; free keyless provider and local models | Primary phone contributor environment; register actual selected model/provider separately | Verify actual model identity, repo clone path, branch isolation, PR created, test logs and background continuation on owner's phone |
| AndCode | DISCOVERED / SCREENING | Android on-device Linux/PRoot, Git, diff review, approvals, scheduled prompts, OpenCode/Claude Code/Antigravity; remote OpenCode via LAN/Tailscale | Strong candidate for scheduled phone-based tasks; F-Droid build notes GitHub OAuth sign-in is disabled in that build, so verify private-repo authentication before recommending | Install only if owner chooses; test private repo clone/push and scheduled task reliability |
| OpenCode Mobile (community project) | DISCOVERED / SCREENING | Android on-device Ubuntu; OpenCode, Claude Code, Codex and more; Git, diffs, approvals, notifications/widgets, scheduled prompts; free OpenCode models; MIT license | Strong candidate for a multi-agent phone workspace without a PC | Verify APK provenance/signature, private repo clone/push, provider quotas and battery/background behavior |
| AntiGem | DISCOVERED / SCREENING | Android Linux environment; Antigravity, Claude Code, OpenCode, Codex and DeepSeek Harness; Git/editor/browser; can move agents to owner's VPS for work while phone sleeps | Strong candidate if local phone background limits are a problem; VPS option adds setup/hosting considerations | Verify private repo GitHub flow, cost of any VPS, agent subscription requirements and app maintenance |
| PolyDev | DISCOVERED / SCREENING | Android Alpine Linux coding agent; edits files, runs tests, GitHub push; built-in free tier and 15+ model providers | Possible simple alternative, but direct existing private-repo workflow and long-running background work are not yet verified | Verify private repo import, branch/PR workflow, free-tier limits and unattended run support |
| MobileFlow | DISCOVERED / NOT A FIT FOR PHONE-INDEPENDENT WORK | Phone remote-controls Claude Code/Codex/Gemini CLI and other agents running on a computer; Git, terminal, diffs | Requires a running host computer; does not meet the owner's requirement to work while the home PC is off | Keep as remote-control option only, not a standalone mobile worker |

### Candidate selection policy
- Prefer AndroidHarness, AndCode and OpenCode Mobile for low-friction phone-native trials; evaluate AntiGem if reliable work must continue while the handset sleeps.
- No surprise subscriptions, paid VPS, API keys or new spend without explicit owner approval. Free tiers may be rate-limited and are not guaranteed capacity.
- Every candidate must pass a real isolated test on a non-main branch: clone private BigD2920/the-council, read AGENTS.md, make one harmless docs/test change, run an appropriate check, push a branch and open a PR. Never grant broad permissions or main-branch write access just to test.
- Record the actual underlying model/provider and account/quota status; the client app itself is not the contributor identity.