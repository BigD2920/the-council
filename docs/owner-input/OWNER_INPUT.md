# Eigenaar-invoerarchief - alles wat de eigenaar zegt en uploadt

> Automatisch gegenereerd door `node scripts/owner-input.mjs render` uit `docs/owner-input/input.json`.
> Niet met de hand bijwerken. Append-only. Regels: `AI_COLLABORATION_ADDENDUM.md` §1.

Peildatum: 2026-12-19 · Records: 7 · Bijlagen: 0

Alles wat de eigenaar via een AI zegt of uploadt (tekst, afbeeldingen, bestanden, spraaktranscripten) staat hier ter referentie, **verbatim**. **Uitzondering:** een kleine bugfix die direct opgelost is hoeft geen record — de commit/PR is dan de referentie. Nooit geheimen (tokens, wachtwoorden, sleutels) archiveren; rodeer ze. Eerdere records worden nooit gewijzigd of verwijderd.

## Records (chronologisch, append-only)

### 2026-12-19 — `in-2026-12-19-ai-rapport-link`

**Bron:** eigenaar via AI-chat

> maak het een link vanonder aan het einde van elk bericht, dat bericht lees ik niet, geen tijd dus enkel KRITIEKE INFO en dan die link eronder naar een heel diepgaand rapportsysteem waar ais elkaar punten geven op honderd op alle vlakken, coderen, communiceren, reviewen, procentuele bijdrage, bijdrage aan ideeen/verbetervoorstellen en veel veel andere parameters, dit moet METEEN worden toegepast, zorg ervoor dat ik die link vanaf asap bij elk bericht van ai krijg

### 2026-12-19 — `in-2026-12-19-archief-werkbord-stemming`

**Bron:** eigenaar via AI-chat

> als ik een afbeelding upload via ai of gewoon alles wat ik zeg moet mee in de repo worden opgeslagen ter referentie, behalve als het een kleine bugfiks is die opgelost is, ik wil dat de ais ook de hele tijd laten zien waar ze aan werken met visuele voorstellingen naar keuze, dat is goed voor inspiratie voor mijn project, zeg dat ze zelf moeten stemmen op verbetervoorstellen en minstens 3 moeten voorstellen in de repo, dan kunnen ze erover stemmen en als meer als 3 kwart het eens is stel je het voor aan mijn aan het einde van een bericht, voer AL deze instucties meteen uit zodat ze NU van toepassing zijn

### 2026-12-19 — `in-2026-12-19-waarom-alleen-buffy-in-rapport`

**Bron:** eigenaar via AI-chat

> hoe kan het dat enkel buffy erbij staat claude copilot kilo en veel anderen hebben toch bijgedragen?

### 2026-12-19 — `in-2026-12-19-wat-is-een-review-waarom-buffy-wel-claud`

**Bron:** eigenaar via AI-chat

> wa bedoel je met review? waarom buffy wel en claude niet?

### 2026-12-19 — `in-2026-12-19-review-bijdragers-en-pr152-mergeklaar`

**Bron:** eigenaar via AI-chat

> Ja, doe het: laat Claude, Kilo, Copilot, ChatGPT, Antigravity en Cline nu reviewen via `node scripts/ai-report.mjs review`, en zet PR #152 daarna klaar zodat ik kan mergen.

### 2026-12-19 — `in-2026-12-19-review-152-merge-als-groen`

**Bron:** eigenaar via AI-chat

> Ik heb een andere AI PR #152 laten reviewen — check of de review er is en merge #152 als alles groen is.

### 2026-12-19 — `in-2026-12-19-alle-prs-afwerken`

**Bron:** eigenaar via AI-chat

> werk alle prs af 1 per 1

## Commando's

```bash
node scripts/owner-input.mjs add --tekst "<wat de eigenaar zei>" --bron "<ai>" [--bijlage <pad>]... [--titel <korte-slug>] [--datum JJJJ-MM-DD]
node scripts/owner-input.mjs list      # alle records
node scripts/owner-input.mjs verify    # controleert input.json + bijlagen
node scripts/owner-input.mjs render    # werkt dit bestand bij
node --test scripts/owner-input.test.mjs
```
