# Tandwiel-menu (gear menu) · v1.0.0

Studio-onderdeel voor de UI-standaard "opties achter een tandwiel".

**Hoe het werkt:** één ⚙-knop. Tik erop: een rij optie-icoontjes verschijnt (bv. ⏱ timer, 🎵 achtergrondgeluid). Tik op een icoontje: de opties van dat icoontje. Er staat altijd hoogstens één optiepaneel open. Nogmaals tikken, ⚙ opnieuw of Escape sluit.

| Bestand | Inhoud |
| --- | --- |
| `gear-menu.js` | Het onderdeel, zonder afhankelijkheden: `StudioGearMenu.create({ items })` |
| `gear-menu.css` | Opmaak; kleuren via `--sgm-acc`, `--sgm-line`, `--sgm-fg` zodat elke app haar thema houdt |
| `demo.html` | Voorbeeld om in de browser te openen |
| `test.js` | Gedragstest (Playwright): `node test.js` |

## Gebruik
```html
<link rel="stylesheet" href="gear-menu.css"><script src="gear-menu.js"></script>
<script>
  const menu = StudioGearMenu.create({ items: [
    { id: 'timer', icon: '⏱', label: 'Timer', build: () => maakTimerPaneel() },
    { id: 'sound', icon: '🎵', label: 'Achtergrondgeluid', build: () => maakGeluidPaneel() },
  ] });
  document.querySelector('#plek').appendChild(menu.el);
</script>
```
Een optie toevoegen = één regel in `items`. `build()` loopt pas bij de eerste keer openen.

## Toegankelijkheid
Echte `<button>`-elementen, elk met `aria-label` en `aria-expanded`, zichtbare focusrand, Escape sluit, raakvlak minstens 40 × 40 px.

## Gebruikt in
- **StudyBuddy 1.0.2**: zelfde patroon, maar ingebouwd in de eigen code.

Voor nieuwe apps is `studio-kit.js` de eerste keuze; dit onderdeel blijft bestaan omdat `update-check` en bestaande apps het gebruiken.

## Testresultaat
2026-12-07, Chromium (Playwright), gsm-formaat 390 × 844: 8 van 8 controles geslaagd (alleen tandwiel bij start, icoontjes verschijnen, paneel opent, één paneel tegelijk, opnieuw tikken sluit, Escape sluit, tandwiel sluit, geen scriptfouten). Niet getest: echte telefoon, schermlezer.
