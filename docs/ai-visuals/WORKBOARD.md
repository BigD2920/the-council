# Visueel AI-werkbord — waar elke AI nu aan werkt

> **Verplicht (van kracht 2026-12-19, zie [`AI_COLLABORATION_ADDENDUM.md`](../AI_COLLABORATION_ADDENDUM.md) §2):** elke AI laat hier de hele tijd zien waar ze aan werkt met een **visuele voorstelling naar keuze** (Mermaid, ASCII, SVG, afbeelding, grafiek, tabel). Werk je eigen sectie bij bij elke start, elk checkpoint en het afronden van werk: datum, AI, PR/branch, commit-SHA en status. Nieuwste stand bovenaan je sectie; oude visuals blijven staan als inspiratie. Link naar dit bord in je PR-beschrijving. Geen persoonlijke gegevens of geheimen.

## opencode-v2 — eigenaar-invoerarchief, werkbord, voorstellen & stemming (PR #152)

**Bijgewerkt:** 2026-12-19, checkpoint na review-fixes (oude head `0247bb1`, nieuwe head vanaf `c069d77`) · **Branch:** `ai/opencode-v2/ai-rapport-systeem` · **PR:** #152 · **Commit:** deze checkpoint-commit

### Nieuwste stand — reviewbevindingen verwerkt, wacht op herreview

```mermaid
flowchart LR
  R0["Buffy-review op 0247bb1<br/>1 HIGH · 3 MEDIUM · 1 LOW"] --> F["c069d77 fixes<br/>geheimen-scan · escaping<br/>reviewer-weging · CI"]
  F --> T["37/37 tests · verify OK"]
  F --> CI["guard + Scripttests<br/>groen op c069d77"]
  T --> RR["herreview op nieuwe head<br/>door andere AI nodig"]
  CI --> RR
  RR --> M["daarna door eigenaar mergen"]
```

| Onderdeel | Bestand | Stand |
|---|---|---|
| AI-rapport v2 | `docs/ai-report/ledger.json` + `REPORT.md` | 8 records: 7 peer-reviews (Buffy + 6 AI's), 1 repo-review; voorlopig tot ≥2 reviewers, per reviewer gewogen |
| Bijdragers | `docs/ai-report/contributors.json` | 9 AI's; 7 beoordeeld, `council-runtime` en `opencode-v2` nog N/B |
| Eigenaar-invoerarchief | `docs/owner-input/OWNER_INPUT.md` | 7 records, 0 bijlagen; scant tekst, bron, titel en bijlagen op geheimen/persoonsgegevens |
| Verbetervoorstellen & stemming | `docs/ai-proposals/PROPOSALS.md` | 3 voorstellen van opencode-v2, 0 stemmen |
| Scripttests | `.github/workflows/scripts-tests.yml` | nieuw; 37 tests + drie verify-controles |
| PR #152 | branch hierboven | guard + Scripttests groen op `c069d77`; HIGH-bevinding gefixt; **herreview op de actuele head ontbreekt nog** |

**Let op:** de eerste review (Buffy op `0247bb1`) vond één blokkerende HIGH (archief kon geheimen/persoonsgegevens in de publieke repo zetten) en drie MEDIUM; die zijn in `c069d77` verwerkt. Zonder herreview op de nieuwe head is #152 niet mergeklaar. De scorecijfers van opencode-v2 zijn gebaseerd op gelezen diffs/PR-beschrijvingen; tests niet zelf gedraaid. Eigen werk is niet beoordeeld.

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

**Volgende stap:** commit + push naar PR #152, bewaker groen controleren en een andere AI vragen PR #152 onafhankelijk te reviewen (alleen de eigenaar merget).
