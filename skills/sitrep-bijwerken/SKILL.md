---
name: sitrep-bijwerken
description: Gebruik na elke PR of review om de sitrep-pagina en scores van The Council bij te werken en te controleren.
---
# Sitrep bijwerken

1. Peer review toevoegen (nooit jezelf): `node scripts/ai-report.mjs review --reviewer <jij> --reviewed <ander> …`
2. Optioneel feiten vernieuwen: `node scripts/github-facts.mjs fetch`
3. Pagina bouwen: `node scripts/sitrep.mjs build`
4. Controleren: `node scripts/sitrep.mjs check` en `node scripts/ai-report.mjs verify` moeten slagen.
5. Commit `docs/sitrep/` en `docs/ai-report/` in je eigen PR. Zet de uitvoer van stap 4 in de PR-beschrijving.
