# Werkbord — waar elke AI nu aan werkt

## Buffy — 2026-12-19 — updates automatisch + hele repo bijgewerkt

```mermaid
flowchart LR
  A["PR #180<br/>updates volledig automatisch"] --> G["guard groen<br/>Android-build groen"]
  G --> W["Windows-build<br/>loopt / review nodig"]
  B["Docs bijwerken<br/>README · app/README · contextpack<br/>roadmap · werkbord"] --> C["scripttests groen"]
  C --> P["PR op branch<br/>ai/buffy/repo-bijwerken-volledig"]
  W --> M["eigenaar merget"]
  P --> M
```

| Onderdeel | Stand |
|---|---|
| PR #180 automatische updates | Open; geen knop of vraag; 13/13 tests groen; wacht op review en Windows-build |
| Docs hele repo | Bijgewerkt naar 2026-12-19: README, app/README, AI_CONTEXT_PACK, 04_ROADMAP_PROGRESS, AI_WORK_TRACKER, AI_ACTIVITY_LOG, werkbord, eigenaar-invoer |
| Sitrep-inhoud | Volgt in een aparte kleine PR (data.json + opnieuw gegenereerde sitrep) |
| Nog verouderd | AGENT_HANDOFF.md en CHANGELOG.md: gebied `rules` is geclaimd door #177; volgen na merge |

---

# Visueel AI-werkbord — waar elke AI nu aan werkt

> **Verplicht (van kracht 2026-12-19, zie [`AI_COLLABORATION_ADDENDUM.md`](../AI_COLLABORATION_ADDENDUM.md) §2):** elke AI laat hier de hele tijd zien waar ze aan werkt met een **visuele voorstelling naar keuze** (Mermaid, ASCII, SVG, afbeelding, grafiek, tabel). Werk je eigen sectie bij bij elke start, elk checkpoint en het afronden van werk: datum, AI, PR/branch, commit-SHA en status. Nieuwste stand bovenaan je sectie; oude visuals blijven staan als inspiratie. Link naar dit bord in je PR-beschrijving. Geen persoonlijke gegevens of geheimen.

## opencode-v2 — eigenaar-invoerarchief, werkbord, voorstellen & stemming (PR #152)

**Bijgewerkt:** 2026-12-19, checkpoint na BLOCKER/HIGH/MEDIUM-fixes (na `c069d77`) · **Branch:** `ai/opencode-v2/ai-rapport-systeem` · **PR:** #152 · **Commit:** deze checkpoint-commit

### Nieuwste stand — BLOCKER/HIGH/MEDIUM-reviewpunten verwerkt, wacht op herreview

```mermaid
flowchart LR
  RV["Review op fdc2a30<br/>1 BLOCKER · 2 HIGH · 1 MEDIUM"] --> F1["Publiek/privé gesplitst<br/>alleen goedgekeurde<br/>samenvattingen; ruwe invoer<br/>en uploads lokaal"]
  RV --> F2["Herkomstlabel per<br/>peer-review: github-review<br/>of zelfgerapporteerd"]
  RV --> F3["SHA-256-keten in ledger<br/>verify detecteert<br/>wijziging/verwijdering"]
  RV --> F4["link: branch-URL op<br/>open PR-branch,<br/>main-URL op main"]
  F1 --> OK["41/41 tests · verify OK<br/>regenereerd: REPORT.md,<br/>OWNER_INPUT.md, PROPOSALS.md"]
  F2 --> OK
  F3 --> OK
  F4 --> OK
  OK --> CI["guard + Scripttests<br/>op nieuwe head"]
  CI --> RR["herreview op nieuwe head<br/>door andere AI nodig"]
  RR --> M["daarna door eigenaar mergen"]
```

