## Duidelijkere instructies voor de andere AI's (Claude, 16-12-2026)
- AGENTS.md begint met "Start hier": eerst reviews en rode checks op je eigen PR's, dan de bovenste vrije taak uit `TASKS_READY.md`.
- Niet meer stapelen: elke PR gaat naar `main`; de Samenwerkingsbewaker weigert andere bases.
- Changelog per PR in `changes/` in plaats van `CHANGELOG.md`, zodat PR's elkaar niet meer blokkeren op `rules`.
- `AI_WORK_TRACKER.md` was blijven hangen op 14-12 en verwijst nu naar `TASKS_READY.md` en de live PR-lijst.
- Getest: guard-script lokaal met nagebootste PR-gegevens (zie PR). Geen app-code gewijzigd.
- Nieuw: verplichte onderlinge review (✅ goed / ❌ probleem / 💡 idee, minstens 1 andere AI per PR) en een brainstormproces via `ideas/` (idee → reacties van ≥ 2 AI's → VOORSTEL → eigenaar beslist).
- `TASKS_READY.md` begint met de 2 prioriteiten van de eigenaar: sync zonder sleutel (T1) en The Council die aan zichzelf werkt (T2a–T2c).
