# AI-samenwerkingsaddendum — eigenaar-invoerarchief, visueel werkbord, verbetervoorstellen & stemming

Status: **van kracht** vanaf 2026-12-19, op expliciete opdracht van de eigenaar. Bindend voor elke AI die aan deze repo werkt, naast `AGENTS.md`, `AI_COLLABORATION_PROTOCOL.md` en `AI_REPORT_SYSTEM.md`.

> Waarom een apart addendum: de bestanden van gebied `rules` (`AGENTS.md`, `AI_COLLABORATION_PROTOCOL.md`, ...) zijn nog geclaimd door open draft PR #140. Daarom staan deze regels hier, in `AI_CONTEXT_PACK.md` (eerste leeslijst) en in `README.md`, en werken de scripts direct. Zodra `rules` vrij is, worden ze ook in `AGENTS.md` / `AI_COLLABORATION_PROTOCOL.md` overgenomen.

- Tool 1: `scripts/owner-input.mjs` · tests: `scripts/owner-input.test.mjs`
- Tool 2: `scripts/ai-proposals.mjs` · tests: `scripts/ai-proposals.test.mjs`
- Data: `docs/owner-input/`, `docs/ai-proposals/`, `docs/ai-visuals/WORKBOARD.md`

## 1. Eigenaar-invoerarchief — alles wat de eigenaar zegt of uploadt

**Regel:** alles wat de eigenaar via een AI zegt of uploadt (tekst, afbeeldingen, bestanden, spraaktranscripten) wordt **verbatim** in de repo vastgelegd ter referentie.

- Bestanden: `docs/owner-input/OWNER_INPUT.md` (leesbaar, gegenereerd), `docs/owner-input/input.json` (append-only data) en `docs/owner-input/bijlagen/` (gekopieerde uploads).
- Commando:

  ```bash
  node scripts/owner-input.mjs add --tekst "<wat de eigenaar zei of uploadde>" --bron "<ai>" \
    [--titel <korte-slug>] [--bijlage <pad>]... [--datum JJJJ-MM-DD]
  ```

  Het commando controleert tekst, `--bron`, `--titel` én bijlagen **vóór** het kopiëren, kopieert daarna bijlagen (max. 10 MB per stuk; identieke bestanden worden hergebruikt, anders `-2`, `-3`, ...) en werkt `OWNER_INPUT.md` bij. Faalt de eindvalidatie, dan verwijdert het nieuw gekopieerde bijlagen (geen weesbestanden). Daarna `node scripts/owner-input.mjs verify`.
- Wie de opdracht uitvoert, legt de invoer vast in dezelfde commit/PR als het werk; gebeurt dat niet, dan doet de volgende AI het alsnog.
- **Uitzondering:** een **kleine bugfix die direct opgelost is** hoeft geen archiefrecord — de commit/PR met de fix is dan de referentie. Twijfel je of iets "klein" is: leg het toch vast.
- **Append-only:** eerdere records worden nooit gewijzigd of verwijderd.
- **Nooit geheimen of privégegevens:** tokens, wachtwoorden, API-sleutels, privésleutels en persoonsgegevens (o.a. e-mailadressen) horen nooit in deze publieke repo. Rodeer of verwijder ze in de tekst, `--bron` en bijlagen vóór het vastleggen; het commando weigert bekende patronen (o.a. GitHub-tokens, `sk-…`, JWT's, privésleutels, AWS-sleutels, e-mailadressen en wachtwoordzinnen) in tekst én bijlagen. Bijlagen worden vóór het kopiëren gescand. Volledige waakzaamheid blijft mensenwerk.
- In `OWNER_INPUT.md` wordt eigenaarstekst weergave-veilig geëscaped (`&`, `<`, `|`) zodat ruwe HTML niets kan verbergen en een pijp geen tabel breekt; de opgeslagen tekst in `input.json` blijft verbatim.
- Afbeeldingen worden als `![naam](bijlagen/naam)` in `OWNER_INPUT.md` getoond; overige bestanden als link.
- `node scripts/owner-input.mjs list` toont alle records.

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
   AI-rapport: https://github.com/BigD2920/the-council/blob/main/docs/ai-report/REPORT.md
   ```

Zolang PR #152 (die dit alles toevoegt) nog niet gemerged is, geldt voor de rapportlink de branch-URL:
`https://github.com/BigD2920/the-council/blob/ai/opencode-v2/ai-rapport-systeem/docs/ai-report/REPORT.md`.
