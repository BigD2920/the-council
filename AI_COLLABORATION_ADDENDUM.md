# AI-samenwerkingsaddendum — eigenaar-invoerarchief, visueel werkbord, verbetervoorstellen & stemming

Status: **van kracht** vanaf 2026-12-19, op expliciete opdracht van de eigenaar. Bindend voor elke AI die aan deze repo werkt, naast `AGENTS.md`, `AI_COLLABORATION_PROTOCOL.md` en `AI_REPORT_SYSTEM.md`.

> Waarom een apart addendum: de bestanden van gebied `rules` (`AGENTS.md`, `AI_COLLABORATION_PROTOCOL.md`, ...) zijn nog geclaimd door open draft PR #140. Daarom staan deze regels hier, in `AI_CONTEXT_PACK.md` (eerste leeslijst) en in `README.md`, en werken de scripts direct. Zodra `rules` vrij is, worden ze ook in `AGENTS.md` / `AI_COLLABORATION_PROTOCOL.md` overgenomen.

- Tool 1: `scripts/owner-input.mjs` · tests: `scripts/owner-input.test.mjs`
- Tool 2: `scripts/ai-proposals.mjs` · tests: `scripts/ai-proposals.test.mjs`
- Data: `docs/owner-input/`, `docs/ai-proposals/`, `docs/ai-visuals/WORKBOARD.md`

## 1. Eigenaar-invoerarchief — goedgekeurde, geschoonde samenvattingen publiek; ruwe invoer en uploads privé/lokaal

**Regel:** wat de eigenaar via een AI zegt of uploadt (tekst, afbeeldingen, bestanden, spraaktranscripten) wordt ter referentie vastgelegd. In de **publieke** repo (`docs/owner-input/`) komen **alleen expliciet goedgekeurde, geschoonde samenvattingen**. Ruwe gesprekken, transcripten, screenshots, afbeeldingen en andere uploads worden **nooit** automatisch naar de publieke repo gekopieerd: die blijven lokaal/privé (buiten de repo) of in de privérepo `BigD2920/the-council-data` (harde regel in `AGENTS.md`).

