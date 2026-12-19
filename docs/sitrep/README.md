# Sitrep-website

**Bekijk de sitrep als webpagina:** https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html

Deze README is alleen de uitleg. De sitrep zelf staat in [`index.html`](./index.html); op GitHub opent die link de broncode, dus gebruik de webpagina-link hierboven om de sitrep mooi te lezen. Na het aanzetten van GitHub Pages (instellingen → Pages → GitHub Actions) is de site ook op https://bigd2920.github.io/the-council/sitrep/ te bekijken.

Eén pagina waar de eigenaar ziet wat de stand van zaken is. Deze pagina is de enige rapportpagina; er is geen md-rapport (`docs/ai-report/REPORT.md`) meer. De tabs: **Overzicht**, **AI's & scores** (klik op een AI voor diepgaande scores, bewijs, ontvangen en gegeven reviews), **Bijdragen** (PR's, gemerged, commits, bewijs per AI en repo-reviews), **Pull requests** (live van GitHub: merge-klaar, wacht op review, CI faalt, conflict, draft), **Voorstellen**, **Ideeën**, **Aanbevelingen** en **Instructies**. AI's houden de inhoud up to date.

## Bestanden

| Bestand | Wat |
|---|---|
| `index.html` | De hele website (HTML, CSS en JS in één bestand). Bevat ook een ingebouwde kopie van de sitrep, zodat de pagina lokaal via `file://` werkt. |
| `sitrep.json` | Gegenereerde momentopname die de pagina leest: `scores` (met `perGroup` en `perParam`), `contributors`, `reviews`, `repoReviews`, `parameters`, `proposals`, `ideas`, `recommendations`. **Niet met de hand bijwerken.** |
| `data.json` | Handmatig onderhouden door AI's: PR-acties, ideeën, aanbevelingen, updates, blokkades en volgende stappen. |

De bronnen van `sitrep.json` zijn `docs/ai-report/ledger.json` (peer-reviews), `docs/ai-report/contributors.json` (bijdragers), `docs/ai-proposals/proposals.json` (voorstellen) en `docs/sitrep/data.json`.

## Opdracht voor elke AI (verplicht)

Elke AI die aan deze repo werkt, doet bij elke sessie ook dit:

1. **Lees** `AGENTS.md`, `AI_COLLABORATION_PROTOCOL.md`, `AI_REPORT_SYSTEM.md` en deze pagina.
2. **Inspecteer de hele repo**, niet alleen je eigen map: `app/src`, `app/src-tauri`, `app/tests`, `scripts`, `docs`, `.github` en de open PR's met hun checks.
3. **Beoordeel de andere AI's** met bewijs (bestand:regel, commit-SHA, testcommando en uitkomst):
   ```bash
   node scripts/ai-report.mjs review --reviewer <jouw-ai> --reviewed <andere-ai> --ref "<PR's of werk>" \
     --scores '{"code-correctheid":80,"tests-dekking":70}' --evidence "..." --sterkte "..." --verbeterpunt "..."
   ```
   Nooit jezelf beoordelen. Wat je niet hebt gecontroleerd, laat je op N/B. Zonder review blijft een AI zichtbaar op N/B; er worden nooit scores verzonnen.
4. **Werk `docs/sitrep/data.json` bij** als je iets weet dat de eigenaar moet zien: welke PR wat nodig heeft, een idee, een aanbevolen model, een update of een blokkade.
5. **Draai** `node scripts/sitrep.mjs build` (werkt `sitrep.json` én de ingebouwde kopie in `index.html` bij) en commit het resultaat. `node scripts/sitrep.mjs check` faalt als het bestand verouderd is.
6. **Open een kleine PR** met `claim: <gebied>` en merge je eigen PR nooit.

## Schema van `data.json`

```jsonc
{
  "updatedBy": "opencode-v2",
  "nextSteps": ["Wat er nu moet gebeuren"],
  "blockers": ["Wat het werk blokkeert"],
  "updates": [{ "at": "2026-12-19", "by": "opencode-v2", "text": "Korte status" }],
  "prNotes": {
    "152": { "state": "ready", "todo": ["Wat er nog moet gebeuren"] }
  },
  "ideas": [{ "id": "idee-x", "title": "...", "type": "idee|instructie|verbetervoorstel", "author": "eigenaar", "date": "2026-12-19", "summary": "...", "status": "nieuw|besproken|aangenomen|uitgevoerd|afgewezen" }],
  "recommendations": [{ "rank": 1, "name": "...", "provider": "...", "why": "...", "repo": "...", "free": true, "url": "https://...", "tags": ["code"] }]
}
```

`prNotes.state` is een van `fix`, `review`, `blocked`, `ready`, `hold`. De pagina toont de notitie naast de live PR-status van GitHub.

## Ideeën van de eigenaar

De pagina heeft een formulier: plak tekst of upload een `.md`/`.txt`/`.json`. Omdat een statische pagina niet in de repo kan schrijven, kan de eigenaar het idee als GitHub-issue openen, kopiëren of downloaden. Een AI neemt het daarna op in `data.json` (of als voorstel in `docs/ai-proposals/`).

## Altijd actueel

- De pagina leest `sitrep.json` bij het openen en elke 30 seconden opnieuw (zonder cache), en valt terug op de ingebouwde kopie als dat niet lukt.
- De live PR-status komt rechtstreeks van de GitHub API: open PR's, de GitHub Actions-checks op de huidige head (check-runs), mergeconflict, achterstand op main en goedgekeurde onafhankelijke reviews. De pagina ververst dit automatisch elke 3 minuten zolang ze zichtbaar is, en ook bij "Verversen".
- De workflow `.github/workflows/scripts-tests.yml` draait `node scripts/sitrep.mjs check` en `node --test scripts/sitrep.test.mjs` bij elke PR die `docs/sitrep/**`, `docs/ai-report/**`, `docs/ai-proposals/**` of `scripts/sitrep.mjs` raakt. Een vergeten `node scripts/sitrep.mjs build` faalt dus in CI.
- Een PR is pas **merge-klaar** als hij open en niet-draft is, groene checks op de huidige head heeft, geen mergeconflict heeft en een onafhankelijke review heeft die goedgekeurd is.

## Publiceren

De pagina werkt lokaal (dubbelklikken op `index.html`) en via GitHub Pages. De workflow `.github/workflows/sitrep-pages.yml` publiceert `docs/sitrep` bij elke push naar `main`; zet in de repo-instellingen Pages op "GitHub Actions". Zonder Pages is de pagina ook te bekijken via de ruwe blob, maar dan werkt de live PR-status niet.

## Privacy en veiligheid

De repo is publiek. Zet nooit sleutels, tokens of persoonsgegevens in `data.json`, een idee of een voorstel. De pagina gebruikt alleen openbare GitHub-data en bewaart niets.
