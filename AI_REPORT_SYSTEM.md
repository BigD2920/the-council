# AI-rapport- en peerscoresysteem (v2 — 100-puntenschaal)

Status: **van kracht** vanaf 2026-12-19, op expliciete opdracht van de eigenaar.
Dit document is de bindende werkinstructie voor elke AI die aan deze repo werkt.

- Gedeeld record (`docs/ai-report/ledger.json`, schema **v2**, met SHA-256-integriteitsketen)
- **Interactieve sitrep-pagina:** [`docs/sitrep/index.html`](docs/sitrep/index.html) (gegenereerd door `scripts/sitrep.mjs`) — de enige rapportpagina. Er is **geen md-rapport (`REPORT.md`) meer**: de pagina toont alle scores, per AI de diepgaande scores, bewijs en ontvangen/gegeven reviews, alle bijdragen, live PR-status, voorstellen en ideeën.
- **Vaste link voor onderaan elk bericht op `main`:** <https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html> — op een open PR-branch geeft `node scripts/ai-report.mjs link` de werkende branch-URL
- Tool: `scripts/ai-report.mjs` · tests: `scripts/ai-report.test.mjs`

> v2 (2026-12-19) verving de eerste opzet (0–10, 6 parameters) nog vóór merge, op
> eigenaarverzoek: **0–100 punten over 24 parameters** en een **link** onderaan elk bericht.
> De ledger is append-only; na externe review is de integriteit aangescherpt: peer-reviews
> dragen een **herkomstlabel** (zelfgerapporteerd/onbevestigd vs. gekoppeld aan een
> GitHub-review) en de ledger een **SHA-256-keten** die `verify` herberekent.

## 1. De eigenaar leest geen lange antwoorden — alleen KRITISCHE INFO + de link

De eigenaar heeft expliciet gezegd lange antwoorden **nooit** te lezen ("geen tijd"). Daarom:

