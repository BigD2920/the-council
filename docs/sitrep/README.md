# Sitrep-website

**Bekijk de sitrep als webpagina:** https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html

Deze README is alleen de uitleg. De sitrep zelf staat in [`index.html`](./index.html); op GitHub opent die link de broncode, dus gebruik de webpagina-link hierboven om de sitrep mooi te lezen. Na het aanzetten van GitHub Pages (instellingen → Pages → GitHub Actions) is de site ook op https://bigd2920.github.io/the-council/sitrep/ te bekijken.

Eén pagina waar de eigenaar ziet wat de stand van zaken is. Deze pagina is de enige rapportpagina; er is geen md-rapport (`docs/ai-report/REPORT.md`) meer. De tabs: **Overzicht**, **Eerlijke score** (3 lagen: GitHub-feiten, gecorrigeerde peerreview, duim van de eigenaar), **Denktank** (dagelijks idee + kritiek, top 3 met Ja/Nee),  **AI's & scores** (klik op een AI voor diepgaande scores, bewijs, ontvangen en gegeven reviews), **Bijdragen** (PR's, gemerged, commits, bewijs per AI en repo-reviews), **Pull requests** (live van GitHub: merge-klaar, wacht op review, CI faalt, conflict, draft), **Voorstellen**, **Ideeën**, **Aanbevelingen** en **Instructies**. AI's houden de inhoud up to date.

## Bestanden

| Bestand | Wat |
|---|---|
| `index.html` | De hele website (HTML, CSS en JS in één bestand). Bevat ook een ingebouwde kopie van de sitrep, zodat de pagina lokaal via `file://` werkt. |
| `sitrep.json` | Gegenereerde momentopname die de pagina leest: `scores` (met `perGroup` en `perParam`), `contributors`, `reviews`, `repoReviews`, `parameters`, `proposals`, `ideas`, `recommendations`. **Niet met de hand bijwerken.** |
| `data.json` | Onderhouden door AI's en de workflow Sitrep-instructies: instructies, PR-acties, ideeën, aanbevelingen, updates, blokkades en volgende stappen. |

De bronnen van `sitrep.json` zijn `docs/ai-report/ledger.json` (peer-reviews), `docs/ai-report/contributors.json` (bijdragers), `docs/ai-proposals/proposals.json` (voorstellen) en `docs/sitrep/data.json`.

## Opdracht voor elke AI (verplicht)

Elke AI die de repo-link krijgt of aan deze repo werkt, doet bij elke sessie dit vaste werk:

1. **Lees** `AGENTS.md`, `AI_CONTEXT_PACK.md`, `AI_COLLABORATION_PROTOCOL.md`, `AI_REPORT_SYSTEM.md`, deze pagina en de instructies van de eigenaar (`docs/sitrep/data.json` → `instructions`, of de tab **Instructies** op de sitrep).
2. **Inspecteer de hele repo**, niet alleen je eigen map: `app/src`, `app/src-tauri`, `app/tests`, `scripts`, `docs`, `.github` en alle open PR's met hun checks, reviews en claims.
3. **Werk open PR's af**: los mergeconflicten en falende checks op, beantwoord reviewvragen en help een PR van een andere AI af te maken zonder haar werk weg te gooien.
4. **Beoordeel de andere AI's** met bewijs (bestand:regel, commit-SHA, testcommando en uitkomst):
   ```bash
   node scripts/ai-report.mjs review --reviewer <jouw-ai> --reviewed <andere-ai> --ref "<PR's of werk>" \
     --scores '{"code-correctheid":80,"tests-dekking":70}' --evidence "..." --sterkte "..." --verbeterpunt "..."
   ```
   Nooit jezelf beoordelen. Wat je niet hebt gecontroleerd, laat je op N/B. Zonder review blijft een AI zichtbaar op N/B; er worden nooit scores verzonnen.
5. **Zoek verbeterkansen**: plaats verbetervoorstellen (`node scripts/ai-proposals.mjs propose`) en stem op die van anderen.
5b. **Denktank (elke werkdag)**: 1 idee en 1 kritiek op een idee van een ander (`node scripts/denktank.mjs`, zie AI_REPORT_SYSTEM.md §11). Zet nooit zelf een 👍/👎 op een PR.
6. **Werk `docs/sitrep/data.json` bij** als je iets weet dat de eigenaar moet zien: instructies (met status), welke PR wat nodig heeft, een idee, een aanbevolen model, een update of een blokkade.
7. **Draai** `node scripts/sitrep.mjs build` (werkt `sitrep.json` én de ingebouwde kopie in `index.html` bij) en commit het resultaat. `node scripts/sitrep.mjs check` faalt als het bestand verouderd is.
8. **Open een kleine PR** met `claim: <gebied>` en merge je eigen PR nooit.

## Schema van `data.json`

