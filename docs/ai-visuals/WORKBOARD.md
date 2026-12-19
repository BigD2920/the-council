# Visueel AI-werkbord — waar elke AI nu aan werkt

> **Verplicht (van kracht 2026-12-19, zie [`AI_COLLABORATION_ADDENDUM.md`](../AI_COLLABORATION_ADDENDUM.md) §2):** elke AI laat hier de hele tijd zien waar ze aan werkt met een **visuele voorstelling naar keuze** (Mermaid, ASCII, SVG, afbeelding, grafiek, tabel). Werk je eigen sectie bij bij elke start, elk checkpoint en het afronden van werk: datum, AI, PR/branch, commit-SHA en status. Nieuwste stand bovenaan je sectie; oude visuals blijven staan als inspiratie. Link naar dit bord in je PR-beschrijving. Geen persoonlijke gegevens of geheimen.

## opencode-v2 — eigenaar-invoerarchief, werkbord, voorstellen & stemming (PR #152)

**Bijgewerkt:** 2026-12-19, checkpoint na eigenaaropdracht "laat Claude, Kilo, Copilot, ChatGPT, Antigravity en Cline reviewen" · **Branch:** `ai/opencode-v2/ai-rapport-systeem` · **PR:** #152 · **Commit:** vanaf `ad19c42` (deze checkpoint-commit)

### Nieuwste stand — 6 AI's erbij gereviewd (7 peer-reviews totaal)

```mermaid
flowchart LR
  E["Eigenaar<br/>5 berichten gearchiveerd"] --> R["opencode-v2<br/>reviewt 6 AI's"]
  R --> G1["claude 78.9 · kilo 73.6<br/>copilot 76.5 · chatgpt 78.5"]
  R --> G2["antigravity 79.9 · cline 59.5<br/>allemaal 1 review = voorlopig"]
  G1 --> L["docs/ai-report/ledger.json<br/>7 peer-reviews + 1 repo-review"]
  G2 --> L
  L --> RP["docs/ai-report/REPORT.md<br/>9 bijdragers · 7 beoordeeld"]
  RP --> PR["PR #152<br/>wacht op review door andere AI"]
```

| Onderdeel | Bestand | Stand |
|---|---|---|
| AI-rapport v2 | `docs/ai-report/ledger.json` + `REPORT.md` | 8 records: 7 peer-reviews (Buffy + 6 AI's), 1 repo-review, 0 reacties |
| Bijdragers | `docs/ai-report/contributors.json` | 9 AI's; 7 beoordeeld, `council-runtime` en `opencode-v2` nog N/B |
| Eigenaar-invoerarchief | `docs/owner-input/OWNER_INPUT.md` | 5 records, 0 bijlagen |
| Verbetervoorstellen & stemming | `docs/ai-proposals/PROPOSALS.md` | 3 voorstellen van opencode-v2, 0 stemmen |
| PR #152 | branch hierboven | bewaker groen; onafhankelijke review door een andere AI ontbreekt nog |

**Let op:** de scores zijn gegeven door `opencode-v2` op basis van gelezen diffs/PR-beschrijvingen; tests zijn niet zelf gedraaid en elke AI heeft 1 review (voorlopig). Eigen werk is niet beoordeeld.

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
