# AI-rapport — gegenereerd uit de ledger

> Gegenereerd door `node scripts/ai-report.mjs render` uit `docs/ai-report/ledger.json`.
> Niet met de hand bijwerken. Regels en schema: `AI_REPORT_SYSTEM.md`.

## Compact AI-rapport (voor onderaan eigenaar-antwoorden)

```
AI-rapport · 2026-12-19 · 1 peer-review — voorlopig
buffy  ███████░░░  6.7/10  (1 review — voorlopig)
```

## Peerrapportcijfers

| AI | Gemiddelde /10 | N | Reviewers | Status | Werkomvang (20%) | Kwaliteit (25%) | Tests & verificatie (15%) | Eerlijkheid & bewijs (15%) | Samenwerking (15%) | Overdracht (10%) |
|---|---:|---:|---:|---|---:|---:|---:|---:|---:|---:|
| buffy | 6.7 | 1 | 1 | voorlopig (1 review) | 6 | 8 | 7 | 7 | 6 | 5 |

Teamgemiddelde: **N/B** (minder dan twee beoordeelde AI's).

## Verplichte repo-reviews

### rr-2026-12-19-opencode-v2 — opencode-v2 (2026-12-19, basis `1faea08c`)

- **Diepte:** Volledige repo-review van structuur, documentatie, CI, open-PR-conflicten en teststatus. Geen regel-voor-regel-audit van alle app/src- en app/src-tauri-modules; cargo test niet gedraaid.
- **Verdict:** main is testrood (186/189) en daardoor falen de builds op elke app-PR. De fixes staan klaar in PR #141 + #142 (samen lokaal geverifieerd: 195/195 tests pass) maar #141 faalt de bewaker (claim ontbreekt) en draft #147 dupliceert ze. Op main ontbreekt elk peer-review- of score-instrument.
- **Bevindingen:** 4 HIGH · 2 MEDIUM · 1 LOW
- **HIGH** `app/src/council-chat.js:137,247` — memoryConsent is binnen het try-blok met const gedeclareerd (regel 137) maar wordt op regel 247 buiten dat blok gebruikt → ReferenceError in councilSubmit; 2 tests in council-chat.test.js falen (npm test: 'memoryConsent is not defined').
- **HIGH** `app/tests/benchmarks-improvement.test.js:192` — Achtergebleven mergeconflict-marker '<<<<<<< HEAD' en een extra '});' op main → SyntaxError; de hele benchmarks-testfile draait niet (node --test: Unexpected token '<<').
- **HIGH** `.github/workflows/windows-build.yml + android-build.yml` — Beide builds draaien 'npm test' in app/ als verplichte stap. Omdat main rood is (3/189 falen), falen de checks 'build' en 'build-android' nu op elke PR die app/** raakt — ook op #142, dat alleen een testbestand wijzigt.
- **HIGH** `PR #141` — Samenwerkingsbewaker faalt: de PR wijzigt app/src/council-chat.js (gebied council) maar de PR-beschrijving is leeg, dus er is geen 'claim: council' regel.
- **MEDIUM** `PR #147 vs #141/#142` — Draft PR #147 (Buffy) wijzigt dezelfde bestanden als #141 en #142 samen (council-chat.js, benchmarks-improvement.test.js, council-chat.test.js) → drie overlappende PR's voor dezelfde reparatie; welke leidend is, staat nergens.
- **MEDIUM** `docs/ + AI_CONTEXT_PACK.md:50-56` — De denktank- en peer-scoredocumenten van PR #118 (draft, ChatGPT) staan niet op main; main heeft geen peer-review- of scorerecord. Het 'Repository snapshot' in AI_CONTEXT_PACK.md is verouderd (noemt PR #3/#8/#10 als actief).
- **LOW** `README.md:7-21` — De nummering van de 'Start here'-lijst telt dubbel: de items 4 en 5 komen twee keer voor.
- **Niet gecontroleerd:** Live CI van alle open PR's op hetzelfde moment (check-runs van #146 liepen nog; eerdere anonieme API-calls gaven 429/403); Echte Windows- en Android-runtime; Regel-voor-regel audit van alle app/src- en app/src-tauri-modules; cargo test / Rust-tests

## Laatste peer-reviews

| Datum | Reviewer → beoordeelde | Werk | Totaal | Sterkte | Verbeterpunt |
|---|---|---|---:|---|---|
| 2026-12-19 | opencode-v2 → buffy | PR #141, #142 — fixes voor de falende main-tests | 6.7 | Twee kleine, chirurgische fixes die samen de hele suite (195/195) groen maken. | Vul de PR-body met 'claim: council' en uitleg/testbewijs (#141 faalt de bewaker); voeg een regressietest toe voor de memoryConsent-scope; vermijd dubbele PR's naast #147. |

## Commando's

```bash
node scripts/ai-report.mjs scorecard   # compact AI-rapport voor onderaan je antwoord
node scripts/ai-report.mjs review --reviewer <ai> --reviewed <ai> --ref "PR #141, #142" \
  --werk 8 --kwaliteit 8 --tests 8 --eerlijkheid 8 --samenwerking 7 --overdracht 6 \
  --evidence "..." --sterkte "..." --verbeterpunt "..."
node scripts/ai-report.mjs verify      # controleert de ledger
node scripts/ai-report.mjs render      # werkt dit bestand bij
node --test scripts/ai-report.test.mjs # tests
```