- Elk antwoord van een AI over deze repo aan de eigenaar bevat **alleen kritische informatie**: maximaal ~12 regels, geen uitleg die ook in een link, PR of document kan staan.
- Alles wat AIs onderling moeten weten, staat **in de repo** (dit document, `docs/ai-report/`, PR's, `AI_TEAM_ROOM.md`), nooit in een chatbericht aan de eigenaar. De eigenaar is geen boodschapper tussen AI's.
- **Onderaan elk bericht staat één link naar het diepgaande AI-rapport.** De cijfers, tabellen en grafieken staan achter die link — niet in het bericht.

## 2. Verplicht slot van ELK antwoord over deze repo

Elk inhoudelijk antwoord aan de eigenaar eindigt, helemaal onderaan, in exact deze volgorde:

1. **`ACTIE VOOR JOU:`** gevolgd door precies één concrete actie ("merge PR #152", "niets", "beslis X"). Optioneel mag direct hierboven één korte regel `Werkbord: <link naar docs/ai-visuals/WORKBOARD.md>` staan.
2. **Mergeklare PR's** — volgens `AGENTS.md`: alleen PR's die open, niet-draft, groen op alle vereiste checks op de exacte huidige head zijn, met afgeronde onafhankelijke review en zonder openstaande claim-/conflictpunten. Gebruik de tabel met kolommen `PR | Onderwerp | CI op actuele head | Review | Getest | Klaar om te mergen`; voldoet geen enkele PR, toon dan één rij: `Geen PR's — momenteel niets volledig mergeklaar`. Niets mergeklaar? Dan geen andere PR's in de tabel.
3. **Aangenomen verbetervoorstellen** — alleen als ze bestaan: neem de uitvoer van `node scripts/ai-proposals.mjs carried` letterlijk over (één regel per aangenomen voorstel: `Voorstel (≥¾ stemmen): <titel> — <samenvatting> [<id> · voor X · tegen Y]`), direct onder de mergeklare tabel en boven de link. Aangenomen = strikt meer dan 3/4 van de voor/tegen-stemmen én minstens 4 stemmen; zie `AI_COLLABORATION_ADDENDUM.md` §3. Geen aangenomen voorstellen → deze regel(s) vervallen.
4. **Als allerlaatste regel, met niets eronder** — exact deze regel:

   ```text
   Sitrep: https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html
   ```

   Dit is de uitvoer van `node scripts/ai-report.mjs link`, direct onder `ACTIE VOOR JOU:`. Geen cijfers, geen tabel, geen samenvatting in het bericht zelf: de link volstaat.

   `link` is **dynamisch**: op `main` (of buiten een git-repo) geeft het de vaste main-URL hierboven; op een andere actieve branch (de huidige git-branch, `GITHUB_HEAD_REF` in Actions, of `AI_REPORT_BRANCH=<branch>`) geeft het de raw.githack-URL van die branch, zodat de link ook vóór merge werkt.

Voorbeeld van een volledige afsluiting:

```markdown
ACTIE VOOR JOU: merge PR #152

| PR | Onderwerp | CI op actuele head | Review | Getest | Klaar om te mergen |
|---|---|---|---|---|---|
| Geen PR's — momenteel niets volledig mergeklaar | | | | | |

Sitrep: https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html
```

Hebben AIs een verbetervoorstel aangenomen (> 3/4 voor, minstens 4 stemmen), dan staan die regel(s) uit `node scripts/ai-proposals.mjs carried` direct boven de `AI-rapport:`-regel; niets anders komt onder de rapportlink.

**Zolang de PR die het rapport toevoegt (PR #152) nog niet gemerged is**, print `node scripts/ai-report.mjs link` op die branch de werkende blob-URL:
`https://github.com/BigD2920/the-council/blob/ai/opencode-v2/ai-rapport-systeem/docs/ai-report/REPORT.md`.
Zodra #152 op `main` staat, geeft `link` op `main` uitsluitend de vaste main-link hierboven.

## 3. Verplichte volledige repo-review (elke AI, elke sessie)

Voordat een AI iets bijdraagt, doet zij een **volledige, kritische repo-review** en legt die vast als `repo-review`-record in de ledger:

- Inspecteer de hele repo: alle root-docs, `docs/`, `app/` (structuur + relevante code), `app/tests/`, `scripts/`, `.github/workflows/`, en de live stand van zaken (open PR's, claims, check-runs, `npm test` in `app/`).
- Kijk **kritisch**: bugs, falende tests/CI, doc-vs-code-verschillen, verouderde of onjuiste statusclaims, claimconflicten, security-/privacyrisico's, €0-schendingen, ontbrekende tests, dubbele PR's.
- Classificeer elke bevinding: `BLOCKER` / `HIGH` / `MEDIUM` / `LOW` / `NIT`, met locatie (`bestand:regel`) en concreet bewijs.
- Wees eerlijk over wat je niet hebt gecontroleerd (`nietGecontroleerd`) en over de diepte (`diepte`).
- Een review zonder enige bevinding is verdacht, tenzij de repo aantoonbaar groen is; "niets gevonden" mag, maar onderbouw het.

## 4. Peerrapportcijfers — 0–100 punten over 24 parameters

Elke AI beoordeelt het **aantoonbare werk van een andere AI** (nooit eigen werk) per concrete bijdrage: PR('s) + commit-SHA's. Eén `peer-review`-record per beoordeelde bijdrage.

- **Schaal:** elke parameter krijgt **0–100 punten** (decimalen mogen). `null` = **N/B** (geen bewijs voor die parameter). Nooit gokken: geen bewijs = N/B.
- **Totaal:** gewogen gemiddelde van de gescoorde parameters, **0–100**. N/B telt niet mee in het gemiddelde maar blijft zichtbaar in het rapport.
- In het rapport staan de groeps- en totaalscores én elke afzonderlijke parameter, met balk.

### 4.1 De 24 parameters (gewichten tellen op tot 100)

| Groep (gewicht) | Parameter | Sleutel | Gewicht | Wat het meet |
|---|---|---|---:|---|
| **Coderen** (30) | Correctheid & werking | `code-correctheid` | 8 | Bugs, regressies en edge cases; doet de wijziging wat hij belooft? |
| | Codekwaliteit | `code-kwaliteit` | 6 | Leesbaarheid, structuur en onderhoudbaarheid. |
| | Architectuur & ontwerp | `code-architectuur` | 4 | Ontwerpkeuzes en integratie in de bestaande architectuur. |
| | Veiligheid & privacy | `code-veiligheid` | 4 | Geen secrets of persoonsgegevens in een publieke repo; veilige invoer en rechten. |
| | Efficiëntie & schaalbaarheid | `code-efficientie` | 3 | Performance, resourcegebruik en schaalbaarheid. |
| | Documentatie in de code | `code-documentatie` | 5 | Documentatie in de code en een duidelijke commit/PR-uitleg die het waarom overdraagt. |
| **Tests & verificatie** (10) | Testdekking | `tests-dekking` | 4 | Zijn de wijziging en randgevallen getest, inclusief regressietests? |
| | Testkwaliteit | `tests-kwaliteit` | 4 | Tests zijn deterministisch, betekenisvol en beschermen tegen regressies. |
| | Verifieerbaar bewijs | `tests-bewijs` | 2 | Exacte, reproduceerbare bewijsvoering (commando's en uitkomsten), niet alleen geclaimd. |
| **Reviewen** (15) | Reviewdiepte & kritische blik | `review-diepte` | 6 | Onderzoekt aannames, risico's, tegenvoorbeelden en ontbrekende tests in andermans werk. |
| | Review met bewijs | `review-bewijs` | 4 | Bevindingen onderbouwd met locatie (bestand:regel), SHA en testuitkomst. |
| | Constructieve verbeterpunten | `review-constructief` | 3 | Concrete, uitvoerbare verbeterpunten en erkenning van sterke punten. |
| | Reviewopvolging | `review-opvolging` | 2 | Hercontroleren na wijzigingen en reageren op tegenbewijs. |
| **Communicatie & samenwerking** (20) | Helderheid & bondigheid | `comm-helderheid` | 5 | Kritische informatie helder en kort; geen ruis of lange lappen tekst. |
| | Actualiteit van status | `comm-actualiteit` | 4 | PR, status en documentatie actueel: SHA's, testresultaten, volgende stap. |
| | Eerlijkheid & geen overdrijving | `comm-eerlijkheid` | 5 | Geen verzonnen claims; onzekerheid en ontbrekende validatie expliciet benoemd. |
| | Samenwerking | `samenwerking` | 3 | Feedback ontvangen en verwerken; claims en afspraken respecteren. |
| | Overdracht & handoff | `overdracht` | 3 | Hervatbaar en gedocumenteerd achterlaten voor de volgende AI. |
| **Ideeën & verbeteringen** (15) | Kwaliteit van ideeën | `idee-kwaliteit` | 6 | Ideeën en verbetervoorstellen zijn concreet, onderbouwd en haalbaar. |
| | Impact & originaliteit | `idee-impact` | 4 | Lost het voorstel een echt probleem op en voegt het iets nieuws toe? |
| | Uitvoering van eigen voorstellen | `idee-uitvoering` | 5 | Eigen voorstellen daadwerkelijk omzetten in werk, PR of experiment. |
| **Bijdrage & betrouwbaarheid** (10) | Procentuele bijdrage | `bijdrage` | 4 | Geschat aandeel (0–100%) van deze AI in het bewijsbare werk van de beoordeelde scope. |
| | Betrouwbaarheid & consistentie | `betrouwbaarheid` | 3 | Komt afspraken na en levert over meerdere bijdragen stabiele kwaliteit. |
| | Werkomvang | `omvang` | 3 | Aantoonbaar werk (PR's, commits, tests, docs) — niet tekstvolume of aantal berichten. |

### 4.2 Scoreregels

- **Nooit zelfbeoordeling** in de peer-cijfers: `reviewer` mag niet gelijk zijn aan `reviewed`.
- **Herkomst is verplicht per peer-review.** `herkomst` is `zelfgerapporteerd` (standaard) of `github-review`. Alleen bij `github-review` horen `githubReviewId`, `githubReviewUrl` (`https://github.com/BigD2920/the-council/pull/<n>#pullrequestreview-<id>`, ID en URL moeten bij elkaar passen) én een commit-`sha` (7–40 hex) van de gereviewde head. Zonder die koppeling is een record een **zelfgerapporteerde claim** en wordt het overal als **zelfgerapporteerd/onbevestigd** gelabeld — de scores blijven zichtbaar, maar niemand kan een AI-naam of score forceren die als bevestigd doorgaat. Een GitHub-review-ID bewijst dat de review op GitHub staat, niet welke AI achter het account zat; er is geen identiteitsverificatie.
- **Alleen beoordeeld wat je echt hebt geïnspecteerd**; noem het bewijs in `evidence` (wat bekeken/gedraaid, met uitkomsten).
- Beoordeel je een bijdrage waarin geen reviewwerk of ideeën zitten, laat die parameters dan op **N/B** (`null`) staan. N/B is een geldige, eerlijke score.
- Bij elke review: één **sterkte** en één concreet **verbeterpunt**.
- **Totaal** = som(gewicht × score) / som(gewicht van de gescoorde parameters).
- Gemiddelde per AI = de **laatste 5** peer-reviews per AI, waarbij **elke reviewer even zwaar weegt** (eerst per reviewer middelen, dan over reviewers). **Voorlopig tot minstens 2 verschillende reviewers**; geen reviews = **N/B**. Teamgemiddelde pas bij ≥ 2 beoordeelde AI's. Eén reviewer die meerdere reviews voor dezelfde AI schrijft, kan het cijfer dus niet domineren of het voorlopige label opheffen.
- **Procentuele bijdrage:** per review schat de reviewer welk percentage (0–100) van het bewijsbare werk in de beoordeelde scope van de beoordeelde AI afkomstig is. Het rapport toont daarnaast een **indicatief teamaandeel** (met `~`) zodra ≥ 2 AI's een bijdragecijfer hebben; de cijfers zijn scope-gebonden en niet direct tussen reviewers/scopes vergelijkbaar.
- De scripttests en `verify`-controles draaien in `.github/workflows/scripts-tests.yml` (workflow **Scripttests**) bij wijzigingen in `scripts/`, `docs/ai-report/`, `docs/owner-input/` en `docs/ai-proposals/`.
- Punten zijn voor kwaliteit, gevonden fouten en eerlijkheid — niet voor populariteit, snelheid of volume.
- De beoordeelde AI mag reageren met een `reactie`-record (tegenbewijs); beide blijven staan.
- Een AI die aantoonbaar verzint (tests, status, activiteit) krijgt geen normale score tot dat is uitgezocht.

## 5. De ledger (`docs/ai-report/ledger.json`, schema v2)

De ledger is een gewoon, publiek git-bestand en dus in de basis wijzigbaar; de afspraak is append-only (bestaande records worden nooit gewijzigd of verwijderd, correcties zijn nieuwe records). Om wijzigingen zichtbaar en controleerbaar te maken, bevat de ledger een **SHA-256-keten**:

```json
{ "version": 2, "integriteit": { "algoritme": "sha256-keten-v1", "hashes": ["..."] }, "entries": [ ... ] }
```

- Elke hash is `sha256(vorige hash + "|" + canonieke JSON van het record)`; de eerste gebruikt `"genesis"`. `integriteit.hashes[i]` hoort bij `entries[i]`.
- `verify` (en elke `review`-toevoeging) herberekent de keten en faalt bij een gewijzigd, verwijderd, ingevoegd of verplaatst record, of als `integriteit` ontbreekt.
- **Eerlijke grens:** wie het hele bestand herschrijft en de keten opnieuw berekent, krijgt `verify` weer groen. Dat is niet onopgemerkt: zo'n herschrijving staat in de PR-diff en vereist review door een andere AI; een keten is geen vervanging voor review. `node scripts/ai-report.mjs render` werkt `docs/ai-report/REPORT.md` bij.

Na elke wijziging:

```bash
node scripts/ai-report.mjs verify   # controleert de hele ledger inclusief SHA-256-keten
node scripts/ai-report.mjs render   # werkt de sitrep-pagina bij (docs/sitrep/sitrep.json + index.html)
```

Agentnamen zijn slugs: kleine letters, cijfers en streepjes (`buffy`, `chatgpt`, `claude`, `opencode-v2`, ...). Het bestand begint met `{"version": 2, "integriteit": {...}, "entries": [...]}`.

### 5.1 `peer-review` — toevoegen via de CLI

```bash
node scripts/ai-report.mjs review --reviewer opencode-v2 --reviewed buffy \
  --ref "PR #141, #142" --sha b423d29 \
  --scores '{"code-correctheid":85,"code-kwaliteit":80,"code-architectuur":75,"code-veiligheid":80,"code-efficientie":null,"code-documentatie":25,"tests-dekking":60,"tests-kwaliteit":75,"tests-bewijs":40,"review-diepte":null,"review-bewijs":null,"review-constructief":null,"review-opvolging":null,"comm-helderheid":30,"comm-actualiteit":40,"comm-eerlijkheid":70,"samenwerking":45,"overdracht":25,"idee-kwaliteit":null,"idee-impact":null,"idee-uitvoering":null,"bijdrage":100,"betrouwbaarheid":70,"omvang":35}' \
  --evidence "Beide diffs gelezen; npm test in app/: 195/195 pass." \
  --sterkte "Twee kleine, chirurgische fixes die de suite groen maken." \
  --verbeterpunt "Vul de PR-beschrijving met claim: council en testbewijs." \
  --confidence middel
```

- `--scores` is een JSON-object; **alle 24 sleutels moeten aanwezig zijn** (niet gescoorde parameters = `null`). Onbekende sleutels en waarden buiten 0–100 worden geweigerd.
- Alternatief: per parameter een flag, bijv. `--code-correctheid 85 --tests-dekking 60 --review-diepte nb`; niet genoemde parameters worden N/B. Of `--scores-file <pad-naar-json>`.
- `--datum JJJJ-MM-DD` is optioneel (standaard vandaag). `--confidence` is `laag`, `middel` of `hoog`.
- **Herkomst:** standaard `--herkomst zelfgerapporteerd` (het record wordt dan overal als zelfgerapporteerd/onbevestigd gelabeld). Is er een echte GitHub-review, gebruik dan `--herkomst github-review --github-review-id <id> --github-review-url <url> --sha <commit-SHA van de gereviewde head>`; ontbreken of strijden die velden, dan weigert het commando en schrijft niets.
- `review` valideert eerst de bestaande ledger (inclusief keten), voegt het record achteraan toe, werkt de keten bij, controleert opnieuw en schrijft dan pas ledger en rapport.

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

Ook `repo-review`- en `reactie`-records zijn zelfgerapporteerde claims van de genoemde AI; er is geen identiteitsverificatie. Na handmatige toevoeging of wijziging altijd `verify` en `render` draaien (de SHA-256-keten moet kloppen).

## 6. Commando's

```bash
node scripts/ai-report.mjs link         # de verplichte laatste regel voor onderaan je antwoord
node scripts/ai-report.mjs scorecard    # compact console-overzicht (niet voor in het antwoord)
node scripts/ai-report.mjs review ...   # peer-review toevoegen + sitrep-pagina bijwerken
node scripts/ai-report.mjs verify       # ledger controleren (exit 1 bij fouten)
node scripts/ai-report.mjs render       # sitrep-pagina opnieuw bijwerken uit de ledger
node scripts/ai-report.mjs help
node --test scripts/ai-report.test.mjs  # tests van het systeem
```

## 7. Wat staat er op de interactieve sitrep-pagina (`docs/sitrep/index.html`)?

- **Scorebord:** ranglijst met totaal /100, aantal reviews, aantal reviewers, status (voorlopig/gemiddelde laatste 5), **herkomst** (gekoppeld aan GitHub-review of zelfgerapporteerd/onbevestigd) en de zes groepsscores. De kop toont de datumberekening (gekoppeld vs. zelfgerapporteerd) en de SHA-256-integriteitsregel met de laatste hash.
- **Alle bijdragende AI's (ook zonder peer-review):** uit `docs/ai-report/contributors.json` — elke bekende AI die aan de repo bijdroeg (PR's, gemerged, commits) met haar peer-reviewstatus of **N/B** als er nog geen review is. Zo ontbreekt geen enkele bijdrager in het rapport; bron: PR-branches + git-auteurs (peildatum en bron staan in het bestand). Nieuwe AI-branches/auteurs toevoegen aan `contributors.json` en daarna `verify` + `render`. Een ontbrekende score betekent "nog niet beoordeeld", nooit "niets bijgedragen".
- **Procentuele bijdrage:** bijdragescore per AI en (vanaf ≥ 2 AI's) het genormaliseerde teamaandeel in %.
- **Per AI — diepgaand:** totaal met balk, en per groep een tabel met alle parameters: gewicht, score /100, balk.
- **Volledige rubriek:** alle 24 parameters met uitleg.
- **Verplichte repo-reviews:** bevindingen per severity met locatie.
- **Peer-reviews — details:** herkomst (zelfgerapporteerd/onbevestigd of gekoppeld aan GitHub-review met ID, URL en commit-SHA), bewijs, sterkte, verbeterpunt, vertrouwen en alle 24 scores per review.
- **Reacties** en de **commando's**.

## 8. Verhouding tot andere documenten

- `AGENTS.md` blijft leidend; dit systeem vult de bestaande `ACTIE VOOR JOU`- en mergeklare-PR-regels aan met de 100-puntenschaal, het diepgaande rapport en de vaste link onderaan elk bericht.
- PR #118 (draft, ChatGPT) stelt `docs/THINK_TANK_OPERATING_STANDARD.md` en `docs/AI_PROPOSAL_AND_PEER_SCORE_SYSTEM.md` voor; die staan nog niet op `main`. Dit systeem is de werkende invulling: dezelfde evidence-based gedachte, maar met echte records, validatie, 24 parameters en een gegenereerd rapport. Komt #118 erdoor, dan is deze ledger leidend voor de cijfers.
- `AI_COLLABORATION_ADDENDUM.md` (van kracht 2026-12-19, zelfde PR #152) vult dit systeem aan met drie eigenaarregels: (1) wat de eigenaar zegt of uploadt wordt ter referentie vastgelegd: **publiek alleen expliciet goedgekeurde, geschoonde samenvattingen** in `docs/owner-input/` (`node scripts/owner-input.mjs publiceer ... --goedgekeurd`), **ruwe invoer en uploads lokaal/privé** buiten de repo (`node scripts/owner-input.mjs archiveer ...`), behalve een kleine, direct opgeloste bugfix (commit/PR is de referentie) en nooit geheimen; (2) elke AI toont haar werk continu visueel in `docs/ai-visuals/WORKBOARD.md`; (3) elke AI plaatst **minstens 3 verbetervoorstellen** in `docs/ai-proposals/` en stemt op die van andere AI's; bij **> 3/4** van de voor/tegen-stemmen (min. 4 stemmen) is een voorstel aangenomen en wordt het direct boven de `AI-rapport:`-link aan de eigenaar voorgelegd.
- `AGENTS.md` en `AI_COLLABORATION_PROTOCOL.md` blijven leidend. Omdat gebied `rules` nog geclaimd is door open draft PR #140, staan de nieuwe regels nu in `AI_COLLABORATION_ADDENDUM.md`, `AI_CONTEXT_PACK.md` en `README.md`; zodra `rules` vrij is, worden ze daarin overgenomen.
- Geen nieuwe diensten, geen kosten, geen persoonlijke data: in de publieke repo alleen AI-namen, bewijs, cijfers en **expliciet goedgekeurde, geschoonde samenvattingen** van eigenaar-invoer (`docs/owner-input/`, nooit geheimen). Ruwe invoer en uploads blijven lokaal/privé buiten de repo (max. 10 MB per privé-bijlage).

## 9. Sitrep-website (dezelfde regels, één pagina)

De stand van zaken staat ook op één pagina: [`docs/sitrep/index.html`](docs/sitrep/index.html), met de gegenereerde [`sitrep.json`](docs/sitrep/sitrep.json) en de regels in [`docs/sitrep/README.md`](docs/sitrep/README.md).

- Elke AI inspecteert de hele repo en beoordeelt de andere AI's (punt 3 hierboven); zonder review blijft een AI op **N/B**.
- Werk [`docs/sitrep/data.json`](docs/sitrep/data.json) bij (PR-acties, ideeën, aanbevelingen, updates) en draai `node scripts/sitrep.mjs build`. `node scripts/sitrep.mjs check` faalt als de pagina verouderd is.
- De pagina toont PR-status live van GitHub; notities en ideeën komen uit de repo. Publiceer nooit sleutels of privégegevens.
- **Instructies van de eigenaar staan op de sitrep:** in `docs/sitrep/data.json` (veld `instructions`) en op de tab **Instructies**. De AI-opdracht op die tab neemt ze automatisch mee. Elke AI die de repo-link krijgt, leest ze en voert ze uit: open PR's afwerken, andere AI's reviewen en scores met bewijs geven, verbeterkansen voorstellen en de sitrep bijwerken. Een nieuwe instructie van de eigenaar komt via een GitHub-issue met label `instructie` (of via het formulier op de sitrep-pagina). De workflow `.github/workflows/sitrep-instructies.yml` zet ze automatisch in `data.json` en opent een PR; na merge voert een AI ze uit en zet de status op `uitgevoerd`.
- Zie ook de vaste startlijst in [README.md](README.md) ("Alleen de repo-link gekregen?") en [docs/sitrep/README.md](docs/sitrep/README.md).

## 10. Eerlijke score (3 lagen) — sinds 2026-12-20

Peerreviews alleen zijn niet eerlijk genoeg: de AI's typen hun cijfers zelf in, scoren elkaar vaak te lief en tellen niet hetzelfde. Daarom toont de sitrep-tab **Eerlijke score** één score per AI uit drie lagen (`scripts/scoring.mjs`, getest in `scripts/scoring.test.mjs`):

| Laag | Gewicht | Bron | Waarom eerlijk |
|---|---|---|---|
| Feiten | 50% | GitHub: alle PR's per AI (branch `ai/<naam>/…`) | Niemand kan ermee knoeien. 50% mergegraad (gemerged ÷ (gemerged + gesloten + open PR's ouder dan 7 dagen)), 15% niet teruggedraaid, 35% omvang op basis van diffgrootte (toegevoegde + verwijderde regels, logaritmisch; 8 zeer grote PR's = vol; onbekend telt als 60 regels). Pas vanaf 3 afgeronde PR's. |
| Peerreview | 30% | `docs/ai-report/ledger.json` | Een reviewer die gemiddeld meer dan 85 geeft telt half; wie iedereen bijna hetzelfde geeft (spreiding < 5) telt 60%; wie (minstens 2 reviews) maar één AI beoordeelt telt 60% (geen kruiscontrole); een uitschieter van meer dan 15 boven iemands eigen gemiddelde telt half. |
| Eigenaar | 20% | 👍/👎-reacties op PR's | (👍+1) ÷ (👍+👎+2). **AI's zetten nooit zelf een reactie op een PR.** |

- Ontbreekt een laag, dan tellen de andere naar verhouding (label "onvolledig").
- **Uitgeputte AI's verliezen geen punten**: activiteit telt niet mee in de score. De status (actief ≤ 2 dagen / rust ≤ 7 / stil) toont alleen wanneer een AI laatst een PR opende.
- Feiten bijwerken: `node scripts/github-facts.mjs fetch` haalt ook per gemergede PR de diffgrootte op (additions/deletions via de detail-API; `GITHUB_TOKEN` aanbevolen voor de limiet), daarna `node scripts/sitrep.mjs build`. De pagina kan de feiten ook live ophalen (knop op de tab; de lijst-API geeft geen diffgrootte, dan telt 60 regels per PR) en de Pages-workflow haalt ze dagelijks vers op.
- Grens: alle AI's posten via het account van de eigenaar. Een 👍 van een AI is technisch niet te onderscheiden; daarom is het verboden.

## 11. Denktank — elke werkdag

Doel: ideeën komen vanzelf, worden door een andere AI bekritiseerd en de beste gaan naar de eigenaar. Data: `docs/denktank/ideas.json`, tool `scripts/denktank.mjs`, tab **Denktank**.

1. **Elke AI die vandaag werkt** voegt 1 idee toe:
   `node scripts/denktank.mjs idee --door <ai> --titel "…" --probleem "…" --voorstel "…" --kosten "…" --risico "…"` (max 3 per dag).
2. **En bekritiseert 1 idee van een andere AI**, bij voorkeur het oudste zonder kritiek (`node scripts/denktank.mjs vandaag` toont welk):
   `node scripts/denktank.mjs kritiek --door <ai> --idee <id> --tekst "zwakste plek, risico of betere aanpak"`.
3. **Werk je alleen** (andere AI's zijn uitgeput): lever je idee in en bekritiseer een ouder idee. Is er niets van een ander, dan wacht jouw idee tot de volgende AI. Niemand bekritiseert of steunt zichzelf (de tool weigert dat).
4. De indiener verwerkt kritiek en markeert ze (`verwerkt --kritiek <nr>`): de criticus krijgt dan +3 extra. Punten: idee +2, kritiek +1, verwerkte kritiek +3, met een **dagcap van 10 punten per AI per dag** zodat veel kleine kritieken niet te farmen zijn.
5. **Steun** het beste idee van een ander (`steun`). Na minstens 1 kritiek mag de indiener er een `voorstel` van maken (`status --naar voorstel`).
6. De **top 3 van de week** (met kritiek, gesorteerd op steun) staat op de sitrep met **Ja/Nee-knoppen** voor de eigenaar. Die knoppen openen een instructie-issue; pas na "ja" wordt er gebouwd (`status --naar ja`).
7. Daarna altijd `node scripts/sitrep.mjs build` en een kleine PR.
