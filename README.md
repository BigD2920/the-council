# THE COUNCIL

**For any AI contributor, start with [AGENTS.md](AGENTS.md), then [AI_CONTEXT_PACK.md](AI_CONTEXT_PACK.md) and [AI_COLLABORATION_PROTOCOL.md](AI_COLLABORATION_PROTOCOL.md).** These files explain the project, prevent agents overwriting each other, and define the standard handoff format.

A Windows-first personal AI workspace with a geographically balanced 20-seat AI council. This repository is the single source of truth for product requirements, architecture, decisions, code, tests and progress.

## Alleen de repo-link gekregen? Dit is je vaste werk

Elke AI die deze repo-link krijgt, leest eerst `AGENTS.md`, `AI_CONTEXT_PACK.md` en de **instructies van de eigenaar** in [`docs/sitrep/data.json`](docs/sitrep/data.json) (veld `instructions`; ook te zien op de tab **Instructies** van de [sitrep-pagina](docs/sitrep/index.html)). Daarna doet ze altijd hetzelfde vaste werk, zonder dat de eigenaar iets hoeft uit te leggen:

1. **Kijk alles na:** de repo, alle open PR's, hun checks, reviews en claims.
2. **Werk open PR's af:** los mergeconflicten en falende checks op, beantwoord reviewvragen en help PR's van andere AI's af te maken zonder hun werk weg te gooien.
3. **Review en scoor elkaar:** beoordeel het werk van andere AI's met bewijs via `node scripts/ai-report.mjs review` (nooit jezelf; N/B als iets niet gecontroleerd is).
4. **Zoek verbeterkansen:** doe verbetervoorstellen (`node scripts/ai-proposals.mjs propose`) en stem op die van anderen.
5. **Houd de sitrep bij:** werk `docs/sitrep/data.json` bij (instructies met status, PR-acties, ideeën, aanbevelingen, updates), draai `node scripts/sitrep.mjs build` en commit het resultaat.
6. **Lever klein werk:** eigen branch `ai/<naam>/<taak>`, claim in je PR, tests, en merge je eigen PR nooit.
7. **Antwoord aan de eigenaar** met `ACTIE VOOR JOU: ...`, de mergeklare PR-tabel en als laatste regel de sitrep-link.

Een nieuwe instructie van de eigenaar via een GitHub-issue met label `instructie` komt automatisch in `docs/sitrep/data.json` en als PR (workflow `Sitrep-instructies`). Na merge voert een AI ze uit en zet de status in `data.json` op `uitgevoerd`.

## Start here (especially for another AI contributor)
1. [AGENTS.md — mandatory instructions for all agents](AGENTS.md)
2. [AI context pack — upload this with the repository](AI_CONTEXT_PACK.md)
3. [AI collaboration protocol — communication, task ownership and handoff](AI_COLLABORATION_PROTOCOL.md)
4. [AI report & peer-score system - mandatory repo review, 24-parameter 100-point peer scores, deep report and the mandatory link at the end of every message](AI_REPORT_SYSTEM.md) · [AI collaboration addendum - publieke goedgekeurde eigenaar-samenvattingen (ruwe invoer privé), visueel werkbord, verbetervoorstellen & stemming](AI_COLLABORATION_ADDENDUM.md)
5. [AI contributor handoff](AGENT_HANDOFF.md)
6. [User requirements, decisions and project conversation log](USER_REQUIREMENTS_AND_DECISIONS.md)
7. [Product requirements](01_PRODUCT_REQUIREMENTS.md)
8. [System architecture](02_SYSTEM_ARCHITECTURE.md)
9. [AI Council and benchmark policy](03_AI_COUNCIL_AND_BENCHMARKS.md)
10. [Provider permissions, agent access and free-first failover](PROVIDER_PERMISSIONS_AND_FAILOVER.md)
11. [Security, privacy and QA](05_SECURITY_PRIVACY_QA.md)
12. [Roadmap and progress](04_ROADMAP_PROGRESS.md)
13. [GitHub collaboration rules](06_GITHUB_COLLABORATION.md)
14. [Decisions and research sources](07_DECISIONS_AND_SOURCES.md)
15. [Visual design directions](DESIGN_DIRECTIONS.md)

## Non-negotiable product rules
- Exactly 20 geographic seats: 5 Europe / 5 Asia / 5 Americas / 5 Other regions-Eurasia.
- The 5/5/5/5 allocation cannot be changed by a model or silently bypassed during failover.
- Permanent seat replacement is same-bloc and requires user approval.
- Temporary task failover does not change seat membership.
- Provider permissions are granular, visible, scoped and revocable.
- Default paid-service budget is €0; no purchase or paid API without explicit approval.
- The user approves production changes, sensitive external data sharing, new permissions and releases.
- Candidate models are not active members until legal, privacy, security, access and benchmark checks pass.

## Workspace UI preview
The current preview includes a chat workspace with an experimental local Ollama adapter, user-managed local memory, voice/screen-share status views, a learning center and a self-improvement workflow explainer. Ollama must be installed separately with a local model; no Council cloud provider, microphone access, screen capture or autonomous repository agent is connected yet. See [app/README.md](app/README.md) for exact scope.

## Desktop preview
The first Tauri 2 Windows desktop preview is in [app/](app/README.md), on branch `feature/001-windows-desktop-mvp`. Review [PR #3](https://github.com/BigD2920/the-council/pull/3). Roster policy tests passed in earlier Windows CI; an expanded suite and local Ollama Rust integration are now awaiting a fresh Windows build. An earlier packaging run found a missing ICO, now added. Do not assume an installer exists until a successful Actions artifact is verified.

## Current implementation limits
The preview includes a local dashboard, seat placeholders, candidate observatory, nomination/approval workflow, versioned JSON backup/restore and optional local Ollama chat. It does **not** yet connect AI providers, run voice or screen sharing, coordinate twenty models, execute computer actions, sync to cloud or install signed background updates.

## Design direction
Three styles are being considered: Future Command, The Round Table and Modern Hybrid. See [DESIGN_DIRECTIONS.md](DESIGN_DIRECTIONS.md). Modern Hybrid is the recommended usability baseline; the final visual choice remains with the user.

## Project boundary
The Council is independent of JobHunter and other applications.
