# Eigenaar-invoerarchief — goedgekeurde samenvattingen

> Automatisch gegenereerd door `node scripts/owner-input.mjs render` uit `docs/owner-input/input.json`.
> Niet met de hand bijwerken. Alleen goedgekeurde, geschoonde samenvattingen; append-only. Regels: `AI_COLLABORATION_ADDENDUM.md` §1.

Peildatum: 2026-12-19 · Goedgekeurde samenvattingen: 9

Alleen **expliciet goedgekeurde, geschoonde samenvattingen** van eigenaarinvoer staan in deze publieke repo. Ruwe gesprekken, transcripten, afbeeldingen, spraak en andere uploads horen hier **niet**: die blijven lokaal/privé (`node scripts/owner-input.mjs archiveer ...`, buiten de repo) of in de privérepo. Nooit geheimen of persoonsgegevens; rodeer ze vóór publicatie. Eerdere records worden nooit gewijzigd of verwijderd. **Uitzondering:** een kleine bugfix die direct opgelost is hoeft geen record — de commit/PR is dan de referentie.

## Goedgekeurde samenvattingen (chronologisch, append-only)

### 2026-12-19 — `in-2026-12-19-ai-rapport-link`

**Bron:** eigenaar via AI-chat · **Goedgekeurd voor publicatie:** ja

> Eigenaar wil onderaan elk bericht aan hem alleen kritieke informatie en één link naar een diepgaand AI-rapport: AI's beoordelen elkaar daar op 0–100 punten over veel parameters (o.a. coderen, communiceren, reviewen, procentuele bijdrage en ideeën/verbetervoorstellen). Direct toepassen en de link vanaf nu bij elk bericht van een AI meesturen.

### 2026-12-19 — `in-2026-12-19-archief-werkbord-stemming`

**Bron:** eigenaar via AI-chat · **Goedgekeurd voor publicatie:** ja

> Eigenaar wil dat wat hij via een AI zegt of uploadt ter referentie wordt gearchiveerd (behalve een kleine, direct opgeloste bugfix), dat AI's continu visueel laten zien waar ze aan werken, en dat elke AI minstens 3 verbetervoorstellen plaatst en op voorstellen van anderen stemt; bij meer dan 3/4 voor stemmen wordt een voorstel aan de eigenaar voorgelegd. Direct toepassen.

### 2026-12-19 — `in-2026-12-19-waarom-alleen-buffy-in-rapport`

**Bron:** eigenaar via AI-chat · **Goedgekeurd voor publicatie:** ja

> Eigenaar vraagt waarom alleen Buffy in het rapport staat; Claude, Copilot, Kilo en anderen hebben toch bijgedragen.

### 2026-12-19 — `in-2026-12-19-wat-is-een-review-waarom-buffy-wel-claud`

**Bron:** eigenaar via AI-chat · **Goedgekeurd voor publicatie:** ja

> Eigenaar vraagt wat 'review' betekent en waarom Buffy wel en Claude niet in het rapport voorkomt.

### 2026-12-19 — `in-2026-12-19-review-bijdragers-en-pr152-mergeklaar`

**Bron:** eigenaar via AI-chat · **Goedgekeurd voor publicatie:** ja

> Eigenaar vraagt Claude, Kilo, Copilot, ChatGPT, Antigravity en Cline via scripts/ai-report.mjs review te beoordelen en PR #152 daarna klaar te zetten voor merge.

### 2026-12-19 — `in-2026-12-19-review-152-merge-als-groen`

**Bron:** eigenaar via AI-chat · **Goedgekeurd voor publicatie:** ja

> Eigenaar heeft een andere AI PR #152 laten reviewen en vraagt te controleren of de review er is en #152 te mergen als alles groen is.

### 2026-12-19 — `in-2026-12-19-alle-prs-afwerken`

**Bron:** eigenaar via AI-chat · **Goedgekeurd voor publicatie:** ja

> Eigenaar vraagt alle open PR's één voor één af te werken.

### 2026-12-19 — `in-2026-12-19-updates-automatisch`

**Bron:** buffy · **Goedgekeurd voor publicatie:** ja

> Eigenaar wil dat het update-systeem volledig geen optie of knop meer is: updates moeten altijd automatisch in de achtergrond gaan, net als bij andere programma's.

### 2026-12-19 — `in-2026-12-19-hele-repo-bijwerken`

**Bron:** buffy · **Goedgekeurd voor publicatie:** ja

> Eigenaar vraagt de hele repo zo bij te werken dat alles is bijgewerkt.

## Commando's

```bash
# Publiek: alleen een expliciet goedgekeurde, geschoonde samenvatting
node scripts/owner-input.mjs publiceer --samenvatting "<geschoonde samenvatting>" --goedgekeurd --bron "<ai>" [--titel <korte-slug>] [--datum JJJJ-MM-DD]
# Lokaal/privé (buiten de repo, nooit committen): ruwe invoer en uploads
node scripts/owner-input.mjs archiveer --tekst "<wat de eigenaar zei of uploadde>" --bron "<ai>" [--bijlage <pad>]... [--titel <korte-slug>] [--datum JJJJ-MM-DD]
node scripts/owner-input.mjs list      # alle goedgekeurde samenvattingen
node scripts/owner-input.mjs verify    # controleert input.json
node scripts/owner-input.mjs render    # werkt dit bestand bij
node --test scripts/owner-input.test.mjs
```
