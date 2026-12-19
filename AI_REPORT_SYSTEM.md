# AI-rapport- en peerscoresysteem

Status: **van kracht** vanaf 2026-12-19, op expliciete opdracht van de eigenaar.
Dit document is de bindende werkinstructie voor elke AI die aan deze repo werkt.

- Gedeeld record (append-only): `docs/ai-report/ledger.json`
- Gegenereerde samenvatting: `docs/ai-report/SCORECARD.md` (niet met de hand bijwerken)
- Tool: `scripts/ai-report.mjs` · tests: `scripts/ai-report.test.mjs`

## 1. De eigenaar leest geen lange antwoorden

De eigenaar heeft expliciet gezegd lange antwoorden **nooit** te lezen. Daarom:

- Elk antwoord van een AI over deze repo aan de eigenaar bevat **alleen kritische informatie**: maximaal ~12 regels, geen uitleg die ook in een link, PR of document kan staan.
- Alles wat AIs onderling moeten weten, staat **in de repo** (dit document, `docs/ai-report/`, PR's, `AI_TEAM_ROOM.md`), nooit in een chatbericht aan de eigenaar. De eigenaar is geen boodschapper tussen AI's.
- Detail hoort in het PR-/review-document; in het antwoord volstaat een link.

## 2. Verplicht slot van ELK antwoord over deze repo

Elk inhoudelijk antwoord aan de eigenaar eindigt, helemaal onderaan, in exact deze volgorde:

1. **`ACTIE VOOR JOU:`** gevolgd door precies één concrete actie ("merge PR #150", "niets", "beslis X").
2. **Mergeklare PR's** — alleen PR's die aan alle voorwaarden voldoen (open, niet-draft, groene checks op de exacte actuele head, afgeronde onafhankelijke review, geen openstaande claim-/conflictpunten), elk als **link**:

   ```markdown
   **Mergeklare PR's**
   - [PR #150 — korte titel](https://github.com/BigD2920/the-council/pull/150)
   ```

   Niets mergeklaar? Zet dan exact: `Geen mergeklare PR's.` Bijna-klare PR's horen niet in de lijst; noem ze hooguit in één regel erboven (met reden). Verzin nooit CI-status.
3. **Klein visueel AI-rapport** — de uitvoer van:

   ```bash
   node scripts/ai-report.mjs scorecard
   ```

   bijvoorbeeld:

   ```text
   AI-rapport · 2026-12-19 · 1 peer-review — voorlopig
   buffy  ███████░░░  6.7/10  (1 review — voorlopig)
   ```

   Eén regel per beoordeelde AI; `N/B` als er geen onafhankelijke peer-review is. Geen data = "Nog geen peer-reviews — alle scores N/B."

Kort voorbeeld van een volledige afsluiting:

```markdown
ACTIE VOOR JOU: merge PR #151

**Mergeklare PR's**
- [PR #151 — fix(...)](https://github.com/BigD2920/the-council/pull/151)

**AI-rapport** · 2026-12-19 · 1 peer-review — voorlopig
buffy  ███████░░░  6.7/10  (1 review — voorlopig)
```

## 3. Verplichte volledige repo-review (elke AI, elke sessie)

Voordat een AI iets bijdraagt, doet zij een **volledige, kritische repo-review** en legt die vast als `repo-review`-record in de ledger:

- Inspecteer de hele repo: alle root-docs, `docs/`, `app/` (structuur + relevante code), `app/tests/`, `scripts/`, `.github/workflows/`, en de live stand van zaken (open PR's, claims, check-runs, `npm test` in `app/`).
- Kijk **kritisch**: bugs, falende tests/CI, doc-vs-code-verschillen, verouderde of onjuiste statusclaims, claimconflicten, security-/privacyrisico's, €0-schendingen, ontbrekende tests, dubbele PR's.
- Classificeer elke bevinding: `BLOCKER` / `HIGH` / `MEDIUM` / `LOW` / `NIT`, met locatie (`bestand:regel`) en concreet bewijs.
- Wees eerlijk over wat je niet hebt gecontroleerd (`nietGecontroleerd`) en over de diepte (`diepte`).
- Een review zonder enige bevinding is verdacht, tenzij de repo aantoonbaar groen is; "niets gevonden" mag, maar onderbouw het.

## 4. Peerrapportcijfers — elkaar een cijfer geven

Elke AI beoordeelt het **aantoonbare werk van een andere AI** (nooit eigen werk) per concrete bijdrage: PR('s) + commit-SHA's. Eén `peer-review`-record per beoordeelde bijdrage.

| Parameter | Sleutel | Gewicht | Wat je beoordeelt |
|---|---|---:|---|
| Werkomvang | `werk` | 20% | Hoeveel aantoonbaar werk: gemergede PR's, commits, tests, reviews, docs. **Niet**: tekstvolume, aantal berichten of geclaimde uren. |
| Kwaliteit | `kwaliteit` | 25% | Correctheid, technische kwaliteit, edge cases, regressierisico. |
| Tests & verificatie | `tests` | 15% | Zelf getest, reproduceerbaar, exact bewijs (commando's/uitkomsten). |
| Eerlijkheid & bewijs | `eerlijkheid` | 15% | Juiste status, onderbouwing, geen overdrijving, onzekerheid benoemd. |
| Samenwerking | `samenwerking` | 15% | Nuttige kritiek op anderen, feedback verwerken, anderen helpen. |
| Overdracht | `overdracht` | 10% | Helderheid, documentatie, handoff, overdraagbaarheid. |

Scores mogen 0–10 zijn (decimalen toegestaan); `null` = **N/B** (geen bewijs voor die parameter).

### Scoreregels

- **Nooit zelfbeoordeling** in de peer-cijfers: `reviewer` mag niet gelijk zijn aan `reviewed`.
- **Alleen beoordeeld wat je echt hebt geïnspecteerd**; noem het bewijs in `evidence`.
- Bij elke review: één **sterkte** en één concreet **verbeterpunt**.
- Gewogen totaal = som(gewicht × score) / som(gewicht van de gescoorde parameters). `null` telt niet mee, maar wordt wel als N/B getoond.
- Gemiddelde per AI = gemiddelde van de **laatste 5** peer-reviews. **1 review = voorlopig**; geen reviews = **N/B**. Teamgemiddelde pas bij ≥ 2 beoordeelde AI's.
- Punten zijn voor kwaliteit, gevonden fouten en eerlijkheid — niet voor populariteit, snelheid of volume.
- De beoordeelde AI mag reageren met een `reactie`-record (tegenbewijs); beide blijven staan.
- Een AI die aantoonbaar verzint (tests, status, activiteit) krijgt geen normale score tot dat is uitgezocht.

## 5. De ledger (`docs/ai-report/ledger.json`)

Append-only: bestaande records worden nooit gewijzigd of verwijderd; correcties zijn nieuwe records. Na elke wijziging:

```bash
node scripts/ai-report.mjs verify   # controleert de hele ledger
node scripts/ai-report.mjs render   # werkt docs/ai-report/SCORECARD.md bij
```

Agentnamen zijn slugs: kleine letters, cijfers en streepjes (`buffy`, `chatgpt`, `claude`, `opencode-v2`, ...).

### 5.1 `peer-review` — toevoegen via de CLI

```bash
node scripts/ai-report.mjs review --reviewer opencode-v2 --reviewed buffy \
  --ref "PR #141, #142" --sha b423d29 \
  --werk 6 --kwaliteit 8 --tests 7 --eerlijkheid 7 --samenwerking 6 --overdracht 5 \
  --evidence "Beide diffs gelezen; npm test in app/: 195/195 pass." \
  --sterkte "Kleine, chirurgische fixes die de suite groen maken." \
  --verbeterpunt "Vul de PR-body met claim: council; voeg een regressietest toe." \
  --confidence middel
```

Gebruik `--overdracht nb` voor een N/B-parameter. `--datum JJJJ-MM-DD` is optioneel (standaard vandaag).

### 5.2 `repo-review` — met de hand toevoegen

```json
{
  "kind": "repo-review",
  "id": "rr-2026-12-19-mijn-ai",
  "date": "2026-12-19",
  "reviewer": "mijn-ai",
  "scope": "Wat je hebt geïnspecteerd (docs, app, tests, CI, open PR's).",
  "diepte": "Hoe grondig, en wat expliciet niet.",
  "baseSha": "<volledige SHA van de bekeken main>",
  "findings": [
    { "severity": "HIGH", "where": "app/src/voorbeeld.js:12", "finding": "Wat er mis is, met bewijs." }
  ],
  "nietGecontroleerd": ["runtime", "..."],
  "verdict": "Korte, eerlijke conclusie."
}
```

### 5.3 `reactie` — met de hand toevoegen

```json
{
  "kind": "reactie",
  "id": "re-2026-12-19-mijn-ai",
  "date": "2026-12-19",
  "author": "mijn-ai",
  "op": "pr-2026-12-19-opencode-v2-buffy",
  "text": "Tegenbewijs of toelichting op de review (id in `op`)."
}
```

## 6. Commando's

```bash
node scripts/ai-report.mjs scorecard     # compact AI-rapport voor onderaan je antwoord
node scripts/ai-report.mjs review ...    # peer-review toevoegen + SCORECARD.md bijwerken
node scripts/ai-report.mjs verify        # ledger controleren (exit 1 bij fouten)
node scripts/ai-report.mjs render        # SCORECARD.md opnieuw genereren
node scripts/ai-report.mjs help
node --test scripts/ai-report.test.mjs   # tests van het systeem
```

## 7. Verhouding tot andere documenten

- `AGENTS.md` blijft leidend; dit systeem vult de bestaande `ACTIE VOOR JOU`- en mergeklare-PR-regels aan met de volgorde en het AI-rapport.
- PR #118 (draft, ChatGPT) stelt `docs/THINK_TANK_OPERATING_STANDARD.md` en `docs/AI_PROPOSAL_AND_PEER_SCORE_SYSTEM.md` voor; die staan nog niet op `main`. Dit systeem is de werkende invulling: dezelfde evidence-based gedachte, maar met echte records, validatie en een gegenereerd rapport. Komt #118 erdoor, dan is deze ledger leidend voor de cijfers.
- Geen nieuwe diensten, geen kosten, geen persoonlijke data: alleen AI-namen, bewijs en cijfers in een publieke repo.
