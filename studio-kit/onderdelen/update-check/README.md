# Versie en updates (update-check) · v1.0.0

Studio-onderdeel voor apps die als Claude-artifact draaien. Het komt in het ⚙-menu (gear-menu) als icoontje 🔄 **Versie en updates**.

## Wat het doet
- Toont welke versie nu draait, de datum en "wat is nieuw".
- Knop **Bijwerken**: laadt de app opnieuw, zodat dit toestel de nieuwste gepubliceerde versie krijgt. Je gegevens blijven bewaard (die staan in `localStorage` of de artifact-db, niet in de pagina).
- Na een update verschijnt één keer bovenaan: "Bijgewerkt naar x.y.z" met een knop **Wat is nieuw**.
- Met de artifact-db (optioneel) onthoudt het de hoogste versie die op één van je toestellen draaide, in het db-document `studio/versie` (veld `hoogste`).
  - Draait je gsm nog een oudere versie terwijl je laptop al de nieuwe had, dan staat bovenaan: "Nieuwe versie x beschikbaar" met **Bijwerken**. Dat werkt ook live: staat de app open en opent een ander toestel een nieuwere versie, dan verschijnt de melding meteen.
  - Blijft de oude versie staan na bijwerken, dan staat er online een oudere versie dan eerder. Dat gebeurt als een app vanuit een ander project over een nieuwere versie heen gepubliceerd wordt. De melding zegt dan: "Let op: online staat x, ouder dan y. Meld dit aan Claude."

## Verschil met SneakPeak
SneakPeak is een lokale server op je laptop: het paneel (artifact) is altijd nieuw, maar de geïnstalleerde bestanden niet. Daar schrijft **Bijwerken** echt nieuwe bestanden weg.
Een gewone artifact-app is één webpagina die Claude host. Volgens de documentatie van de artifact-server schuiven open pagina's zelf naar een nieuwe versie "op hun volgende rustig moment" [bron: beschrijving van `publish_version`, parameter `deadline`]. Er valt dus niets te installeren. Wat dit onderdeel toevoegt:
1. je ziet welke versie je hebt (laptop en gsm vergelijken);
2. je kan meteen bijwerken in plaats van te wachten;
3. je krijgt een waarschuwing als een oudere versie over een nieuwere gepubliceerd werd.

## Regel voor wie een app publiceert
- **Het versienummer gaat altijd omhoog**, ook bij een herstel naar een oudere versie (herstel van 1.0.7 naar de inhoud van 1.0.5 wordt 1.0.8). Anders blijft de waarschuwing "ouder" staan.
- Pas `versie`, `datum` en `nieuw` aan bij elke publicatie.

## Bestanden
| Bestand | Inhoud |
| --- | --- |
| `update-check.js` | Het onderdeel, zonder afhankelijkheden: `StudioUpdate.create({...})` |
| `update-check.css` | Opmaak; kleuren via `--sup-acc`, `--sup-acc-ink`, `--sup-bg`, `--sup-line`, `--sup-warn`, `--sup-warn-bg` |
| `demo.html` | Voorbeeld met nep-db: `demo.html?v=1.1.0&db=1.2.0` |
| `test.js` | Gedragstest (Playwright): `node test.js` |

## Gebruik
```html
<link rel="stylesheet" href="../gear-menu/gear-menu.css">
<link rel="stylesheet" href="update-check.css">
<script src="../gear-menu/gear-menu.js"></script>
<script src="update-check.js"></script>
<script>
  const upd = StudioUpdate.create({
    app: 'Mijn app', versie: '1.1.0', datum: '2026-12-08',
    sleutel: 'mijn-app',
    nieuw: ['Wat er nieuw is, in gewone taal.'],
    db: window.claude && window.claude.use
      ? window.claude.use('db') : null,
  });
  const menu = StudioGearMenu.create({ items: [
    { id: 'update', icon: '🔄',
      label: 'Versie en updates',
      build: upd.paneel },
  ] });
  upd.opMelding = () => menu.open('update');
  document.querySelector('#plek').appendChild(menu.el);
</script>
```
- `db` mag weg: dan werkt alles per toestel (geen melding over andere toestellen).
- Een app die één HTML-bestand is (StudyBuddy, Webshop Projectplanner), krijgt de inhoud van deze bestanden ingeplakt, met de versie van het onderdeel in een commentaarregel. Pas je het onderdeel aan, plak het dan opnieuw in elke app.
- De db heeft standaardregels nodig waarin de eigenaar mag schrijven (dat is de standaard).

## Veiligheid
Alle tekst via `textContent`. Een versie uit de db telt alleen als ze het patroon `1.2.3` volgt; anders wordt ze genegeerd. Geen netwerkverkeer buiten de artifact-db.

## Testresultaat
2026-12-08, Chromium (Playwright), `file://`, gsm-formaat 390 × 844: **20 van 20** geslaagd (eerste start, paneel, overloop, "Bijgewerkt naar", "Wat is nieuw", melding één keer, nieuwere versie op ander toestel, Bijwerken herlaadt, "ouder online", ✕ sluit, vastleggen in db, live melding, ongeldige db-waarde, versievergelijking, ongeldige versie, zonder localStorage, geen scriptfouten).
**Niet getest:** een echte Claude-artifact-db (nagebootst), een echte gsm, of `location.reload()` in de Claude-app op Android echt de nieuwste versie laadt (afgeleid, niet gemeten).

## Gebruikt in
- StudyBuddy 1.0.7 (⚙ rechts in de kop)
- Webshop Projectplanner 1.1.0 (⚙ rechts naast de titel)
- SneakPeak heeft een eigen, ander bijwerkmechanisme (zie hierboven).