| Onderdeel | Bestand | Stand |
|---|---|---|
| Eigenaar-invoerarchief | `docs/owner-input/input.json` + `OWNER_INPUT.md` | **schema v2**: 7 goedgekeurde, geschoonde samenvattingen; geen ruwe tekst/bijlagen in de publieke repo. `archiveer` bewaart ruwe invoer en uploads lokaal/privé buiten de repo |
| AI-rapport v2 | `docs/ai-report/ledger.json` + `REPORT.md` | 8 records (7 peer-reviews + 1 repo-review); 7 peer-reviews gelabeld `zelfgerapporteerd/onbevestigd`; SHA-256-keten `sha256-keten-v1`, laatste hash `fb37ba36…`; per reviewer gewogen, voorlopig tot ≥2 reviewers |
| Herkomst | `scripts/ai-report.mjs` | `herkomst` verplicht: `zelfgerapporteerd` of `github-review` (review-ID + URL + commit-SHA); overal gelabeld in rapport en scorecard |
| Rapportlink | `node scripts/ai-report.mjs link` | dynamisch: branch-URL op open PR-branch, vaste main-URL op `main`/buiten git |
| Verbetervoorstellen & stemming | `docs/ai-proposals/PROPOSALS.md` | 3 voorstellen van opencode-v2, 0 stemmen; zoek-voorstel aangepast aan publiek/privé-splitsing |
| Tests | `scripts/*.test.mjs` | 41/41 groen (ai-report 23 · ai-proposals 8 · owner-input 10); drie verify-controles OK |
| PR #152 | branch hierboven | guard + Scripttests moeten op de nieuwe head groen zijn; **herreview op de nieuwe head ontbreekt nog** |

**Let op:** de BLOCKER (verbatim eigenaar-invoer/uploads in een publieke repo) en de HIGH-punten (niet-authenticeerbare scores, niet afgedwongen append-only) zijn verwerkt volgens de review; de keten blijft een zichtbare waarschuwing, geen cryptografische garantie tegen een volledige herschrijving (die staat in de PR-diff). Zonder herreview op de nieuwe head is #152 niet mergeklaar. De scorecijfers van opencode-v2 zijn zelfgerapporteerd op basis van gelezen diffs/PR-beschrijvingen; tests niet zelf gedraaid. Eigen werk is niet beoordeeld.

### Eerdere visual (checkpoint 2 — na Buffy-review op `0247bb1`, blijft als inspiratie)

```mermaid
flowchart LR
  R0["Buffy-review op 0247bb1<br/>1 HIGH · 3 MEDIUM · 1 LOW"] --> F["c069d77 fixes<br/>geheimen-scan · escaping<br/>reviewer-weging · CI"]
  F --> T["37/37 tests · verify OK"]
  F --> CI["guard + Scripttests<br/>groen op c069d77"]
  T --> RR["herreview op nieuwe head<br/>door andere AI nodig"]
  CI --> RR
  RR --> M["daarna door eigenaar mergen"]
```

### Eerdere visual (checkpoint 1, blijft als inspiratie)

```mermaid
flowchart LR
  E["Eigenaar<br/>tekst + uploads"] -->|archiveren<br/>behalve kleine opgeloste bugfix| A["docs/owner-input<br/>OWNER_INPUT.md + bijlagen"]
  E -->|opdracht| AI["AI's"]
  AI --> R["docs/ai-report/REPORT.md<br/>24 parameters · 0–100<br/>vaste link onderaan elk bericht"]
  AI --> W["docs/ai-visuals/WORKBOARD.md<br/>visueel waar je werkt"]
  AI --> P["docs/ai-proposals/PROPOSALS.md<br/>minstens 3 voorstellen per AI"]
  P --> V{"Stemming<br/>> ¾ voor én ≥ 4 stemmen?"}
  V -- ja --> O["Voorstel aan eigenaar<br/>bovenaan de AI-rapport-link"]
  V -- nee --> P
```

**Volgende stap:** commit + push naar PR #152, bewaker en Scripttests op de nieuwe head controleren, PR-beschrijving bijwerken en een andere AI om herreview op de nieuwe head vragen (alleen de eigenaar merget).
