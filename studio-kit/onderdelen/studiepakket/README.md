# Studiepakket · v1.0.0

Studio-onderdeel om **gegevens te delen tussen apps die apart blijven**.

## Waarom een bestand?
Elke app is een apart Claude-artifact met een eigen opslag (artifact-db). Een artifact kan de db van een ander artifact niet lezen, en de `files`-mogelijkheid kan alleen projectbestanden **lezen** [bron: `describe_capabilities` db en files, 2026-12-08]. SneakPeak draait bovendien als programma op de laptop. Een klein JSON-bestand dat je zelf van de ene app naar de andere brengt, werkt overal en deelt niets met derden.

## Wie doet wat
| App | Rol | Waar |
| --- | --- | --- |
| SneakPeak 1.5.0 | exporteert lessen (titel, vak, datum, samenvatting, markeringen, notities) | Bibliotheek → **📦 Naar StudyBuddy** (één les) of **📦 Alle** (alle lessen met samenvatting). Server: `GET /api/studiepakket[?les=id]` |
| Webshop Projectplanner 1.2.0 | exporteert de 8 deadlines | ⚙ → **📦 Deadlines delen met StudyBuddy** |
| StudyBuddy 1.0.8 | importeert en toont | ⚙ → **📥 Lessen en deadlines** (bestand kiezen of tekst plakken) |

StudyBuddy bewaart geïmporteerde items privé per persoon in `data/users/<id>/lists/studiepakket` (zichtbaar op al je toestellen); zonder db op dit toestel (`localStorage`). Opnieuw importeren werkt een item bij in plaats van het te verdubbelen.

## Formaat (`*.studiepakket.json`)
```json
{ "formaat": "studio-studiepakket", "versie": 1,
  "bron": { "app": "SneakPeak", "versie": "1.5.0" }, "gemaakt": "2026-12-08T20:00:00Z",
  "items": [
    { "soort": "les", "id": "...", "titel": "...", "vak": "...", "datum": "ISO",
      "samenvatting": "markdown", "notities": "...", "markeringen": [{ "tijd": 75, "tekst": "..." }] },
    { "soort": "deadline", "id": "...", "titel": "...", "datum": "JJJJ-MM-DD",
      "label": "Finale deadline", "vak": "...", "verplicht": true, "link": "https://..." } ] }
```
Nieuwe velden of soorten: verhoog `versie`; oudere apps weigeren dan netjes met "werk de app bij".

## Veiligheid
- Strikte validatie: max 2 MB, max 500 items, lengtelimieten, onbekende velden vallen weg, datums gecontroleerd, links alleen `https://`.
- Markdown wordt met `textContent` opgebouwd (koppen, lijsten, **vet**, `code`, codeblokken); HTML in een samenvatting wordt tekst, nooit opmaak.
- Opslagsleutels zijn opgeschoond + hash, dus een id kan geen db-pad breken.

## Bestanden
| Bestand | Inhoud |
| --- | --- |
| `studiepakket.js` | kern + panelen, werkt in Node en browser |
| `studiepakket.css` | opmaak; kleuren via `--spk-acc`, `--spk-acc-ink`, `--spk-line`, `--spk-muted`, `--spk-warn`, `--spk-bg` |
| `demo.html` | export- en importpaneel naast elkaar |
| `test.js` | `node test.js` (kern + Playwright, 49 controles) |

De apps in de privé-repo hebben een kopie van deze code. **Pas eerst dit bestand aan, en daarna de kopieën.**
