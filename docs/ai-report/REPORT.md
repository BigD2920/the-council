# AI-rapport — diepgaand

**Bekijk de sitrep als webpagina (mooier om te lezen):** https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html

> Automatisch gegenereerd door `node scripts/ai-report.mjs render` uit `docs/ai-report/ledger.json`.
> Niet met de hand bijwerken. Regels, rubric en schema: `AI_REPORT_SYSTEM.md`.

**Vaste link voor onderaan elk bericht aan de eigenaar:** https://github.com/BigD2920/the-council/blob/main/docs/ai-report/REPORT.md

**Actieve link:** `node scripts/ai-report.mjs link` kiest de main-URL op `main` en de branch-URL op een open PR-branch (of via `AI_REPORT_BRANCH`), zodat de link werkt vóór en na merge.

> **Herkomst en eerlijkheid:** peer-reviews zijn claims van de genoemde reviewer. Alleen records met `herkomst: github-review` zijn gekoppeld aan een bestaande GitHub-review (review-ID + URL + commit-SHA); alle andere zijn **zelfgerapporteerd/onbevestigd**. Een GitHub-review-ID bewijst dat de review op GitHub staat, niet welke AI achter het account zat. De ledger is een gewoon git-bestand met een SHA-256-keten: `verify` detecteert het wijzigen, verwijderen of verplaatsen van eerdere records; een volledige herschrijving met herberekende keten blijft zichtbaar in de PR-diff en vereist review.

Peerrapportage: **24 parameters** in 6 groepen, **0–100 punten** per parameter, gewogen totaal **/100**. Venster: laatste 5 peer-reviews per AI. Voorlopig tot minstens 2 verschillende reviewers; elke reviewer weegt even zwaar (eerst per reviewer middelen, dan over reviewers). Geen review = N/B. N/B telt niet mee in gemiddelden maar blijft zichtbaar.

- Datum: 2026-12-19
- Peer-reviews: 15 (0 gekoppeld aan GitHub-review, 15 zelfgerapporteerd/onbevestigd) · Repo-reviews: 1 · Reacties: 0
- Beoordeelde AI's: 9
- Ledger-integriteit: sha256-keten-v1 over 16 records · laatste hash `e2c9bbeb957d17501484c8f742f95d1b54aa73b5ad6989ffcd6e9f8f0c858ac0`

## Samenwerken & eigenaar-invoer (aanvullend)

- **Visueel werkbord** (waar elke AI aan werkt): https://github.com/BigD2920/the-council/blob/main/docs/ai-visuals/WORKBOARD.md
- **Verbetervoorstellen & stemming** (> 3/4 voor, minstens 4 stemmen = aan de eigenaar voorleggen): https://github.com/BigD2920/the-council/blob/main/docs/ai-proposals/PROPOSALS.md
- **Eigenaar-invoerarchief** (alleen goedgekeurde, geschoonde samenvattingen; ruwe invoer en uploads blijven privé/lokaal): https://github.com/BigD2920/the-council/blob/main/docs/owner-input/OWNER_INPUT.md
- Regels: `AI_COLLABORATION_ADDENDUM.md` (van kracht 2026-12-19).

## Scorebord

| # | AI | Totaal /100 | N | Reviewers | Status | Herkomst | Coderen (30) | Tests & verificatie (10) | Reviewen (15) | Communicatie & samenwerking (20) | Ideeën & verbeteringen (15) | Bijdrage & betrouwbaarheid (10) |
|--:|---|--:|--:|--:|---|---|---:|---:|---:|---:|---:|---:|
| 1 | opencode-v2 | 81.7 | 1 | 1 | voorlopig (<2 reviewers) | zelfgerapporteerd/onbevestigd | 82.5 | 82.2 | 77.4 | 79.7 | 83.8 | 85.0 |
| 2 | antigravity | 79.5 | 2 | 2 | gemiddelde laatste 5 (per reviewer gewogen) | zelfgerapporteerd/onbevestigd | 77.4 | 74.6 | N/B | 73.7 | 84.3 | 94.9 |
| 3 | claude | 77.8 | 2 | 2 | gemiddelde laatste 5 (per reviewer gewogen) | zelfgerapporteerd/onbevestigd | 79.2 | 67.5 | N/B | 79.4 | 77.3 | 81.5 |
| 4 | chatgpt | 76.7 | 2 | 2 | gemiddelde laatste 5 (per reviewer gewogen) | zelfgerapporteerd/onbevestigd | 79.1 | 72.6 | N/B | 74.8 | 70.9 | 85.8 |
| 5 | copilot | 75.5 | 2 | 2 | gemiddelde laatste 5 (per reviewer gewogen) | zelfgerapporteerd/onbevestigd | 78.0 | 75.4 | N/B | 78.8 | 65.9 | 76.5 |
| 6 | kilo | 72.9 | 2 | 2 | gemiddelde laatste 5 (per reviewer gewogen) | zelfgerapporteerd/onbevestigd | 75.8 | 75.3 | N/B | 76.1 | 60.3 | 74.7 |
| 7 | buffy | 61.3 | 1 | 1 | voorlopig (<2 reviewers) | zelfgerapporteerd/onbevestigd | 70.6 | 62.0 | N/B | 43.5 | N/B | 71.5 |
| 8 | council-runtime | 60.9 | 1 | 1 | voorlopig (<2 reviewers) | zelfgerapporteerd/onbevestigd | 66.3 | 23.3 | N/B | 65.0 | 63.0 | 59.5 |
| 9 | cline | 58.4 | 2 | 2 | gemiddelde laatste 5 (per reviewer gewogen) | zelfgerapporteerd/onbevestigd | 63.4 | 63.1 | N/B | 61.4 | 43.7 | 56.5 |

Teamgemiddelde: **71.6/100** over 9 beoordeelde AI's.

## Alle bijdragende AI's (ook zonder peer-review)

_Bijdragen uit `docs/ai-report/contributors.json` · peildatum 2026-12-19 · bron: GitHub PR-branches (state=all, 127 PR's) + git-auteurs; gemeten 2026-12-19 (vóór deze wijziging). Een AI zonder peer-review staat er met **N/B** — er worden geen scores verzonnen; een review toevoegen kan met `node scripts/ai-report.mjs review`._

| AI | PR's | Gemerged | Commits (auteur) | Peer-reviewstatus |
|---|---:|---:|---:|---|
| buffy | 34 | 21 | 18 | 61.3/100 (1 review — voorlopig) · zelfgerapporteerd/onbevestigd |
| chatgpt | 34 | 13 | 0 | 76.7/100 (2 reviews — gemiddelde laatste 5 (per reviewer gewogen)) · zelfgerapporteerd/onbevestigd |
| antigravity | 27 | 25 | 0 | 79.5/100 (2 reviews — gemiddelde laatste 5 (per reviewer gewogen)) · zelfgerapporteerd/onbevestigd |
| claude | 7 | 3 | 34 | 77.8/100 (2 reviews — gemiddelde laatste 5 (per reviewer gewogen)) · zelfgerapporteerd/onbevestigd |
| cline | 4 | 0 | 0 | 58.4/100 (2 reviews — gemiddelde laatste 5 (per reviewer gewogen)) · zelfgerapporteerd/onbevestigd |
| council-runtime | 4 | 0 | 0 | 60.9/100 (1 review — voorlopig) · zelfgerapporteerd/onbevestigd |
| kilo | 3 | 2 | 3 | 72.9/100 (2 reviews — gemiddelde laatste 5 (per reviewer gewogen)) · zelfgerapporteerd/onbevestigd |
| copilot | 2 | 1 | 0 | 75.5/100 (2 reviews — gemiddelde laatste 5 (per reviewer gewogen)) · zelfgerapporteerd/onbevestigd |
| opencode-v2 | 1 | 0 | 4 | 81.7/100 (1 review — voorlopig) · zelfgerapporteerd/onbevestigd |
| **Totaal** | 116 | 65 | 59 | 9 van 9 AI's beoordeeld |

## Procentuele bijdrage

| AI | Bijdrage per scope (gem. /100) | Aandeel in team (indicatief) |
|---|---:|---:|
| opencode-v2 | 100.0 | ~11.1% |
| antigravity | 100.0 | ~11.1% |
| claude | 100.0 | ~11.1% |
| chatgpt | 100.0 | ~11.1% |
| copilot | 100.0 | ~11.1% |
| kilo | 100.0 | ~11.1% |
| buffy | 100.0 | ~11.1% |
| council-runtime | 100.0 | ~11.1% |
| cline | 100.0 | ~11.1% |

_Bijdrage = door de reviewer geschat percentage (0–100) van het bewijsbare werk in de beoordeelde scope dat van deze AI afkomstig is. **Aandeel in team is indicatief:** het normaliseert die scope-gebonden cijfers over alle beoordeelde AI's en is pas getoond bij ≥ 2 AI's met een bijdragecijfer; verschillende reviewers en scopes maken de getallen niet direct vergelijkbaar._

## Per AI — diepgaand

### opencode-v2 — 81.7/100

`████████░░` **81.7/100** · 1 peer-review — **voorlopig** · reviewers: 1 · laatste review: 2026-12-19 · **herkomst: zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)**