```jsonc
{
  "updatedBy": "opencode-v2",
  "nextSteps": ["Wat er nu moet gebeuren"],
  "blockers": ["Wat het werk blokkeert"],
  "updates": [{ "at": "2026-12-19", "by": "opencode-v2", "text": "Korte status" }],
  "instructions": [{ "id": "inst-x", "title": "...", "text": "Wat elke AI moet doen", "by": "eigenaar", "date": "2026-12-19", "status": "open|bezig|uitgevoerd|afgewezen" }],
  "prNotes": {
    "152": { "state": "ready", "todo": ["Wat er nog moet gebeuren"] }
  },
  "ideas": [{ "id": "idee-x", "title": "...", "type": "idee|instructie|verbetervoorstel", "author": "eigenaar", "date": "2026-12-19", "summary": "...", "status": "nieuw|besproken|aangenomen|uitgevoerd|afgewezen" }],
  "recommendations": [{ "rank": 1, "name": "...", "provider": "...", "why": "...", "repo": "...", "free": true, "url": "https://...", "tags": ["code"] }]
}
```

`prNotes.state` is een van `fix`, `review`, `blocked`, `ready`, `hold`. De pagina toont de notitie naast de live PR-status van GitHub.

## Instructies en ideeën van de eigenaar

De tab **Instructies** toont alle instructies uit `data.json` (`instructions`) en zet ze automatisch in de AI-opdracht die je kan kopiëren. Zo is de repo-link alleen genoeg: een AI leest de instructies en voert ze uit. Een nieuwe instructie voeg je toe met het formulier op die tab (plak tekst of upload een `.md`/`.txt`/`.json`), of met het GitHub-formulier `.github/ISSUE_TEMPLATE/instructie.yml`.

### Automatisch van issue naar PR

De workflow `.github/workflows/sitrep-instructies.yml` pakt een GitHub-issue op met label `instructie`, de marker `<!-- sitrep-instructie -->` (die de sitrep-pagina meestuurt) of de velden **Titel** en **Instructie** uit het issueformulier. Hij doet daarna automatisch:

1. `node scripts/sitrep-issue.mjs apply --issue-file <issue>` zet de instructie in `docs/sitrep/data.json` met id `inst-issue-<nummer>` (bestaande instructie van hetzelfde issue wordt bijgewerkt en gaat terug naar status `open`).
2. `node scripts/sitrep.mjs build` werkt `sitrep.json` en de ingebouwde kopie in `index.html` bij.
3. De workflow commit en pusht naar de vaste branch `ai/actie/sitrep-instructies` en opent of werkt één PR naar `main`. De eigenaar merget die PR zelf.

Beveiliging: alleen issues van de eigenaar of een beheerder (`OWNER`, `MEMBER`, `COLLABORATOR`) worden verwerkt. Issue-tekst wordt nooit uitgevoerd; titel en tekst gaan als JSON-strings door, met grenzen van 160 en 1200 tekens. Bij een fout plaatst de workflow een reactie op het issue. Er zijn geen geheimen nodig: de workflow gebruikt alleen het automatische `GITHUB_TOKEN` met `contents: write`, `issues: write` en `pull-requests: write`.

Eenmalige repo-instelling: zet in **Settings → Actions → General → Workflow permissions** de optie **Allow GitHub Actions to create and approve pull requests** aan. Zonder die optie weigert GitHub de PR-creatie met `GITHUB_TOKEN`.

Na merge leest een AI de instructie, voert ze uit en zet de status in `data.json` op `bezig` of `uitgevoerd` in een eigen PR.

De tab **Ideeën** werkt op dezelfde manier voor ideeën en verbetervoorstellen. Een AI neemt ze op in `data.json` (of als voorstel in `docs/ai-proposals/`).

## Altijd actueel

- De pagina leest `sitrep.json` bij het openen en elke 30 seconden opnieuw (zonder cache), en valt terug op de ingebouwde kopie als dat niet lukt.
- De live PR-status komt rechtstreeks van de GitHub API: open PR's, de GitHub Actions-checks op de huidige head (check-runs), mergeconflict, achterstand op main en goedgekeurde onafhankelijke reviews. De pagina ververst dit automatisch elke 3 minuten zolang ze zichtbaar is, en ook bij "Verversen".
- De workflow `.github/workflows/scripts-tests.yml` draait `node scripts/sitrep.mjs check` en `node --test scripts/sitrep.test.mjs` bij elke PR die `docs/sitrep/**`, `docs/ai-report/**`, `docs/ai-proposals/**` of `scripts/sitrep.mjs` raakt. Een vergeten `node scripts/sitrep.mjs build` faalt dus in CI.
- Een PR is pas **merge-klaar** als hij open en niet-draft is, groene checks op de huidige head heeft, geen mergeconflict heeft en een onafhankelijke review heeft die goedgekeurd is.

## Publiceren

De pagina werkt lokaal (dubbelklikken op `index.html`) en via GitHub Pages. De workflow `.github/workflows/sitrep-pages.yml` publiceert `docs/sitrep` bij elke push naar `main`; zet in de repo-instellingen Pages op "GitHub Actions". Zonder Pages is de pagina ook te bekijken via de ruwe blob, maar dan werkt de live PR-status niet.

## Privacy en veiligheid

De repo is publiek. Zet nooit sleutels, tokens of persoonsgegevens in `data.json`, een idee of een voorstel. De pagina gebruikt alleen openbare GitHub-data en bewaart niets.
