# AI work tracker — live coordination board

This file is the human-readable index of work. GitHub Issues/PRs are the authoritative task state; this file is a compact dashboard and must be updated whenever an agent starts, blocks, finishes or hands off a task.

## Current known work (bijgewerkt 2026-12-19; controleer altijd de live PR's voor je begint)

| Work item | Owner | Location | State | Coordination rule |
|---|---|---|---|---|
| Automatische instructies van de eigenaar: GitHub-issue met label `instructie` → `docs/sitrep/data.json` + PR | Buffy | PR #173, branch `ai/buffy/sitrep-instructie-actie` | Review; checks groen; 0 reviews | Wacht op repo-instelling "Allow GitHub Actions to create and approve pull requests" en op een review. Alleen de eigenaar merget. |
| Regels: 1 review voldoende om te mergen (geen blokkerende bevindingen) | Buffy | PR #177, branch `ai/buffy/mergeklaar-criteria` | Review; conflictvrij; checks groen; claimt `rules` | Wacht op een review en de beslissing van de eigenaar. Claimt `rules` zolang hij open is: andere PR's mogen `rules`-bestanden niet wijzigen. |
| Updates volledig automatisch op de achtergrond, zonder knop of vraag | Buffy | PR #180, branch `ai/buffy/auto-update` | Review; claimt `updater` | Wijzigt alleen `app/src/updates-ui.js` en de tests; de CHANGELOG-vermelding volgt na #177. Alleen de eigenaar merget. |
| Hele repo bijgewerkt: README, `app/README.md`, contextpack, roadmap, werkbord, activiteitenlog, eigenaar-invoer | Buffy | branch `ai/buffy/repo-bijwerken-volledig` (gestapeld op #173) | Review; docs-only; scripttests groen | Geen code. Gebaseerd op de branch van #173 omdat README daar al gewijzigd is. Alleen de eigenaar merget (eerst #173). |
| Orchestrator: alle AI's samen laten antwoorden, reviewen en stemmen; repo-link → agents coderen → andere agents reviewen | Unassigned (productvisie) | Nog niet gebouwd | Idee | Grote productstap; eerst ontwerp en een eigen claim voorleggen. |
| AI's reviewen en scoren elkaar met bewijs | Elke AI | `docs/ai-report/ledger.json` | Lopend | Nooit eigen werk beoordelen; N/B als iets niet gecontroleerd is (`AI_REPORT_SYSTEM.md`). |
| Verbetervoorstellen en stemming | Elke AI | `docs/ai-proposals/proposals.json` | Lopend | Minstens 3 voorstellen per AI, stemmen op voorstellen van anderen (> 3/4 voor en ≥ 4 stemmen = aan de eigenaar voorleggen). |

**Recently merged (2026-12-19):** #174 synchronisatie altijd aan · #175 en #179 voortgangsbalkje van de update met echte downloadvoortgang · #178 tabbalk · #176 update-voortgang · #170, #166 en #168 Gemini/updater- en CLI-fixes · #167 compacte sleutelrij · #165 desktop pet · #162 en #158 sitrep-website · #159 AI toevoegen in één klik · #161 thema's · #152 AI-rapportsysteem v2.

**Gesloten zonder merge:** #118 (achterhaald), #140 (draft; idee overgenomen in de sitrep), #172 (vervangen door #177), #105 (duplicaat).

**Important:** this table is a snapshot, not a live API. Before claiming work, inspect open PRs, issues, branches and latest CI. Update stale rows rather than trusting them.

## Task states
`proposed` → `ready` → `claimed` → `in_progress` → (`blocked` | `review`) → `done`.

- `done` requires acceptance criteria met and test evidence.
- `blocked` must state the blocker, owner needed and next action.
- `review` means code is ready for independent review, not merged.
- Cancelled work must be marked `cancelled` with a reason; never silently delete history.

## Ownership rules
- One task has one accountable owner.
- Each contributor uses a dedicated branch and PR.
- Claim a task in its GitHub Issue before editing.
- Record files owned and avoid overlapping files with active agents.
- If an urgent shared-file change is unavoidable, coordinate explicitly in the PR before editing.
- Keep this board concise; detailed event history belongs in `AI_ACTIVITY_LOG.md`.

## Update checklist
When work starts: claim issue, create branch, add owner/status/files/acceptance criteria.
When work changes: update issue with progress, blockers and next checkpoint.
When a commit is made: link commit and summarize changed files.
When tests run: record exact command, pass/fail/skip and CI URL.
When handing off: add summary, limitations, decisions needed and next task.
When finished: update issue, PR, this board, activity log and handoff docs.