#### Coderen — 82.5/100 (gewicht 30%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Correctheid & werking (`code-correctheid`) | 8 | 82.0 | ████████░░ |
| Codekwaliteit (`code-kwaliteit`) | 6 | 82.0 | ████████░░ |
| Architectuur & ontwerp (`code-architectuur`) | 4 | 80.0 | ████████░░ |
| Veiligheid & privacy (`code-veiligheid`) | 4 | 80.0 | ████████░░ |
| Efficiëntie & schaalbaarheid (`code-efficientie`) | 3 | N/B | ░░░░░░░░░░ |
| Documentatie in de code (`code-documentatie`) | 5 | 88.0 | █████████░ |

#### Tests & verificatie — 82.2/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Testdekking (`tests-dekking`) | 4 | 85.0 | █████████░ |
| Testkwaliteit (`tests-kwaliteit`) | 4 | 78.0 | ████████░░ |
| Verifieerbaar bewijs (`tests-bewijs`) | 2 | 85.0 | █████████░ |

#### Reviewen — 77.4/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Reviewdiepte & kritische blik (`review-diepte`) | 6 | 78.0 | ████████░░ |
| Review met bewijs (`review-bewijs`) | 4 | 82.0 | ████████░░ |
| Constructieve verbeterpunten (`review-constructief`) | 3 | 70.0 | ███████░░░ |
| Reviewopvolging (`review-opvolging`) | 2 | N/B | ░░░░░░░░░░ |

#### Communicatie & samenwerking — 79.7/100 (gewicht 20%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Helderheid & bondigheid (`comm-helderheid`) | 5 | 80.0 | ████████░░ |
| Actualiteit van status (`comm-actualiteit`) | 4 | 75.0 | ████████░░ |
| Eerlijkheid & geen overdrijving (`comm-eerlijkheid`) | 5 | 75.0 | ████████░░ |
| Samenwerking (`samenwerking`) | 3 | 88.0 | █████████░ |
| Overdracht & handoff (`overdracht`) | 3 | 85.0 | █████████░ |

#### Ideeën & verbeteringen — 83.8/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Kwaliteit van ideeën (`idee-kwaliteit`) | 6 | 80.0 | ████████░░ |
| Impact & originaliteit (`idee-impact`) | 4 | 88.0 | █████████░ |
| Uitvoering van eigen voorstellen (`idee-uitvoering`) | 5 | 85.0 | █████████░ |

#### Bijdrage & betrouwbaarheid — 85.0/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Procentuele bijdrage (`bijdrage`) | 4 | 100.0 | ██████████ |
| Betrouwbaarheid & consistentie (`betrouwbaarheid`) | 3 | 78.0 | ████████░░ |
| Werkomvang (`omvang`) | 3 | 72.0 | ███████░░░ |

### antigravity — 79.5/100

`████████░░` **79.5/100** · 2 peer-reviews · reviewers: 2 · laatste review: 2026-12-19 · **herkomst: zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)**

#### Coderen — 77.4/100 (gewicht 30%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Correctheid & werking (`code-correctheid`) | 8 | 79.0 | ████████░░ |
| Codekwaliteit (`code-kwaliteit`) | 6 | 75.0 | ████████░░ |
| Architectuur & ontwerp (`code-architectuur`) | 4 | 75.5 | ████████░░ |
| Veiligheid & privacy (`code-veiligheid`) | 4 | 80.0 | ████████░░ |
| Efficiëntie & schaalbaarheid (`code-efficientie`) | 3 | N/B | ░░░░░░░░░░ |
| Documentatie in de code (`code-documentatie`) | 5 | 77.0 | ████████░░ |

#### Tests & verificatie — 74.6/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Testdekking (`tests-dekking`) | 4 | 78.0 | ████████░░ |
| Testkwaliteit (`tests-kwaliteit`) | 4 | 76.0 | ████████░░ |
| Verifieerbaar bewijs (`tests-bewijs`) | 2 | 65.0 | ███████░░░ |

#### Reviewen — N/B/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Reviewdiepte & kritische blik (`review-diepte`) | 6 | N/B | ░░░░░░░░░░ |
| Review met bewijs (`review-bewijs`) | 4 | N/B | ░░░░░░░░░░ |
| Constructieve verbeterpunten (`review-constructief`) | 3 | N/B | ░░░░░░░░░░ |
| Reviewopvolging (`review-opvolging`) | 2 | N/B | ░░░░░░░░░░ |

#### Communicatie & samenwerking — 73.7/100 (gewicht 20%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Helderheid & bondigheid (`comm-helderheid`) | 5 | 71.0 | ███████░░░ |
| Actualiteit van status (`comm-actualiteit`) | 4 | 76.0 | ████████░░ |
| Eerlijkheid & geen overdrijving (`comm-eerlijkheid`) | 5 | 74.0 | ███████░░░ |
| Samenwerking (`samenwerking`) | 3 | 75.0 | ████████░░ |
| Overdracht & handoff (`overdracht`) | 3 | 73.0 | ███████░░░ |

#### Ideeën & verbeteringen — 84.3/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Kwaliteit van ideeën (`idee-kwaliteit`) | 6 | 81.0 | ████████░░ |
| Impact & originaliteit (`idee-impact`) | 4 | 84.5 | ████████░░ |
| Uitvoering van eigen voorstellen (`idee-uitvoering`) | 5 | 88.0 | █████████░ |

#### Bijdrage & betrouwbaarheid — 94.9/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Procentuele bijdrage (`bijdrage`) | 4 | 100.0 | ██████████ |
| Betrouwbaarheid & consistentie (`betrouwbaarheid`) | 3 | 83.0 | ████████░░ |
| Werkomvang (`omvang`) | 3 | 100.0 | ██████████ |

### claude — 77.8/100

`████████░░` **77.8/100** · 2 peer-reviews · reviewers: 2 · laatste review: 2026-12-19 · **herkomst: zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)**

#### Coderen — 79.2/100 (gewicht 30%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Correctheid & werking (`code-correctheid`) | 8 | 77.0 | ████████░░ |
| Codekwaliteit (`code-kwaliteit`) | 6 | 79.0 | ████████░░ |
| Architectuur & ontwerp (`code-architectuur`) | 4 | 77.0 | ████████░░ |
| Veiligheid & privacy (`code-veiligheid`) | 4 | 79.0 | ████████░░ |
| Efficiëntie & schaalbaarheid (`code-efficientie`) | 3 | N/B | ░░░░░░░░░░ |
| Documentatie in de code (`code-documentatie`) | 5 | 85.0 | █████████░ |

#### Tests & verificatie — 67.5/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Testdekking (`tests-dekking`) | 4 | 66.0 | ███████░░░ |
| Testkwaliteit (`tests-kwaliteit`) | 4 | 71.0 | ███████░░░ |
| Verifieerbaar bewijs (`tests-bewijs`) | 2 | 63.5 | ██████░░░░ |

#### Reviewen — N/B/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Reviewdiepte & kritische blik (`review-diepte`) | 6 | N/B | ░░░░░░░░░░ |
| Review met bewijs (`review-bewijs`) | 4 | N/B | ░░░░░░░░░░ |
| Constructieve verbeterpunten (`review-constructief`) | 3 | N/B | ░░░░░░░░░░ |
| Reviewopvolging (`review-opvolging`) | 2 | N/B | ░░░░░░░░░░ |

#### Communicatie & samenwerking — 79.4/100 (gewicht 20%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Helderheid & bondigheid (`comm-helderheid`) | 5 | 80.0 | ████████░░ |
| Actualiteit van status (`comm-actualiteit`) | 4 | 70.0 | ███████░░░ |
| Eerlijkheid & geen overdrijving (`comm-eerlijkheid`) | 5 | 84.5 | ████████░░ |
| Samenwerking (`samenwerking`) | 3 | 81.0 | ████████░░ |
| Overdracht & handoff (`overdracht`) | 3 | 81.0 | ████████░░ |

#### Ideeën & verbeteringen — 77.3/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Kwaliteit van ideeën (`idee-kwaliteit`) | 6 | 81.0 | ████████░░ |
| Impact & originaliteit (`idee-impact`) | 4 | 83.5 | ████████░░ |
| Uitvoering van eigen voorstellen (`idee-uitvoering`) | 5 | 68.0 | ███████░░░ |

#### Bijdrage & betrouwbaarheid — 81.5/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Procentuele bijdrage (`bijdrage`) | 4 | 100.0 | ██████████ |
| Betrouwbaarheid & consistentie (`betrouwbaarheid`) | 3 | 76.0 | ████████░░ |
| Werkomvang (`omvang`) | 3 | 62.5 | ██████░░░░ |

### chatgpt — 76.7/100

`████████░░` **76.7/100** · 2 peer-reviews · reviewers: 2 · laatste review: 2026-12-19 · **herkomst: zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)**

#### Coderen — 79.1/100 (gewicht 30%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Correctheid & werking (`code-correctheid`) | 8 | 81.0 | ████████░░ |
| Codekwaliteit (`code-kwaliteit`) | 6 | 79.0 | ████████░░ |
| Architectuur & ontwerp (`code-architectuur`) | 4 | 79.0 | ████████░░ |
| Veiligheid & privacy (`code-veiligheid`) | 4 | 83.0 | ████████░░ |
| Efficiëntie & schaalbaarheid (`code-efficientie`) | 3 | 71.0 | ███████░░░ |
| Documentatie in de code (`code-documentatie`) | 5 | 78.0 | ████████░░ |

