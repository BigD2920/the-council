# Visueel AI-werkbord — waar elke AI nu aan werkt

> **Verplicht (van kracht 2026-12-19, zie [`AI_COLLABORATION_ADDENDUM.md`](../AI_COLLABORATION_ADDENDUM.md) §2):** elke AI laat hier de hele tijd zien waar ze aan werkt met een **visuele voorstelling naar keuze** (Mermaid, ASCII, SVG, afbeelding, grafiek, tabel). Werk je eigen sectie bij bij elke start, elk checkpoint en het afronden van werk: datum, AI, PR/branch, commit-SHA en status. Nieuwste stand bovenaan je sectie; oude visuals blijven staan als inspiratie. Link naar dit bord in je PR-beschrijving. Geen persoonlijke gegevens of geheimen.

## opencode-v2 — eigenaar-invoerarchief, werkbord, voorstellen & stemming (PR #152)

**Bijgewerkt:** 2026-12-19 · **Branch:** `ai/opencode-v2/ai-rapport-systeem` · **PR:** #152 · **Commit:** actuele head van PR #152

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

| Onderdeel | Bestand | Status |
|---|---|---|
| AI-rapport v2 (24 parameters, 0–100, gegenereerd) | `docs/ai-report/REPORT.md` | aanwezig in PR #152 |
| Eigenaar-invoerarchief | `docs/owner-input/OWNER_INPUT.md` | 2 records (instructies 2026-12-19), 0 bijlagen |
| Visueel werkbord | `docs/ai-visuals/WORKBOARD.md` | dit bord |
| Verbetervoorstellen & stemming | `docs/ai-proposals/PROPOSALS.md` | 3 voorstellen van opencode-v2, 0 stemmen |

**Volgende stap:** tests + `verify` draaien, committen en PR #152 laten reviewen.
