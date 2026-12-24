# Studio-kit

Eén gedeelde standaard voor **alle studio-apps én The Council** (besluit eigenaar 20-12, issue #261):
versienummer rechtsboven, updateknop, licht/donker, één ⚙-menu met 30 kleurthema's + 30 stijlen
(met voorbeeld bij hoveren), tekstgrootte en ruimte voor eigen app-knoppen.
Geen afhankelijkheden, geen persoonlijke gegevens, volledig gratis.

## In een app zetten (2 regels)

```html
<link rel="stylesheet" href="studio-kit.css">
<script src="studio-kit.js"></script>
<script>StudioKit.mount({ app: "MijnApp", version: "1.2.3", onUpdate: checkUpdate, extra: [{ icon: "📦", label: "Export", onClick: exporteer }] });</script>
```

- `onUpdate` (optioneel): functie die een Promise teruggeeft met de tekst om te tonen.
- `extra` (optioneel): eigen knoppen onderaan in het ⚙-menu.
- Voorkeuren staan in `localStorage` onder `studiokit.prefs.v1`.

## Automatisch bijwerken met terugval

Gebruik `studio-kit-loader.js` in plaats van `studio-kit.js` als de app internet mag gebruiken:
hij haalt de nieuwste kit van `main`, bewaart de laatst werkende kopie en valt terug op die kopie
(of op de lokale `studio-kit.js`) als de nieuwe niet werkt. Apps met een strenge CSP (The Council)
bundelen de kit lokaal; de private app-repo haalt elke dag automatisch de nieuwste kit op.

## Controleren

```bash
node scripts/studio-kit-check.mjs pad/naar/app.html   # checklist uit STANDAARD.md
node --test scripts/studio-kit.test.mjs                # thema's gelijk aan The Council, demo slaagt
```

Losse onderdelen (updatecontrole, studiepakket, klein ⚙-menu): zie [`onderdelen/`](onderdelen/README.md).

Bestanden: `studio-kit.js`, `studio-kit.css`, `studio-kit-loader.js`, `demo.html`, `VERSION`, `CHANGELOG.md`, `STANDAARD.md`.
Thema's wijzigen? Pas `app/src/themes.js` aan én `studio-kit.js`; de test bewaakt dat ze gelijk blijven.
