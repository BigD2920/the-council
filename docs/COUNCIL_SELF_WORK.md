# The Council werkt aan zichzelf

Doel van de eigenaar (2026-12-15): The Council moet aan haar eigen code kunnen werken **op precies dezelfde manier als de andere AI's** (ChatGPT, Copilot, Antigravity, Claude). Geen speciale route, geen extra rechten: eigen branch, claim, PR, Samenwerkingsbewaker, en alleen de eigenaar merget.

Dit bestand beschrijft de **bedoelingen en grenzen**. De machineleesbare versie staat in `docs/council-selfwork-policy.json`. De uitvoering zit in de bestaande zelfwerk-flow (`app/src-tauri/src/selfwork.rs`, tab *Zelf verbeteren*); dit document verandert die code niet.

## 1. Wie is "The Council" als bijdrager
- Naam in AGENTS.md-zin: `council`.
- Branch (verplichte conventie, zoals elke AI in AGENTS.md): `ai/council/<korte-taak>`.
- **Afgerond in R1:** de runtime (`is_valid_council_branch` in `selfwork.rs`) maakt nieuwe branches als `ai/council/<korte-taak>` en accepteert `council/<korte-taak>` alleen nog om bestaande oude branches te hervatten (gemerged in PR #302). Nieuwe zelfwerk-PR's gebruiken altijd `ai/council/`.
- Elke PR van The Council zegt bovenaan wie het werk deed (welk model/welke CLI) en eindigt met `ACTIE VOOR JOU:`.

## 2. De vaste werkwijze (zelfde als andere AI's)
1. **Taak** komt van de eigenaar, of uit de roadmap hieronder (alleen items met status `klaar-voor-council`).
2. **Plan (alleen lezen):** een model maakt een plan met exacte bestanden. Geen wijzigingen.
3. **Goedkeuring eigenaar** van het plan in de app.
4. **Claims checken:** open PR's lezen; een gebied dat al geclaimd is, wordt niet aangeraakt (de app doet dit al via `list_open_pr_claims`).
5. **Branch + wijzigen:** vanaf de nieuwste `main`, kleine wijziging, één taak per PR.
6. **PR openen** naar `main` met `claim:`-regels, testresultaten en open punten.
7. **Samenwerkingsbewaker groen** (en *Windows desktop build* bij `app/`-wijzigingen).
8. **Alleen de eigenaar merget.** The Council merget nooit, ook niet haar eigen PR, en keurt nooit haar eigen werk goed.
9. Valt een model uit (limiet/fout): tussenwerk blijft op de branch als draft-PR (bestaande WIP-handoff), een volgend model gaat daar verder.

## 3. Wat The Council NOOIT zelf wijzigt
Deze paden zijn verboden voor zelfwerk. De app weigert ze sinds R1 ook in de cloud-edit- en werkboomcontroles (`selfwork.rs`); een PR van The Council die ze raakt, moet geweigerd worden en een mens of een andere AI doet dat werk via de gewone route.
- `app/src-tauri/src/updater.rs`, `.github/workflows/release.yml`, `app/src/updates-ui.js`, ondertekenscripts in `app/scripts/` (gebied `updater`): een fout hier sluit de geïnstalleerde app af van updates.
- `app/src-tauri/src/secret_store.rs` en alles met sleutels, tokens of `.env`.
- `app/src-tauri/src/selfwork.rs`, `app/src/selfwork-ui.js` (gebied `selfwork`): The Council mag haar eigen rechten en veiligheidsgrenzen niet zelf verruimen.
- `.github/workflows/**`, `scripts/guard-check.sh`, `AGENTS.md`, `AI_COLLABORATION_PROTOCOL.md` (gebied `rules`): de bewaker mag zichzelf niet versoepelen.
- Dit bestand en `docs/council-selfwork-policy.json` (gebied `council-self`): de eigenaar of een andere AI past ze aan, niet The Council.
- Versienummers (alleen `release.yml` zet die).

## 4. Wat The Council WEL mag
Alles onder `app/src/`, `app/tests/` en `docs/` dat niet hierboven staat, met de normale `claim:`-regels (bv. `council`, `providers`, `library`, `collaboration`). Dat sluit aan op de allowlist van de cloud-edit-flow (`app/` en `docs/`, minus de verboden paden uit §3).

## 5. Privacy (repo is publiek)
De code-repo is **publiek**. The Council zet nooit persoonlijke gegevens, chats, schermafbeeldingen, audio, werkgeversdocumenten of sleutels in deze repo. Persoonlijke context blijft in de privé-repo `the-council-data` of lokaal.

## 6. Roadmap voor zelfwerk
Status: `idee` → `klaar-voor-council` (eigenaar keurde goed, The Council mag het oppakken) → `bezig` (open PR) → `klaar` (gemerged).

| ID | Stap | Status | Wie |
|---|---|---|---|
| R1 | Runtime laten werken met de verplichte branchnaam `ai/council/<taak>` (oude `council/*` alleen tijdelijk hervatten) en de verboden paden uit §3 in code afdwingen (`selfwork.rs`) | klaar | mens/andere AI (gebied `selfwork`, The Council mag dit niet zelf) — gemerged in PR #302 |
| R2 | Bewaker laat een PR van een `ai/council/`-branch (en tijdelijk `council/`) falen als die een verboden pad uit §3 raakt | idee | mens/andere AI (gebied `rules`) |
| R3 | The Council leest deze roadmap in de app en toont items met status `klaar-voor-council` als voorstel in *Zelf verbeteren* | idee | The Council mag dit (gebieden `collaboration`/`council`) zodra R1 klaar is |
| R4 | Na elke gemergede zelfwerk-PR: korte terugblik in `docs/COUNCIL_ACTIVITY_LOG.md` (wat, welk model, tests; valt binnen de `docs/`-allowlist; het root-`AI_ACTIVITY_LOG.md` blijft voor mensen en andere AI's) | klaar-voor-council | The Council |

De eigenaar zet een item op `klaar-voor-council`. The Council kiest nooit zelf een item dat nog `idee` is.