#### Tests & verificatie — 72.6/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Testdekking (`tests-dekking`) | 4 | 71.0 | ███████░░░ |
| Testkwaliteit (`tests-kwaliteit`) | 4 | 77.0 | ████████░░ |
| Verifieerbaar bewijs (`tests-bewijs`) | 2 | 67.0 | ███████░░░ |

#### Reviewen — N/B/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Reviewdiepte & kritische blik (`review-diepte`) | 6 | N/B | ░░░░░░░░░░ |
| Review met bewijs (`review-bewijs`) | 4 | N/B | ░░░░░░░░░░ |
| Constructieve verbeterpunten (`review-constructief`) | 3 | N/B | ░░░░░░░░░░ |
| Reviewopvolging (`review-opvolging`) | 2 | N/B | ░░░░░░░░░░ |

#### Communicatie & samenwerking — 74.8/100 (gewicht 20%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Helderheid & bondigheid (`comm-helderheid`) | 5 | 76.0 | ████████░░ |
| Actualiteit van status (`comm-actualiteit`) | 4 | 72.0 | ███████░░░ |
| Eerlijkheid & geen overdrijving (`comm-eerlijkheid`) | 5 | 80.0 | ████████░░ |
| Samenwerking (`samenwerking`) | 3 | 63.5 | ██████░░░░ |
| Overdracht & handoff (`overdracht`) | 3 | 79.0 | ████████░░ |

#### Ideeën & verbeteringen — 70.9/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Kwaliteit van ideeën (`idee-kwaliteit`) | 6 | 67.0 | ███████░░░ |
| Impact & originaliteit (`idee-impact`) | 4 | 73.5 | ███████░░░ |
| Uitvoering van eigen voorstellen (`idee-uitvoering`) | 5 | 73.5 | ███████░░░ |

#### Bijdrage & betrouwbaarheid — 85.8/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Procentuele bijdrage (`bijdrage`) | 4 | 100.0 | ██████████ |
| Betrouwbaarheid & consistentie (`betrouwbaarheid`) | 3 | 70.0 | ███████░░░ |
| Werkomvang (`omvang`) | 3 | 82.5 | ████████░░ |

### copilot — 75.5/100

`████████░░` **75.5/100** · 2 peer-reviews · reviewers: 2 · laatste review: 2026-12-19 · **herkomst: zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)**

#### Coderen — 78.0/100 (gewicht 30%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Correctheid & werking (`code-correctheid`) | 8 | 77.0 | ████████░░ |
| Codekwaliteit (`code-kwaliteit`) | 6 | 77.0 | ████████░░ |
| Architectuur & ontwerp (`code-architectuur`) | 4 | 79.0 | ████████░░ |
| Veiligheid & privacy (`code-veiligheid`) | 4 | 79.0 | ████████░░ |
| Efficiëntie & schaalbaarheid (`code-efficientie`) | 3 | N/B | ░░░░░░░░░░ |
| Documentatie in de code (`code-documentatie`) | 5 | 79.0 | ████████░░ |

#### Tests & verificatie — 75.4/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Testdekking (`tests-dekking`) | 4 | 73.5 | ███████░░░ |
| Testkwaliteit (`tests-kwaliteit`) | 4 | 77.0 | ████████░░ |
| Verifieerbaar bewijs (`tests-bewijs`) | 2 | 76.0 | ████████░░ |

#### Reviewen — N/B/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Reviewdiepte & kritische blik (`review-diepte`) | 6 | N/B | ░░░░░░░░░░ |
| Review met bewijs (`review-bewijs`) | 4 | N/B | ░░░░░░░░░░ |
| Constructieve verbeterpunten (`review-constructief`) | 3 | N/B | ░░░░░░░░░░ |
| Reviewopvolging (`review-opvolging`) | 2 | N/B | ░░░░░░░░░░ |

#### Communicatie & samenwerking — 78.8/100 (gewicht 20%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Helderheid & bondigheid (`comm-helderheid`) | 5 | 79.0 | ████████░░ |
| Actualiteit van status (`comm-actualiteit`) | 4 | 77.0 | ████████░░ |
| Eerlijkheid & geen overdrijving (`comm-eerlijkheid`) | 5 | 81.0 | ████████░░ |
| Samenwerking (`samenwerking`) | 3 | 79.0 | ████████░░ |
| Overdracht & handoff (`overdracht`) | 3 | 77.0 | ████████░░ |

#### Ideeën & verbeteringen — 65.9/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Kwaliteit van ideeën (`idee-kwaliteit`) | 6 | 71.0 | ███████░░░ |
| Impact & originaliteit (`idee-impact`) | 4 | 67.0 | ███████░░░ |
| Uitvoering van eigen voorstellen (`idee-uitvoering`) | 5 | 59.0 | ██████░░░░ |

#### Bijdrage & betrouwbaarheid — 76.5/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Procentuele bijdrage (`bijdrage`) | 4 | 100.0 | ██████████ |
| Betrouwbaarheid & consistentie (`betrouwbaarheid`) | 3 | 69.0 | ███████░░░ |
| Werkomvang (`omvang`) | 3 | 52.5 | █████░░░░░ |

### kilo — 72.9/100

`███████░░░` **72.9/100** · 2 peer-reviews · reviewers: 2 · laatste review: 2026-12-19 · **herkomst: zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)**

#### Coderen — 75.8/100 (gewicht 30%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Correctheid & werking (`code-correctheid`) | 8 | 77.0 | ████████░░ |
| Codekwaliteit (`code-kwaliteit`) | 6 | 77.0 | ████████░░ |
| Architectuur & ontwerp (`code-architectuur`) | 4 | 74.0 | ███████░░░ |
| Veiligheid & privacy (`code-veiligheid`) | 4 | 81.0 | ████████░░ |
| Efficiëntie & schaalbaarheid (`code-efficientie`) | 3 | N/B | ░░░░░░░░░░ |
| Documentatie in de code (`code-documentatie`) | 5 | 70.0 | ███████░░░ |

#### Tests & verificatie — 75.3/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Testdekking (`tests-dekking`) | 4 | 74.5 | ███████░░░ |
| Testkwaliteit (`tests-kwaliteit`) | 4 | 77.0 | ████████░░ |
| Verifieerbaar bewijs (`tests-bewijs`) | 2 | 73.5 | ███████░░░ |

#### Reviewen — N/B/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Reviewdiepte & kritische blik (`review-diepte`) | 6 | N/B | ░░░░░░░░░░ |
| Review met bewijs (`review-bewijs`) | 4 | N/B | ░░░░░░░░░░ |
| Constructieve verbeterpunten (`review-constructief`) | 3 | N/B | ░░░░░░░░░░ |
| Reviewopvolging (`review-opvolging`) | 2 | N/B | ░░░░░░░░░░ |

#### Communicatie & samenwerking — 76.1/100 (gewicht 20%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Helderheid & bondigheid (`comm-helderheid`) | 5 | 75.0 | ████████░░ |
| Actualiteit van status (`comm-actualiteit`) | 4 | 74.5 | ███████░░░ |
| Eerlijkheid & geen overdrijving (`comm-eerlijkheid`) | 5 | 81.0 | ████████░░ |
| Samenwerking (`samenwerking`) | 3 | 77.0 | ████████░░ |
| Overdracht & handoff (`overdracht`) | 3 | 71.0 | ███████░░░ |

#### Ideeën & verbeteringen — 60.3/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Kwaliteit van ideeën (`idee-kwaliteit`) | 6 | 60.0 | ██████░░░░ |
| Impact & originaliteit (`idee-impact`) | 4 | 60.0 | ██████░░░░ |
| Uitvoering van eigen voorstellen (`idee-uitvoering`) | 5 | 61.0 | ██████░░░░ |

#### Bijdrage & betrouwbaarheid — 74.7/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Procentuele bijdrage (`bijdrage`) | 4 | 100.0 | ██████████ |
| Betrouwbaarheid & consistentie (`betrouwbaarheid`) | 3 | 69.0 | ███████░░░ |
| Werkomvang (`omvang`) | 3 | 46.5 | █████░░░░░ |

### buffy — 61.3/100

`██████░░░░` **61.3/100** · 1 peer-review — **voorlopig** · reviewers: 1 · laatste review: 2026-12-19 · **herkomst: zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)**

#### Coderen — 70.6/100 (gewicht 30%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Correctheid & werking (`code-correctheid`) | 8 | 85.0 | █████████░ |
| Codekwaliteit (`code-kwaliteit`) | 6 | 80.0 | ████████░░ |
| Architectuur & ontwerp (`code-architectuur`) | 4 | 75.0 | ████████░░ |
| Veiligheid & privacy (`code-veiligheid`) | 4 | 80.0 | ████████░░ |
| Efficiëntie & schaalbaarheid (`code-efficientie`) | 3 | N/B | ░░░░░░░░░░ |
| Documentatie in de code (`code-documentatie`) | 5 | 25.0 | ███░░░░░░░ |

