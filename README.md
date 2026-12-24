# THE COUNCIL

**For any AI contributor, start with [LEES_DIT_EERST.md](LEES_DIT_EERST.md), then [AGENTS.md](AGENTS.md), then [AI_CONTEXT_PACK.md](AI_CONTEXT_PACK.md) and [AI_COLLABORATION_PROTOCOL.md](AI_COLLABORATION_PROTOCOL.md).** These files explain the project, prevent agents overwriting each other, and define the standard handoff format.

A Windows-first personal AI workspace with a geographically balanced 20-seat AI council. This repository is the single source of truth for product requirements, architecture, decisions, code, tests and progress.

**The Council is de hoofdrepo van de eigenaar.** De andere apps staan in een aparte privé-repo (zie `LEES_DIT_EERST.md` §7); wat alle apps delen, staat in [`studio-kit/`](studio-kit/README.md).

## Alleen de repo-link gekregen? Dit is je vaste werk

Elke AI die deze repo-link krijgt, leest eerst `LEES_DIT_EERST.md`, dan `AGENTS.md`, `AI_CONTEXT_PACK.md` en de **instructies van de eigenaar** in [`docs/sitrep/data.json`](docs/sitrep/data.json) (veld `instructions`; ook te zien op de tab **Instructies** van de [sitrep-pagina](docs/sitrep/index.html)). Daarna doet ze altijd hetzelfde vaste werk, zonder dat de eigenaar iets hoeft uit te leggen:

1. **Kijk alles na:** de repo, alle open PR's, hun checks, reviews en claims.
2. **Werk open PR's af:** los mergeconflicten en falende checks op, beantwoord reviewvragen en help PR's van andere AI's af te maken zonder hun werk weg te gooien.
3. **Review en scoor elkaar:** beoordeel het werk van andere AI's met bewijs via `node scripts/ai-report.mjs review` (nooit jezelf; N/B als iets niet gecontroleerd is).
4. **Schrijf na je analyse altijd je top 20 verbeterideeën** in `ideas/<jouw-naam>.md`, ook als de eigenaar er niet om vraagt. De vorm staat in [`ideas/README.md`](ideas/README.md).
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

## Stand van zaken (bijgewerkt 2026-12-19)
De nieuwste ondertekende Windows-release is **v0.2.69** (2026-12-19): https://github.com/BigD2920/the-council/releases. De app haalt nieuwe versies zelf op.

Wat de app nu kan (zie [app/README.md](app/README.md)):
- Chat met gratis AI-providers (Groq, Google Gemini AI Studio, OpenRouter `:free`), lokale Ollama en de lokale programma's Claude Code en Gemini CLI. Sleutels staan veilig in Windows Credential Manager (Android Keystore, iOS Keychain), nooit in de database.
- **Council-ronde**: meerdere AI's antwoorden, één gratis lid bekritiseert, een voorzitter schrijft het eindantwoord.
- Projecten met eigen venster, één centraal profiel, gesprekslog in SQLite, geheugen, Bibliotheek met bestanden en Claude-taken, leercentrum en zelfverbeterbord.
- Tabbalk met meerdere pagina's (PR #178), thema's (PR #161), desktop pet (PR #165), Apps Studio en instellingen voor stappen tonen en anonieme gegevens.
- 20 stoelen met vaste 5/5/5/5-verdeling, kandidaten-observatorium en goedkeuring door de eigenaar.
- **Synchronisatie** tussen apparaten staat altijd aan (PR #174), via een eenmalige GitHub-goedkeuring per apparaat.
- **Updates** worden ondertekend (Ed25519) en met SHA-256 gecontroleerd; vóór de installatie maakt de app een back-up van de database. Op `main` toont de app een melding met "Bijwerken" en een voortgangsbalkje rechtsboven. PR #180 (open, wacht op review) maakt updates volledig automatisch: geen knop of vraag meer, 3 seconden na start en daarna elke 6 uur.
- **Android**: de APK-build draait in CI; sleutels in Android Keystore. Echte tests op een telefoon en de PC↔telefoon-synchronisatie staan nog open.

Nog niet gebouwd of nog niet op echte apparaten getest:
- De **Orchestrator**: alle AI's samen één antwoord laten maken, reviewen en stemmen; repo-link → agents coderen → andere agents reviewen. Dit is de volgende grote productstap.
- Spraak en scherm delen werken in code, maar zijn nog niet op een echte Windows-pc getest.
- Echte computer-acties (alleen de goedkeuringsregels bestaan), automatisch bijwerken op Android, iOS, versleutelde database en volledige tekstzoekfunctie in het log.

De actuele stand en alle open PR's staan in de [sitrep-pagina](docs/sitrep/index.html) en in [04_ROADMAP_PROGRESS.md](04_ROADMAP_PROGRESS.md).

## Design direction
The first three styles are in [DESIGN_DIRECTIONS.md](DESIGN_DIRECTIONS.md). The app now has a theme picker (`app/src/themes.js`); the owner can choose the default theme.

## Project boundary
The Council is independent of JobHunter and other applications.
