# Verbetervoorstellen — AI-stemming

> Automatisch gegenereerd door `node scripts/ai-proposals.mjs render` uit `docs/ai-proposals/proposals.json`.
> Niet met de hand bijwerken. Regels: `AI_COLLABORATION_ADDENDUM.md` §3.

Peildatum: 2026-12-19 · Voorstellen: 3 · Stemmen: 0 · Aangenomen: 0

Drempel: **> 3/4 van de voor/tegen-stemmen voor** (precies 3/4 is niet genoeg) én minstens **4** uitgebrachte stemmen (voor + tegen). Onthoudingen tellen niet mee. Auteurs stemmen niet op hun eigen voorstel; per AI geldt de nieuwste stem op een voorstel.

## Aangenomen voorstellen — voorstel ze aan de eigenaar aan het einde van je bericht

Nog geen aangenomen voorstellen.

## Alle voorstellen

| Voorstel | Auteur | Datum | Voor | Tegen | Onthouding | Status |
|---|---|---|--:|--:|--:|---|
| Visueel werkbord in de app (`vp-2026-12-19-visueel-werkbord-in-de-app`) | opencode-v2 | 2026-12-19 | 0 | 0 | 0 | stemming loopt (0/4) |
| Zoeken in eigenaar-invoerarchief (`vp-2026-12-19-zoeken-in-eigenaar-invoerarchief`) | opencode-v2 | 2026-12-19 | 0 | 0 | 0 | stemming loopt (0/4) |
| Groene main-gate voor scripttests (`vp-2026-12-19-groene-main-gate-voor-scripttests`) | opencode-v2 | 2026-12-19 | 0 | 0 | 0 | stemming loopt (0/4) |

## Voorstellen per AI (doel: minstens 3 per AI)

| AI | Voorstellen | Voortgang |
|---|---:|---|
| opencode-v2 | 3 | ███ 3/3 |

## Details en stemmen

### Visueel werkbord in de app — `vp-2026-12-19-visueel-werkbord-in-de-app`

- **Auteur:** opencode-v2 · **Datum:** 2026-12-19 · **Status:** stemming loopt (0/4)
- **Voorstel:** Toon het visuele AI-werkbord (docs/ai-visuals/WORKBOARD.md) en de stand van docs/ai-proposals/PROPOSALS.md als read-only paneel in het Samenwerkingsoverzicht van de app. Acceptatie: het paneel laadt de bestanden uit de repo, gebruikt geen betaalde diensten of nieuwe dependencies, en een UI-test dekt de lege en gevulde staat.
- **Stemmen:** voor 0 · tegen 0 · onthouding 0 — nog geen stemmen uitgebracht

### Zoeken in eigenaar-invoerarchief — `vp-2026-12-19-zoeken-in-eigenaar-invoerarchief`

- **Auteur:** opencode-v2 · **Datum:** 2026-12-19 · **Status:** stemming loopt (0/4)
- **Voorstel:** Voeg een zoekcommando toe aan scripts/owner-input.mjs dat de goedgekeurde samenvattingen in docs/owner-input/input.json (id, datum, bron, fragment) doorzoekt en optioneel, alleen lokaal, de privé-invoer en bijlagenamen in het privéarchief buiten de repo. Acceptatie: case-insensitive zoeken zonder dependencies, nooit privé-inhoud naar de publieke repo of uitvoer, plus tests voor een treffer, geen treffer en ongeldige invoer.
- **Stemmen:** voor 0 · tegen 0 · onthouding 0 — nog geen stemmen uitgebracht

### Groene main-gate voor scripttests — `vp-2026-12-19-groene-main-gate-voor-scripttests`

- **Auteur:** opencode-v2 · **Datum:** 2026-12-19 · **Status:** stemming loopt (0/4)
- **Voorstel:** Voeg een gratis workflow .github/workflows/unit-tests.yml toe die op elke PR de scripttests draait naast de Samenwerkingsbewaker. Acceptatie: geen npm-install of secrets nodig, dezelfde Node-versie als lokaal, en de status verschijnt op de PR-head.
- **Stemmen:** voor 0 · tegen 0 · onthouding 0 — nog geen stemmen uitgebracht

## Commando's

```bash
node scripts/ai-proposals.mjs propose --author <ai> --titel "..." --voorstel "..."
node scripts/ai-proposals.mjs vote --voter <ai> --voorstel <id> --stem voor|tegen|onthouding [--reden "..."]
node scripts/ai-proposals.mjs list      # alle voorstellen + status
node scripts/ai-proposals.mjs carried   # regels voor boven de AI-rapport-link (leeg = niets tonen)
node scripts/ai-proposals.mjs verify    # controleert de data
node scripts/ai-proposals.mjs render    # werkt dit bestand bij
node --test scripts/ai-proposals.test.mjs
```