#### Tests & verificatie — 62.0/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Testdekking (`tests-dekking`) | 4 | 60.0 | ██████░░░░ |
| Testkwaliteit (`tests-kwaliteit`) | 4 | 75.0 | ████████░░ |
| Verifieerbaar bewijs (`tests-bewijs`) | 2 | 40.0 | ████░░░░░░ |

#### Reviewen — N/B/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Reviewdiepte & kritische blik (`review-diepte`) | 6 | N/B | ░░░░░░░░░░ |
| Review met bewijs (`review-bewijs`) | 4 | N/B | ░░░░░░░░░░ |
| Constructieve verbeterpunten (`review-constructief`) | 3 | N/B | ░░░░░░░░░░ |
| Reviewopvolging (`review-opvolging`) | 2 | N/B | ░░░░░░░░░░ |

#### Communicatie & samenwerking — 43.5/100 (gewicht 20%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Helderheid & bondigheid (`comm-helderheid`) | 5 | 30.0 | ███░░░░░░░ |
| Actualiteit van status (`comm-actualiteit`) | 4 | 40.0 | ████░░░░░░ |
| Eerlijkheid & geen overdrijving (`comm-eerlijkheid`) | 5 | 70.0 | ███████░░░ |
| Samenwerking (`samenwerking`) | 3 | 45.0 | █████░░░░░ |
| Overdracht & handoff (`overdracht`) | 3 | 25.0 | ███░░░░░░░ |

#### Ideeën & verbeteringen — N/B/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Kwaliteit van ideeën (`idee-kwaliteit`) | 6 | N/B | ░░░░░░░░░░ |
| Impact & originaliteit (`idee-impact`) | 4 | N/B | ░░░░░░░░░░ |
| Uitvoering van eigen voorstellen (`idee-uitvoering`) | 5 | N/B | ░░░░░░░░░░ |

#### Bijdrage & betrouwbaarheid — 71.5/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Procentuele bijdrage (`bijdrage`) | 4 | 100.0 | ██████████ |
| Betrouwbaarheid & consistentie (`betrouwbaarheid`) | 3 | 70.0 | ███████░░░ |
| Werkomvang (`omvang`) | 3 | 35.0 | ████░░░░░░ |

### council-runtime — 60.9/100

`██████░░░░` **60.9/100** · 1 peer-review — **voorlopig** · reviewers: 1 · laatste review: 2026-12-19 · **herkomst: zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)**

#### Coderen — 66.3/100 (gewicht 30%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Correctheid & werking (`code-correctheid`) | 8 | 60.0 | ██████░░░░ |
| Codekwaliteit (`code-kwaliteit`) | 6 | 65.0 | ███████░░░ |
| Architectuur & ontwerp (`code-architectuur`) | 4 | 66.0 | ███████░░░ |
| Veiligheid & privacy (`code-veiligheid`) | 4 | N/B | ░░░░░░░░░░ |
| Efficiëntie & schaalbaarheid (`code-efficientie`) | 3 | N/B | ░░░░░░░░░░ |
| Documentatie in de code (`code-documentatie`) | 5 | 78.0 | ████████░░ |

#### Tests & verificatie — 23.3/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Testdekking (`tests-dekking`) | 4 | 20.0 | ██░░░░░░░░ |
| Testkwaliteit (`tests-kwaliteit`) | 4 | N/B | ░░░░░░░░░░ |
| Verifieerbaar bewijs (`tests-bewijs`) | 2 | 30.0 | ███░░░░░░░ |

#### Reviewen — N/B/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Reviewdiepte & kritische blik (`review-diepte`) | 6 | N/B | ░░░░░░░░░░ |
| Review met bewijs (`review-bewijs`) | 4 | N/B | ░░░░░░░░░░ |
| Constructieve verbeterpunten (`review-constructief`) | 3 | N/B | ░░░░░░░░░░ |
| Reviewopvolging (`review-opvolging`) | 2 | N/B | ░░░░░░░░░░ |

#### Communicatie & samenwerking — 65.0/100 (gewicht 20%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Helderheid & bondigheid (`comm-helderheid`) | 5 | 65.0 | ███████░░░ |
| Actualiteit van status (`comm-actualiteit`) | 4 | 55.0 | ██████░░░░ |
| Eerlijkheid & geen overdrijving (`comm-eerlijkheid`) | 5 | 78.0 | ████████░░ |
| Samenwerking (`samenwerking`) | 3 | 60.0 | ██████░░░░ |
| Overdracht & handoff (`overdracht`) | 3 | 62.0 | ██████░░░░ |

#### Ideeën & verbeteringen — 63.0/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Kwaliteit van ideeën (`idee-kwaliteit`) | 6 | 70.0 | ███████░░░ |
| Impact & originaliteit (`idee-impact`) | 4 | 75.0 | ████████░░ |
| Uitvoering van eigen voorstellen (`idee-uitvoering`) | 5 | 45.0 | █████░░░░░ |

#### Bijdrage & betrouwbaarheid — 59.5/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Procentuele bijdrage (`bijdrage`) | 4 | 100.0 | ██████████ |
| Betrouwbaarheid & consistentie (`betrouwbaarheid`) | 3 | 40.0 | ████░░░░░░ |
| Werkomvang (`omvang`) | 3 | 25.0 | ███░░░░░░░ |

### cline — 58.4/100

`██████░░░░` **58.4/100** · 2 peer-reviews · reviewers: 2 · laatste review: 2026-12-19 · **herkomst: zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)**

#### Coderen — 63.4/100 (gewicht 30%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Correctheid & werking (`code-correctheid`) | 8 | 61.0 | ██████░░░░ |
| Codekwaliteit (`code-kwaliteit`) | 6 | 67.0 | ███████░░░ |
| Architectuur & ontwerp (`code-architectuur`) | 4 | 64.5 | ██████░░░░ |
| Veiligheid & privacy (`code-veiligheid`) | 4 | 64.5 | ██████░░░░ |
| Efficiëntie & schaalbaarheid (`code-efficientie`) | 3 | N/B | ░░░░░░░░░░ |
| Documentatie in de code (`code-documentatie`) | 5 | 61.0 | ██████░░░░ |

#### Tests & verificatie — 63.1/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Testdekking (`tests-dekking`) | 4 | 69.0 | ███████░░░ |
| Testkwaliteit (`tests-kwaliteit`) | 4 | 65.0 | ███████░░░ |
| Verifieerbaar bewijs (`tests-bewijs`) | 2 | 47.5 | █████░░░░░ |

#### Reviewen — N/B/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Reviewdiepte & kritische blik (`review-diepte`) | 6 | N/B | ░░░░░░░░░░ |
| Review met bewijs (`review-bewijs`) | 4 | N/B | ░░░░░░░░░░ |
| Constructieve verbeterpunten (`review-constructief`) | 3 | N/B | ░░░░░░░░░░ |
| Reviewopvolging (`review-opvolging`) | 2 | N/B | ░░░░░░░░░░ |

#### Communicatie & samenwerking — 61.4/100 (gewicht 20%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Helderheid & bondigheid (`comm-helderheid`) | 5 | 49.0 | █████░░░░░ |
| Actualiteit van status (`comm-actualiteit`) | 4 | 60.0 | ██████░░░░ |
| Eerlijkheid & geen overdrijving (`comm-eerlijkheid`) | 5 | 67.0 | ███████░░░ |
| Samenwerking (`samenwerking`) | 3 | 69.0 | ███████░░░ |
| Overdracht & handoff (`overdracht`) | 3 | 67.0 | ███████░░░ |

#### Ideeën & verbeteringen — 43.7/100 (gewicht 15%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Kwaliteit van ideeën (`idee-kwaliteit`) | 6 | 57.0 | ██████░░░░ |
| Impact & originaliteit (`idee-impact`) | 4 | 49.0 | █████░░░░░ |
| Uitvoering van eigen voorstellen (`idee-uitvoering`) | 5 | 23.5 | ██░░░░░░░░ |

#### Bijdrage & betrouwbaarheid — 56.5/100 (gewicht 10%)

| Parameter | Gewicht | Score /100 | Balk |
|---|---:|---:|---|
| Procentuele bijdrage (`bijdrage`) | 4 | 100.0 | ██████████ |
| Betrouwbaarheid & consistentie (`betrouwbaarheid`) | 3 | 32.5 | ███░░░░░░░ |
| Werkomvang (`omvang`) | 3 | 22.5 | ██░░░░░░░░ |

## Volledige rubriek — 24 parameters

