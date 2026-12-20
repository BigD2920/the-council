# UI-stijlgids voor The Council

Eén bron van waarheid voor vormgeving. Een nieuwe component kan deze gids
volgen zonder de volledige CSS te lezen. Gebaseerd op de bestaande variabelen
in `app/src/style.css`.

## Kleuren

| Variabele | Gebruik |
|---|---|
| `--bg` | Pagina-achtergrond (donker) |
| `--bg-2` | Subtiele achtergrond (hover, zebra) |
| `--panel` | Kaarten en panelen |
| `--panel-2` | Ingebedde blokken, input-velden |
| `--line` | Randen, scheidslijnen |
| `--muted` | Secundaire tekst, labels |
| `--accent` | Primaire actie, links, focus |
| `--accent-soft` | Zachte accent-achtergrond (badges) |

Regels:
- Gebruik altije variabelen, nooit vaste kleurwaarden.
- Tekst op `--panel`: `--muted` voor secundair, standaard tekstkleur voor primair.
- Fouten: rood-tint via `--accent` met lage opacity, of een afzonderlijke
  `--danger` als die later wordt toegevoegd.
- Succes: groen-tint via een aparte `--success` (nog niet gedefinieerd).

## Typografie

- Basis: systeemfont-stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`).
- Grootte: 14 px basis, 12 px voor labels/muted, 16 px voor koppen.
- Gewicht: 400 normaal, 600 voor koppen en labels, 700 voor titels.
- Regelafstand: 1.4 voor body, 1.2 voor koppen.

## Afstanden

- Basis-eenheid: 4 px.
- Padding kaart: 12 px (3 eenheden).
- Padding knop: 6 px verticaal, 12 px horizontaal.
- Marge tussen elementen: 8 px (2 eenheden).
- Marge tussen secties: 16 px (4 eenheden).
- Border-radius: 8 px voor kaarten, 6 px voor knoppen, 10 px voor modals.

## Knoppen

| Type | Stijl | Gebruik |
|---|---|---|
| Primair | `background: var(--accent); color: #fff;` | Hoofdactie (PR maken, opslaan) |
| Secundair | `background: var(--panel-2); border: 1px solid var(--line);` | Nevenacties |
| Danger | Rode tint | Verwijderen, stoppen |
| Ghost | Transparant, hover `--bg-2` | Iconen, sluiten |

Regels:
- Minimale hoogte: 32 px.
- Iconen links van tekst, 4 px tussenruimte.
- Disabled: opacity 0.5, cursor not-allowed.
- Focus: 2 px outline in `--accent`.

## Kaarten

- Achtergrond: `var(--panel)`.
- Rand: `1px solid var(--line)`.
- Border-radius: 8 px.
- Padding: 12 px.
- Schaduw: geen (flat design), wel bij hover een subtiele `box-shadow`.
- Titel: 16 px, gewicht 600, margin-bottom 8 px.
- Inhoud: 14 px, regelafstand 1.4.

## Badges

- Achtergrond: `var(--accent-soft)`.
- Tekst: `var(--accent)`, 12 px, gewicht 600.
- Padding: 2 px 6 px.
- Border-radius: 4 px.

## Tabellen en lijsten

- Zebra: afwisselend `--bg` en `--bg-2`.
- Rand tussen rijen: `1px solid var(--line)`.
- Hover: `--bg-2`.
- Padding cel: 8 px 12 px.

## Statuskleuren

| Status | Kleur | Variabele |
|---|---|---|
| Bezig | Blauw | `--accent` |
| Wacht | Geel | (nog geen variabele, gebruik `#f0c040`) |
| Klaar | Groen | (nog geen variabele, gebruik `#4caf50`) |
| Fout | Rood | (nog geen variabele, gebruik `#e53935`) |
| Gestopt | Grijs | `--muted` |

## Responsiviteit

- Breakpoint smal: 640 px (mobiel).
- Breakpoint middel: 1024 px (tablet).
- Sidebar inklapbaar onder 1024 px.
- Kaarten stapelen onder 640 px.

## Iconen

- Gebruik emoji of inline SVG, geen icon-font.
- Grootte: 16 px voor inline, 20 px voor knoppen.
- Altijd een tekstlabel erbij (toegankelijkheid).

## Animaties

- Duur: 150 ms voor hover/focus, 250 ms voor modals.
- Easing: `ease-out` voor verschijnen, `ease-in` voor verdwijnen.
- Respecteer `prefers-reduced-motion`: schakel animaties uit.