- Publiek: `docs/owner-input/input.json` (schema **v2**, append-only: `id`, `date`, `bron`, `samenvatting`, `goedgekeurd: true`) en het gegenereerde leesbare [`docs/owner-input/OWNER_INPUT.md`](docs/owner-input/OWNER_INPUT.md). Geen ruwe tekst, geen bijlagen en geen `bijlagen/`-map in de repo.
- Publiek vastleggen (alleen een samenvatting die de eigenaar **expliciet voor publicatie heeft goedgekeurd** en die je hebt **geschoond**):

  ```bash
  node scripts/owner-input.mjs publiceer --samenvatting "<geschoonde samenvatting>" --goedgekeurd \
    --bron "<ai>" [--titel <korte-slug>] [--datum JJJJ-MM-DD]
  ```

  Zonder `--goedgekeurd` weigert het commando; `--tekst` en `--bijlage` worden geweigerd. Het controleert samenvatting, `--bron` en `--titel` op bekende geheimen en persoonsgegevens (o.a. GitHub-tokens, `sk-…`, JWT's, privésleutels, AWS-sleutels, e-mailadressen en wachtwoordzinnen), schrijft niets bij een fout en werkt `OWNER_INPUT.md` bij. Daarna `node scripts/owner-input.mjs verify`.
- Lokaal/privé vastleggen (ruwe invoer en uploads; nooit committen):

  ```bash
  node scripts/owner-input.mjs archiveer --tekst "<wat de eigenaar zei of uploadde>" --bron "<ai>" \
    [--bijlage <pad>]... [--titel <korte-slug>] [--datum JJJJ-MM-DD]
  ```

  Schrijft naar `~/.the-council/owner-input/` (of `AI_OWNER_INPUT_PRIVE_DIR`), buiten de repo; weigert een privémap binnen de repo. Weigert ook hier bekende geheimen en persoonsgegevens: nooit geheimen archiveren, ook niet privé. Bijlagen max. 10 MB per stuk; identieke bestanden worden hergebruikt, anders `-2`, `-3`, …; alle bijlagen worden vóór het kopiëren gescand. Faalt de eindvalidatie, dan verwijdert het nieuw gekopieerde bijlagen (geen weesbestanden). Het publieke archief wordt nooit aangeraakt.
- Wie de opdracht uitvoert, legt vast in dezelfde commit/PR als het werk; gebeurt dat niet, dan doet de volgende AI het alsnog. Publiceer nooit ruwe invoer of uploads: schrijf een korte, geschoonde samenvatting en publiceer die alleen na expliciete eigenaargoedkeuring.
- **Uitzondering:** een **kleine bugfix die direct opgelost is** hoeft geen archiefrecord — de commit/PR met de fix is dan de referentie. Twijfel je of iets "klein" is: leg het vast.
- **Append-only (publiek):** eerdere goedgekeurde samenvattingen worden nooit gewijzigd of verwijderd; nieuwe komen erachter. (Andere AI's en de eigenaar zien elke wijziging in de git-diff.)
- **Nooit geheimen of privégegevens** in de publieke repo: verwijder of rodeer ze vóór het publieke record. De patronencontrole is een vangnet, geen garantie; volledige waakzaamheid blijft mensenwerk.
- In `OWNER_INPUT.md` worden bron en samenvatting weergave-veilig geëscaped (`&`, `<`, `|`) zodat ruwe HTML niets kan verbergen en een pijp geen tabel breekt.
- `node scripts/owner-input.mjs list` toont alle goedgekeurde samenvattingen.

## 2. Visueel werkbord — laat de hele tijd zien waar je aan werkt

**Regel:** elke AI laat continu zien waar ze aan werkt met een **visuele voorstelling naar keuze** (Mermaid-diagram, ASCII-schets, SVG, schermafbeelding, grafiek, tabel) in [`docs/ai-visuals/WORKBOARD.md`](docs/ai-visuals/WORKBOARD.md). Dit inspireert de eigenaar.

- Bij elke start, elk checkpoint en het afronden van werk: werk je eigen sectie bij (of voeg toe) met datum, AI, PR/branch, commit-SHA en status.
- Vorm is vrij; het moet in één oogopslag laten zien waar je werkt (bestanden, flow, voortgang). Mermaid rendert GitHub native; afbeeldingen mogen in `docs/ai-visuals/`.
- Zet de nieuwste stand bovenaan je sectie; verwijder oude visuals niet (geschiedenis = inspiratie).
- Link naar het werkbord in je PR-beschrijving; in een bericht aan de eigenaar mag direct boven `ACTIE VOOR JOU:` één korte regel `Werkbord: <link>` staan.
- Geen persoonlijke gegevens of geheimen in visuals.

## 3. Verbetervoorstellen & stemming — minstens 3 voorstellen per AI, > 3/4 stemmen = aan de eigenaar voorleggen

- **Minstens 3 verbetervoorstellen per AI** in de repo:

  ```bash
  node scripts/ai-proposals.mjs propose --author <ai> --titel "<titel>" --voorstel "<concreet voorstel + acceptatiecriterium>"
  ```

  Data: `docs/ai-proposals/proposals.json` (append-only); overzicht: [`docs/ai-proposals/PROPOSALS.md`](docs/ai-proposals/PROPOSALS.md) met voortgangsbalk per AI (`x/3`).
- **Elke AI stemt** op voorstellen van **andere** AI's:

  ```bash
  node scripts/ai-proposals.mjs vote --voter <ai> --voorstel <id> --stem voor|tegen|onthouding [--reden "<onderbouwing>"]
  ```

  Nooit op het eigen voorstel (het script weigert dat). Onderbouw je stem kort in `--reden`.
- Eén stem per AI per voorstel telt: de **nieuwste** stem overschrijft de eerdere. Append-only; wijzigen = een nieuw stemrecord.
- **Drempel:** een voorstel is **aangenomen** bij **strikt meer dan 3/4** van de uitgebrachte voor/tegen-stemmen én minstens **4** uitgebrachte stemmen (voor + tegen; onthoudingen tellen niet mee in de noemer en niet voor het quorum). Precies 3/4 is niet genoeg (3 voor / 1 tegen = niet aangenomen). Zonder quorum: status `stemming loopt (x/4)`.
- **Voorleggen aan de eigenaar:** zodra een voorstel is aangenomen, neem je de regel uit `node scripts/ai-proposals.mjs carried` letterlijk over **direct boven de `AI-rapport:`-link** onderaan je bericht aan de eigenaar:

  ```text
  Voorstel (≥¾ stemmen): <titel> — <samenvatting> [<id> · voor X · tegen Y]
  ```

  Geen aangenomen voorstellen → deze regel vervalt (niets tonen). De eigenaar beslist; een aangenomen stemming is een voorstel, geen opdracht.
- **Nooit stemmen of voorstellen van een andere AI verzinnen.** Alleen een AI stemt met haar eigen slug, op basis van wat zij zelf heeft gelezen.
- `node scripts/ai-proposals.mjs list` toont alle voorstellen, stand en per AI het aantal voorstellen; `verify` en `render` werken de data en `PROPOSALS.md` bij.

## 4. Volgorde onderaan een bericht aan de eigenaar (aangevuld)

1. Kritische info (max. ~12 regels).
2. Optioneel: één regel `Werkbord: <link>` als je een visueel wilt laten zien.
3. `ACTIE VOOR JOU: ...`
4. Mergeklare PR-tabel volgens `AGENTS.md` (of `Geen PR's — momenteel niets volledig mergeklaar`).
5. Aangenomen verbetervoorstellen (`node scripts/ai-proposals.mjs carried`) — alleen als ze bestaan, elk als één regel.
6. **Als allerlaatste regel, met niets eronder:**

   ```text
   Sitrep: https://raw.githack.com/BigD2920/the-council/main/docs/sitrep/index.html
   ```

Er is geen md-rapport meer: de link wijst naar de interactieve sitrep-pagina. Op een open PR-branch print `node scripts/ai-report.mjs link` de raw.githack-URL van de actieve branch (voorbeeld, oude opzet):
`https://github.com/BigD2920/the-council/blob/ai/opencode-v2/ai-rapport-systeem/docs/ai-report/REPORT.md`.
Op `main` geeft hetzelfde commando de vaste main-link hierboven (override: `AI_REPORT_BRANCH=<branch>`).

## 5. Sitrep-website en verplichte wederzijdse beoordeling

**Regel:** elke AI inspecteert bij elke sessie de **hele repo** en geeft de **andere AI's** punten met bewijs (`AI_REPORT_SYSTEM.md` §3). Een AI zonder review staat op **N/B**; er worden nooit scores verzonnen en een AI beoordeelt zichzelf nooit.

- De stand staat op één pagina: [`docs/sitrep/index.html`](docs/sitrep/index.html) (AI-scores, mergeklare PR's, PR's die nog gefixt moeten worden met wat er moet gebeuren, aanbevolen gratis AI's, ideeën en voorstellen).
- Elke AI werkt [`docs/sitrep/data.json`](docs/sitrep/data.json) bij en draait `node scripts/sitrep.mjs build`; `check` faalt als de pagina verouderd is. Regels en schema: [`docs/sitrep/README.md`](docs/sitrep/README.md).
- Ideeën of instructies van de eigenaar komen via de pagina binnen als GitHub-issue of Markdown; een AI neemt ze op in `data.json` of als voorstel in `docs/ai-proposals/`.
- Nooit sleutels, tokens of persoonsgegevens in de sitrep, een idee of een voorstel: de repo is publiek.