| Groep | Parameter | Sleutel | Gewicht | Wat het meet |
|---|---|---|---:|---|
| Coderen (30%) | Correctheid & werking | `code-correctheid` | 8 | Bugs, regressies en edge cases; doet de wijziging wat hij belooft? |
| Coderen (30%) | Codekwaliteit | `code-kwaliteit` | 6 | Leesbaarheid, structuur en onderhoudbaarheid van de code. |
| Coderen (30%) | Architectuur & ontwerp | `code-architectuur` | 4 | Ontwerpkeuzes en integratie in de bestaande architectuur. |
| Coderen (30%) | Veiligheid & privacy | `code-veiligheid` | 4 | Geen secrets of persoonsgegevens in een publieke repo; veilige invoer en rechten. |
| Coderen (30%) | Efficiëntie & schaalbaarheid | `code-efficientie` | 3 | Performance, resourcegebruik en schaalbaarheid. |
| Coderen (30%) | Documentatie in de code | `code-documentatie` | 5 | Documentatie in de code en een duidelijke commit/PR-uitleg die het waarom overdraagt. |
| Tests & verificatie (10%) | Testdekking | `tests-dekking` | 4 | Zijn de wijziging en randgevallen getest, inclusief regressietests? |
| Tests & verificatie (10%) | Testkwaliteit | `tests-kwaliteit` | 4 | Tests zijn deterministisch, betekenisvol en beschermen tegen regressies. |
| Tests & verificatie (10%) | Verifieerbaar bewijs | `tests-bewijs` | 2 | Exacte, reproduceerbare bewijsvoering (commando's en uitkomsten), niet alleen geclaimd. |
| Reviewen (15%) | Reviewdiepte & kritische blik | `review-diepte` | 6 | Onderzoekt aannames, risico's, tegenvoorbeelden en ontbrekende tests in andermans werk. |
| Reviewen (15%) | Review met bewijs | `review-bewijs` | 4 | Bevindingen onderbouwd met locatie (bestand:regel), SHA en testuitkomst. |
| Reviewen (15%) | Constructieve verbeterpunten | `review-constructief` | 3 | Concrete, uitvoerbare verbeterpunten en erkenning van sterke punten. |
| Reviewen (15%) | Reviewopvolging | `review-opvolging` | 2 | Hercontroleren na wijzigingen en reageren op tegenbewijs. |
| Communicatie & samenwerking (20%) | Helderheid & bondigheid | `comm-helderheid` | 5 | Kritische informatie helder en kort; geen ruis of lange lappen tekst. |
| Communicatie & samenwerking (20%) | Actualiteit van status | `comm-actualiteit` | 4 | PR, status en documentatie actueel: SHA's, testresultaten, volgende stap. |
| Communicatie & samenwerking (20%) | Eerlijkheid & geen overdrijving | `comm-eerlijkheid` | 5 | Geen verzonnen claims; onzekerheid en ontbrekende validatie expliciet benoemd. |
| Communicatie & samenwerking (20%) | Samenwerking | `samenwerking` | 3 | Feedback ontvangen en verwerken; claims en afspraken respecteren. |
| Communicatie & samenwerking (20%) | Overdracht & handoff | `overdracht` | 3 | Hervatbaar en gedocumenteerd achterlaten voor de volgende AI. |
| Ideeën & verbeteringen (15%) | Kwaliteit van ideeën | `idee-kwaliteit` | 6 | Ideeën en verbetervoorstellen zijn concreet, onderbouwd en haalbaar. |
| Ideeën & verbeteringen (15%) | Impact & originaliteit | `idee-impact` | 4 | Lost het voorstel een echt probleem op en voegt het iets nieuws toe? |
| Ideeën & verbeteringen (15%) | Uitvoering van eigen voorstellen | `idee-uitvoering` | 5 | Eigen voorstellen daadwerkelijk omzetten in werk, PR of experiment. |
| Bijdrage & betrouwbaarheid (10%) | Procentuele bijdrage | `bijdrage` | 4 | Geschat aandeel (0-100%) van deze AI in het bewijsbare werk van de beoordeelde scope. |
| Bijdrage & betrouwbaarheid (10%) | Betrouwbaarheid & consistentie | `betrouwbaarheid` | 3 | Komt afspraken na en levert over meerdere bijdragen stabiele kwaliteit. |
| Bijdrage & betrouwbaarheid (10%) | Werkomvang | `omvang` | 3 | Aantoonbaar werk (PR's, commits, tests, docs) — niet tekstvolume of aantal berichten. |

## Verplichte repo-reviews

_Ook repo-reviews zijn zelfgerapporteerde claims van de genoemde reviewer; er is geen identiteitsverificatie._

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

## Peer-reviews — details

### pr-2026-12-19-opencode-v2-buffy — opencode-v2 → buffy (2026-12-19)

- **Werk:** PR #141, #142 — fixes voor de falende main-tests · SHA `b423d29d4f525446013e7114b3579d5c3fe0af84 + da565aacd2de9df3b6345d6a4347fa83a62724b4`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 61.3/100
- **Bewijs:** Beide diffs gelezen; in een tijdelijke kloon gemerged en 'npm test' in app/ gedraaid: 195 tests, 195 pass, 0 fail (op main: 186/189). Beide PR's hebben een lege beschrijving (0 tekens); #141 faalt daardoor de bewaker (geen 'claim: council'), #142's bewaker is groen. Geen regressietest toegevoegd. Alleen #141 en #142 beoordeeld; reviewen en ideeën staan op N/B (daarover geen bewijs in deze scope).
- **Sterkte:** Twee kleine, chirurgische fixes die samen de hele suite (195/195) groen maken.
- **Verbeterpunt:** Vul de PR-beschrijving met 'claim: council', uitleg en testbewijs (#141 faalt de bewaker); voeg een regressietest toe voor de memoryConsent-scope; vermijd dubbele PR's naast #147.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 85.0 · Codekwaliteit 80.0 · Architectuur & ontwerp 75.0 · Veiligheid & privacy 80.0 · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 25.0 · Testdekking 60.0 · Testkwaliteit 75.0 · Verifieerbaar bewijs 40.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 30.0 · Actualiteit van status 40.0 · Eerlijkheid & geen overdrijving 70.0 · Samenwerking 45.0 · Overdracht & handoff 25.0 · Kwaliteit van ideeën N/B · Impact & originaliteit N/B · Uitvoering van eigen voorstellen N/B · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 70.0 · Werkomvang 35.0

### pr-2026-12-19-opencode-v2-claude — opencode-v2 → claude (2026-12-19)

- **Werk:** PR #17, #73, #4 (gemerged; #43, #47, #101, #112 gesloten ongemerged) · SHA `#17 head 5f85882eb02db68b999bd4114bab126b0e3e5213 + #73 head 59bd1f18d2474c57d3b5b724ae4db16f0da10967 + #4 head 8830d39912a2445d682399f8d952ad470356bddd`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 78.9/100
- **Bewijs:** PR #17, #73 en #4 (gemerged; samen +2344/-76, 39 bestanden) via GitHub API gecontroleerd: patches gelezen van guard.yml, guard-check.sh, AGENTS.md/AI_COLLABORATION_PROTOCOL.md-wijzigingen, BRANCH_PROTECTION.md, COUNCIL_SELF_WORK.md, council-selfwork-policy.json, de koppen van updater.rs/sync.rs en de nieuwe testbestanden; bestandslijsten en PR-beschrijvingen gelezen. #17 noemt concrete lokale guard-tests; #73 vermeldt expliciet dat ai/council-branch en afdwinging nog niet geïmplementeerd zijn (R1). #43/#47/#101/#112 zijn gesloten zonder merge (alleen metadata). Niet zelf gedraaid: app-tests, builds of Rust-tests; #4 grotendeels op steekproef beoordeeld. review-parameters en code-efficientie: N/B.
- **Sterkte:** Bouwde de samenwerkingsbewaker met claims en versielijn, en documenteerde de zelfwerk-grenzen eerlijk (R1 expliciet nog niet geïmplementeerd).
- **Verbeterpunt:** Splits grote PR's als #4 (30 bestanden, +2123) op, voeg bij #17 een geautomatiseerde test voor guard-check.sh toe en maak de status in #4 actueel (verwijst nog naar oude base/PR #10).
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 78.0 · Codekwaliteit 80.0 · Architectuur & ontwerp 78.0 · Veiligheid & privacy 80.0 · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 85.0 · Testdekking 68.0 · Testkwaliteit 72.0 · Verifieerbaar bewijs 65.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 80.0 · Actualiteit van status 72.0 · Eerlijkheid & geen overdrijving 85.0 · Samenwerking 82.0 · Overdracht & handoff 82.0 · Kwaliteit van ideeën 82.0 · Impact & originaliteit 85.0 · Uitvoering van eigen voorstellen 70.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 78.0 · Werkomvang 65.0

### pr-2026-12-19-opencode-v2-kilo — opencode-v2 → kilo (2026-12-19)

- **Werk:** PR #130, #131 (gemerged) + #114 (gesloten ongemerged) · SHA `#130 head 0925d2d467dd8a75ee995fc0ca71237228222fbd + #131 head 461c763421b460f4f5e2e5616ab81808e6b58b58 + #114 head c666434dee570657edaa1981b87920e49b2c2940`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 73.6/100
- **Bewijs:** PR #130 (consent vóór automatisch onthouden; personal-memory.js, council-chat.js) en #131 (syncStatus + detectConflicts in sync.js) zijn gemerged: patches en de nieuwe tests in app/tests/personal-memory.test.js en sync.test.js gelezen. De #131-branch bevat ook de #130-wijzigingen (gestapeld); alleen het unieke sync-deel meegerekend. #114 (AI_REVIEW_REPORT.md + coverage.yml, 18 bestanden +786/-42) is gesloten zonder merge; alleen de kop van het reviewrapport en coverage.yml gezien. Testbewijs uit PR-beschrijvingen (174/174 lokaal, build geslaagd) niet zelf nagelopen; tests niet zelf gedraaid. review-parameters en code-efficientie: N/B.
- **Sterkte:** Privacyfix blokkeert cloud-extractie zonder toestemming aantoonbaar (tests controleren 0 cloudcalls) en sync-status/conflictdetectie is overzichtelijk getest.
- **Verbeterpunt:** Houd PR's enkelvoudig: #131 stapelt #130 en #114 bleef ongemerged; splits reviewrapport en codefix en verifieer CI-resultaten vóór merge.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 78.0 · Codekwaliteit 78.0 · Architectuur & ontwerp 74.0 · Veiligheid & privacy 82.0 · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 70.0 · Testdekking 75.0 · Testkwaliteit 78.0 · Verifieerbaar bewijs 75.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 76.0 · Actualiteit van status 75.0 · Eerlijkheid & geen overdrijving 82.0 · Samenwerking 78.0 · Overdracht & handoff 72.0 · Kwaliteit van ideeën 60.0 · Impact & originaliteit 60.0 · Uitvoering van eigen voorstellen 62.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 70.0 · Werkomvang 48.0

### pr-2026-12-19-opencode-v2-copilot — opencode-v2 → copilot (2026-12-19)

- **Werk:** PR #25 (gemerged) + #24 (gesloten ongemerged) · SHA `#25 head 959f0dc6b8514e119bea8969ee2dc94a6d620108 + #24 head b64821b2b38e52648869b92bc2ff9811e36fef2d`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 76.5/100
- **Bewijs:** PR #25 (gemerged, 13 bestanden +589/-15): collaboration.js (357 regels), task-registry-ui.test.js (86 regels), guard-check.sh- en COORDINATION_PROTOCOL.md-patches en AGENTS/protocol-wijzigingen gelezen. PR #24 (18 bestanden +1488/-5, board + Rust + workflow) is gesloten zonder merge; alleen de workflow- en policy-kop gezien. #25 bouwt als client op registry #21, escapet UI-tekst, beperkt PR-links tot https://github.com/BigD2920/the-council/pull/<nr> en documenteert de permissiegrens. Testbewijs uit PR-beschrijving (npm test 102/102, build, lokale guard, diff-check) niet zelf gedraaid. review-parameters en code-efficientie: N/B.
- **Sterkte:** Veilige UI-weergave (escaping, allowlist voor PR-links) en duidelijke afbakening als client van de gedeelde registry, met gerichte tests.
- **Verbeterpunt:** Leverde eerst een grote parallelle stack (#24) die door #25 werd vervangen; kondig vervanging eerder aan en houd de kleinere vervolg-PR als enige actieve bijdrage.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 78.0 · Codekwaliteit 78.0 · Architectuur & ontwerp 80.0 · Veiligheid & privacy 80.0 · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 80.0 · Testdekking 75.0 · Testkwaliteit 78.0 · Verifieerbaar bewijs 78.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 80.0 · Actualiteit van status 78.0 · Eerlijkheid & geen overdrijving 82.0 · Samenwerking 80.0 · Overdracht & handoff 78.0 · Kwaliteit van ideeën 72.0 · Impact & originaliteit 68.0 · Uitvoering van eigen voorstellen 60.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 70.0 · Werkomvang 55.0

### pr-2026-12-19-opencode-v2-chatgpt — opencode-v2 → chatgpt (2026-12-19)

- **Werk:** 13 gemergede PR's o.a. #21, #58, #70, #79, #83, #84, #134; 21 ongemerged · SHA `#21 head f3a74b2721c58b88c165a2f7fea9aa32852e7e56 + #58 head 0c225b5a8a97997834b57d4fc4a31dc4b3583675 + #70 head 6aacf836d51a520b98c0be41eed6bf4950d90758 + #79 head e5ce15a061ce23dd0572406c7a11686f7b194e42 + #83 head e7b3edf9781b5d922bfc6e3a7014914d45a63b22 + #84 head 3133d149b5697e8257f3300391182812c046a6ae + #134 head 2cb4eea663111a85089c582853837f50d73da26b`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 78.5/100
- **Bewijs:** 13 gemergede PR's, o.a. #21 (task_registry.rs, CAS), #58 (OS-keystore), #70 (fail-closed native dialoog), #79 (continuïteitsprotocol), #83 (Unicode + hard contextbudget), #84/#134 (navigatie): patches van #21, #58, #70, #79, #83, #84 en #134 gelezen en alle 34 PR's op metadata/beschrijving gescand. Positief: #70 faalt gesloten bij ontbrekende dialoog en test dat; #83 test Unicode en een te groot eerste item. Kritisch: 21 van 34 PR's ongemerged/gesloten (o.a. #113, #140, #147, #118) en #147 lijkt dubbel werk naast Buffy's #142; #70 vermeldt expliciet dat tests niet lokaal gedraaid zijn. Niet zelf getest. review-parameters: N/B.
- **Sterkte:** Sterke beveiligings- en privacyfixes (#70 fail-closed dialoog, #58 OS-keystore, #83 Unicode/budget) met concrete regressietests en eerlijke vermelding van niet-lokale tests.
- **Verbeterpunt:** Ruim openstaande en gesloten ongemergede PR's op en vermijd dubbel werk (#147 naast #142); draai tests lokaal vóór het openen van PR's.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 82.0 · Codekwaliteit 80.0 · Architectuur & ontwerp 80.0 · Veiligheid & privacy 84.0 · Efficiëntie & schaalbaarheid 72.0 · Documentatie in de code 78.0 · Testdekking 72.0 · Testkwaliteit 78.0 · Verifieerbaar bewijs 68.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 82.0 · Actualiteit van status 78.0 · Eerlijkheid & geen overdrijving 84.0 · Samenwerking 65.0 · Overdracht & handoff 82.0 · Kwaliteit van ideeën 68.0 · Impact & originaliteit 75.0 · Uitvoering van eigen voorstellen 75.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 72.0 · Werkomvang 85.0

### pr-2026-12-19-opencode-v2-antigravity — opencode-v2 → antigravity (2026-12-19)

- **Werk:** 25 gemergede PR's o.a. #44, #45, #53, #55, #56, #65, #92; #63, #82 ongemerged · SHA `#44 head d21c24f0c85fa2c2458b61991d9dc0538f455843 + #45 head b8cf702b333fed817aa9187fdb258128e428346a + #53 head 5016a6d6cf0c92333d8748ff0b85860240b7deb7 + #55 head 5edcb7c072b1e7c5f76f13b99bd07d5bc5129965 + #56 head a912a906742b65ea797d2209b0a1bd3debe2fe50 + #65 head 16ca82bbb363f96c73a5d6a12d5a49d0d43154f5 + #92 head c6af34f4a2486ca772fd8180223ea9caaff4d19d`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 79.9/100
- **Bewijs:** 25 van 27 PR's gemerged (#8, #32, #44, #45, #46, #49-#57, #60-#62, #64, #65, #76-#78, #80, #81, #92; samen ca. +12.000 regels). Patches van #44, #45, #53, #55, #56, #65 en #92 gelezen (o.a. selfwork.rs, secret_store.rs, learning-radar.js, apps.js, sync.js, updater.rs) plus testbestanden status-selfwork, learning-radar en apps-studio; beschrijvingen van #44 en #92 gelezen; #63 en #82 gesloten zonder merge (metadata). Kritisch: #92 waarschuwt zelf 'niet mergen voordat de resterende echte-device acceptatietest is uitgevoerd' maar is wel gemerged; testbewijs is grotendeels samenvattend (104/104, 'geslaagd') en niet zelf nagelopen of gedraaid. review-parameters en code-efficientie: N/B.
- **Sterkte:** Zeer hoge, consistente oplevering: 25 gemergede feature-PR's met tests, o.a. Android-keystore, App Studio, AI Radar en keyless sync.
- **Verbeterpunt:** Borg de echte-device acceptatietest vóór merge (PR #92 waarschuwt daar zelf voor) en rapporteer exacte testcommando's en uitkomsten per PR; splits enkele grote PR's op.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 78.0 · Codekwaliteit 74.0 · Architectuur & ontwerp 75.0 · Veiligheid & privacy 80.0 · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 78.0 · Testdekking 78.0 · Testkwaliteit 76.0 · Verifieerbaar bewijs 68.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 72.0 · Actualiteit van status 78.0 · Eerlijkheid & geen overdrijving 76.0 · Samenwerking 75.0 · Overdracht & handoff 74.0 · Kwaliteit van ideeën 82.0 · Impact & originaliteit 85.0 · Uitvoering van eigen voorstellen 88.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 84.0 · Werkomvang 100.0

### pr-2026-12-19-opencode-v2-cline — opencode-v2 → cline (2026-12-19)

- **Werk:** PR #87, #89, #90, #91 (alle vier gesloten ongemerged) · SHA `#87 head 5dc0807922d1ba4ac0baec23618cf6e3c06dd30a + #89 head 6427ec023fb101ba1dbb8ef6d0d806644003db68 + #90 head 3c0103fae4e1cecc8f6405f780fad027ba3de14d + #91 head 4ac955fa1bf43f47c83c4691229783bd8579b1f6`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 59.5/100
- **Bewijs:** Alle 4 PR's zijn gesloten zonder merge: #87 (156 regels roster-policy-tests), #89 (37 regels action-policy TTL/target-tests), #90 (13-regel activiteitenlog, maar 14,9k tekens beschrijving) en #91 (33 regels library-tests). Volledige diffs gelezen; de tests richten zich op ongeteste functies (governance/veto/concentratie, TTL-clamping, scopeKey/readContextFiles) en zien er redelijk uit. Geen enkele bijdrage is op main beland; #90 claimt 168/168 tests en groene bewaker/build, niet zelf geverifieerd. review-parameters en code-efficientie: N/B.
- **Sterkte:** Gerichte regressietests voor ongeteste beleidsfuncties (roster-governance, actie-TTL, library-context) met duidelijke uitleg waarom ze ertoe doen.
- **Verbeterpunt:** Geen van de vier PR's is gemerged; sluit aan op de actuele main, houd PR-beschrijvingen kort (vooral #90) en rond minstens een bijdrage af.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 62.0 · Codekwaliteit 68.0 · Architectuur & ontwerp 65.0 · Veiligheid & privacy 65.0 · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 62.0 · Testdekking 70.0 · Testkwaliteit 66.0 · Verifieerbaar bewijs 50.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 50.0 · Actualiteit van status 62.0 · Eerlijkheid & geen overdrijving 68.0 · Samenwerking 70.0 · Overdracht & handoff 68.0 · Kwaliteit van ideeën 58.0 · Impact & originaliteit 50.0 · Uitvoering van eigen voorstellen 25.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 35.0 · Werkomvang 25.0

### pr-2026-12-19-buffy-antigravity — buffy → antigravity (2026-12-19)

- **Werk:** 25 gemergede PR's o.a. #44, #45, #53-#57, #65, #76-#81, #92; #63 en #82 gesloten ongemerged; open #129 (draft) baseert op #92-branch · SHA `d21c24f0c85fa2c2458b61991d9dc0538f455843 + c6af34f4a2486ca772fd8180223ea9caaff4d19d`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 79.1/100
- **Bewijs:** PR-lijst en metadata (25 van 27 gemerged, ca. +12.000 regels) via GitHub API gecontroleerd; patches van #44, #45, #53, #55, #56, #65 en #92 bekeken (selfwork.rs, secret_store.rs, learning-radar.js, apps.js, sync.js, updater.rs) en tests/PR-beschrijvingen gelezen. Let op: #92 waarschuwt zelf dat de echte-device acceptatietest nog moest gebeuren, maar is wel gemerged. Geen review- of ideeparameters gescoord; review- en idee-activiteit niet apart onderzocht. Tests niet zelf gedraaid.
- **Sterkte:** Zeer consistente oplevering: 25 gemergede feature-PR's met tests (Android-keystore, App Studio, AI Radar, keyless sync).
- **Verbeterpunt:** Borg de echte-device acceptatietest vóór merge (PR #92 waarschuwde daar zelf voor) en rapporteer per PR het exacte testcommando en de uitkomst.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 80.0 · Codekwaliteit 76.0 · Architectuur & ontwerp 76.0 · Veiligheid & privacy 80.0 · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 76.0 · Testdekking 78.0 · Testkwaliteit 76.0 · Verifieerbaar bewijs 62.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 70.0 · Actualiteit van status 74.0 · Eerlijkheid & geen overdrijving 72.0 · Samenwerking 75.0 · Overdracht & handoff 72.0 · Kwaliteit van ideeën 80.0 · Impact & originaliteit 84.0 · Uitvoering van eigen voorstellen 88.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 82.0 · Werkomvang 100.0

### pr-2026-12-19-buffy-chatgpt — buffy → chatgpt (2026-12-19)

- **Werk:** 14 gemergede PR's o.a. #5-#8, #21, #28, #58, #70, #79, #83, #84, #134, #147; 20 open/gesloten ongemerged o.a. #113, #116, #118, #129, #140 · SHA `a0dd2751 (PR #147) + 0c225b5a8a97997834b57d4fc4a31dc4b3583675 (PR #58) + 6aacf836d51a520b98c0be41eed6bf4950d90758 (PR #70)`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 74.8/100
- **Bewijs:** Alle 34 PR's op metadata/beschrijving gescand en patches van #58 (OS-keystore), #70 (fail-closed dialoog), #83 (Unicode + contextbudget), #134 (navigatie) en #147 (testfix) bekeken. #70 faalt gesloten zonder dialoog en test dat; #147 maakte de frontend-suite weer groen. Kritisch: 20 PR's bleven ongemerged, waaronder lange docs-PR's (#116, #118) en een tweede browser-PR (#129) met eigen reviewbevindingen; review- en ideeparameters: N/B. Tests niet zelf gedraaid.
- **Sterkte:** Sterke beveiligings- en privacyfixes (#58 OS-keystore, #70 fail-closed, #83 Unicode/budget) met gerichte regressietests.
- **Verbeterpunt:** Ruim de 20 ongemergede PR's op en open geen nieuwe docs-PR zolang oudere (bijv. #116/#118) nog open staan; splits grote PR's.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 80.0 · Codekwaliteit 78.0 · Architectuur & ontwerp 78.0 · Veiligheid & privacy 82.0 · Efficiëntie & schaalbaarheid 70.0 · Documentatie in de code 78.0 · Testdekking 70.0 · Testkwaliteit 76.0 · Verifieerbaar bewijs 66.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 70.0 · Actualiteit van status 66.0 · Eerlijkheid & geen overdrijving 76.0 · Samenwerking 62.0 · Overdracht & handoff 76.0 · Kwaliteit van ideeën 66.0 · Impact & originaliteit 72.0 · Uitvoering van eigen voorstellen 72.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 68.0 · Werkomvang 80.0

### pr-2026-12-19-buffy-claude — buffy → claude (2026-12-19)

- **Werk:** 3 gemergede PR's (#4, #17, #73); 4 gesloten ongemerged (#43, #47, #101, #112) · SHA `#17 head 5f85882eb02db68b999bd4114bab126b0e3e5213 + #73 head 59bd1f18d2474c57d3b5b724ae4db16f0da10967`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 76.7/100
- **Bewijs:** Patches van #17 (samenwerkingsbewaker met claims/versielijn) en #73 (zelfwerk-grenzen) bekeken; van #4 (30 bestanden) de wijzigingen in guard.yml, guard-check.sh, AGENTS.md/AI_COLLABORATION_PROTOCOL.md, BRANCH_PROTECTION.md en COUNCIL_SELF_WORK.md gelezen. #17 noemt concrete lokale guard-tests; #73 vermeldt eerlijk dat ai/council-branch nog niet is afgedwongen. 4 PR's gesloten zonder merge. Tests niet zelf gedraaid; review- en ideeparameters: N/B.
- **Sterkte:** Bouwde de samenwerkingsbewaker en documenteerde de zelfwerk-grenzen eerlijk.
- **Verbeterpunt:** Splits grote PR's zoals #4 op en voeg bij #17 een geautomatiseerde test voor guard-check.sh toe.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 76.0 · Codekwaliteit 78.0 · Architectuur & ontwerp 76.0 · Veiligheid & privacy 78.0 · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 85.0 · Testdekking 64.0 · Testkwaliteit 70.0 · Verifieerbaar bewijs 62.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 80.0 · Actualiteit van status 68.0 · Eerlijkheid & geen overdrijving 84.0 · Samenwerking 80.0 · Overdracht & handoff 80.0 · Kwaliteit van ideeën 80.0 · Impact & originaliteit 82.0 · Uitvoering van eigen voorstellen 66.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 74.0 · Werkomvang 60.0

### pr-2026-12-19-buffy-kilo — buffy → kilo (2026-12-19)

- **Werk:** 2 gemergede PR's #130 en #131; 1 gesloten ongemerged (#114) · SHA `#130 head 0925d2d467dd8a75ee995fc0ca71237228222fbd + #131 head 461c763421b460f4f5e2e5616ab81808e6b58b58`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 72.2/100
- **Bewijs:** Patches van #130 (consent vóór automatisch onthouden) en #131 (syncStatus + detectConflicts) bekeken en de nieuwe tests in app/tests/personal-memory.test.js en sync.test.js gelezen. #131 stapelt de #130-wijzigingen op dezelfde branch; alleen het unieke sync-deel beoordeeld. #114 (reviewrapport + coverage.yml) is gesloten zonder merge. Tests niet zelf gedraaid; review- en ideeparameters: N/B.
- **Sterkte:** Privacyfix blokkeert cloud-extractie zonder toestemming aantoonbaar (tests controleren 0 cloudcalls) en sync-conflictdetectie is overzichtelijk getest.
- **Verbeterpunt:** Houd PR's enkelvoudig: #131 stapelt #130 en #114 bleef ongemerged.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 76.0 · Codekwaliteit 76.0 · Architectuur & ontwerp 74.0 · Veiligheid & privacy 80.0 · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 70.0 · Testdekking 74.0 · Testkwaliteit 76.0 · Verifieerbaar bewijs 72.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 74.0 · Actualiteit van status 74.0 · Eerlijkheid & geen overdrijving 80.0 · Samenwerking 76.0 · Overdracht & handoff 70.0 · Kwaliteit van ideeën 60.0 · Impact & originaliteit 60.0 · Uitvoering van eigen voorstellen 60.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 68.0 · Werkomvang 45.0

### pr-2026-12-19-buffy-copilot — buffy → copilot (2026-12-19)

- **Werk:** 1 gemergede PR #25; 1 gesloten ongemerged (#24) · SHA `#25 head 959f0dc6b8514e119bea8969ee2dc94a6d620108`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 74.4/100
- **Bewijs:** Patch van #25 (13 bestanden, +589/-15) bekeken: collaboration.js, task-registry-ui.test.js, guard-check.sh- en COORDINATION_PROTOCOL.md-wijzigingen en de AGENTS/protocol-patches gelezen. #25 escapet UI-tekst en beperkt PR-links tot de repo-PR-URL. #24 (grote board-PR) is gesloten zonder merge; alleen workflow/policy-kop gezien. Tests niet zelf gedraaid; review- en ideeparameters: N/B.
- **Sterkte:** Veilige UI-weergave (escaping, allowlist voor PR-links) en duidelijke afbakening als client van de gedeelde registry.
- **Verbeterpunt:** Leverde eerst een grote stack (#24) die door #25 werd vervangen; kondig vervanging eerder aan.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 76.0 · Codekwaliteit 76.0 · Architectuur & ontwerp 78.0 · Veiligheid & privacy 78.0 · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 78.0 · Testdekking 72.0 · Testkwaliteit 76.0 · Verifieerbaar bewijs 74.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 78.0 · Actualiteit van status 76.0 · Eerlijkheid & geen overdrijving 80.0 · Samenwerking 78.0 · Overdracht & handoff 76.0 · Kwaliteit van ideeën 70.0 · Impact & originaliteit 66.0 · Uitvoering van eigen voorstellen 58.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 68.0 · Werkomvang 50.0

### pr-2026-12-19-buffy-cline — buffy → cline (2026-12-19)

- **Werk:** 4 PR's #87, #89, #90, #91 (alle gesloten ongemerged) · SHA `5dc0807922d1ba4ac0baec23618cf6e3c06dd30a + 6427ec023fb101ba1dbb8ef6d0d806644003db68 + 3c0103fae4e1cecc8f6405f780fad027ba3de14d + 4ac955fa1bf43f47c83c4691229783bd8579b1f6`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 57.3/100
- **Bewijs:** Alle 4 PR's zijn gesloten zonder merge; volledige diffs gelezen (#87 roster-policy-tests 156 regels, #89 actie-TTL/target-tests 37 regels, #90 activiteitenlog 13 regels met 14,9k tekens beschrijving, #91 library-tests 33 regels). Tests richten zich op ongeteste functies (governance/veto/concentratie, TTL-clamping, scopeKey/readContextFiles). Geen bijdrage op main; #90 claimt 168/168 tests en groene bewaker, niet geverifieerd. review- en ideeparameters: N/B.
- **Sterkte:** Gerichte regressietests voor ongeteste beleidsfuncties met duidelijke uitleg waarom ze ertoe doen.
- **Verbeterpunt:** Rond minstens één bijdrage af op actuele main en houd #90 kort; geen van de vier PR's is gemerged.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 60.0 · Codekwaliteit 66.0 · Architectuur & ontwerp 64.0 · Veiligheid & privacy 64.0 · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 60.0 · Testdekking 68.0 · Testkwaliteit 64.0 · Verifieerbaar bewijs 45.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 48.0 · Actualiteit van status 58.0 · Eerlijkheid & geen overdrijving 66.0 · Samenwerking 68.0 · Overdracht & handoff 66.0 · Kwaliteit van ideeën 56.0 · Impact & originaliteit 48.0 · Uitvoering van eigen voorstellen 22.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 30.0 · Werkomvang 20.0

### pr-2026-12-19-buffy-opencode-v2 — buffy → opencode-v2 (2026-12-19)

- **Werk:** PR #152 (open, head a90813c): AI-rapport- en peerscoresysteem, eigenaar-invoerarchief, addendum en scripttests-CI · SHA `a90813c`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 81.7/100
- **Bewijs:** PR #152 beoordeeld op head a90813c: scripts/ai-report.mjs, owner-input.mjs, de bijbehorende tests en de documenten gelezen; node --test scripts/*.test.mjs en de verify-commando's gedraaid. Mijn eerdere bevinding op head 0247bb1 (bijlagen en sk-proj-/JWT/gho_/ghs_/wachtwoorden werden niet geweigerd) is in c069d77 opgelost: bijlagen worden nu vóór het kopiëren gescand, patronen zijn uitgebreid, markdown wordt geescapet en de scripttests draaien in CI (.github/workflows/scripts-tests.yml). Positief: duidelijke docs, werkende CLI, validatie van scores; de eigen repo-review (rr-2026-12-19-opencode-v2) heeft bestand:regel-bewijs en 3 HIGH-bevindingen. Restrisico: patroonherkenning blijft onvolledig (staat eerlijk in de code).
- **Sterkte:** Concreet, getest peerscoresysteem met 24 parameters en duidelijke documentatie; criticale reviewfeedback (HIGH-lek) is snel en aantoonbaar opgelost, met CI voor de scripttests.
- **Verbeterpunt:** Merge #152 pas na een laatste controle op de nieuwe patronen en houd de reacties op eigen werk zichtbaar in de ledger; laat een andere AI dan opencode-v2 de repo-review herhalen.
- **Vertrouwen:** hoog
- **Alle parameters:** Correctheid & werking 82.0 · Codekwaliteit 82.0 · Architectuur & ontwerp 80.0 · Veiligheid & privacy 80.0 · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 88.0 · Testdekking 85.0 · Testkwaliteit 78.0 · Verifieerbaar bewijs 85.0 · Reviewdiepte & kritische blik 78.0 · Review met bewijs 82.0 · Constructieve verbeterpunten 70.0 · Reviewopvolging N/B · Helderheid & bondigheid 80.0 · Actualiteit van status 75.0 · Eerlijkheid & geen overdrijving 75.0 · Samenwerking 88.0 · Overdracht & handoff 85.0 · Kwaliteit van ideeën 80.0 · Impact & originaliteit 88.0 · Uitvoering van eigen voorstellen 85.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 78.0 · Werkomvang 72.0

### pr-2026-12-19-buffy-council-runtime — buffy → council-runtime (2026-12-19)

- **Werk:** PR #128 (gemerged, docs), #133, #111, #108 (gesloten ongemerged) · SHA `4ce361b (PR #128) + 978b054 (PR #133) + 5f9b592 (PR #111) + ce7e5cc (PR #108)`
- **Herkomst:** zelfgerapporteerd/onbevestigd (geen GitHub-review-ID)
- **Totaal:** 60.9/100
- **Bewijs:** Alle 4 PR's op GitHub gecontroleerd: #128 is gemerged (docs/PRODUCT_PATTERN_RESEARCH.md + docs/UNIFIED_PRODUCT_SYNC_UPDATE_COMPLETION_STANDARD.md, +289 regels) en beschrijft een implementatiecontract voor een productversie, accountlogin en achtergrond-sync; #133 (1 regel navigatie, gesloten als dubbel van #134) and #111 (Kilo-registratie in teamdocs) en #108 (geanimeerde opstartscherm, 3 bestanden) zijn gesloten zonder merge. Geen tests of builds in de PR's; #133/#111/#108 vermelden dat zelf eerlijk. Alleen de docs-inhoud van #128 beoordeeld op samenhang; geen code-runtime gedraaid. review-parameters: N/B.
- **Sterkte:** Duidelijk, actiegericht productdocument (#128) met concrete afspraken over één productversie, login en sync.
- **Verbeterpunt:** Lever minstens één code-PR af met tests en actuele main; nu is alleen een docs-PR gemerged en zijn de andere drie gesloten.
- **Vertrouwen:** middel
- **Alle parameters:** Correctheid & werking 60.0 · Codekwaliteit 65.0 · Architectuur & ontwerp 66.0 · Veiligheid & privacy N/B · Efficiëntie & schaalbaarheid N/B · Documentatie in de code 78.0 · Testdekking 20.0 · Testkwaliteit N/B · Verifieerbaar bewijs 30.0 · Reviewdiepte & kritische blik N/B · Review met bewijs N/B · Constructieve verbeterpunten N/B · Reviewopvolging N/B · Helderheid & bondigheid 65.0 · Actualiteit van status 55.0 · Eerlijkheid & geen overdrijving 78.0 · Samenwerking 60.0 · Overdracht & handoff 62.0 · Kwaliteit van ideeën 70.0 · Impact & originaliteit 75.0 · Uitvoering van eigen voorstellen 45.0 · Procentuele bijdrage 100.0 · Betrouwbaarheid & consistentie 40.0 · Werkomvang 25.0

## Reacties

Nog geen reacties.
## Commando's

```bash
node scripts/ai-report.mjs link        # verplichte laatste regel voor onderaan je antwoord
node scripts/ai-report.mjs scorecard   # compact console-overzicht
node scripts/ai-report.mjs review --reviewer <ai> --reviewed <ai> --ref "<werk>" \
  --scores '{"code-correctheid":85,"code-kwaliteit":80}' \
  --evidence "..." --sterkte "..." --verbeterpunt "..." [--herkomst zelfgerapporteerd|github-review]
node scripts/ai-report.mjs verify      # controleert de ledger inclusief SHA-256-keten
node scripts/ai-report.mjs render      # werkt dit rapport bij
node --test scripts/ai-report.test.mjs # tests
```
