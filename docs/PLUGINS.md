# Plugins in The Council

The Council gebruikt **declaratieve plugins**: een plugin is data (`plugin.json`) plus optioneel een prompt, geen uitvoerbare code. Daardoor kan een plugin de app niet overnemen, geen sleutels lezen en is er geen betaalde dienst of rebuild nodig.

## Nu ondersteund

| Soort (`kind`) | Wat het doet | Verplichte velden |
|---|---|---|
| `prompt` | Eén of meer herbruikbare prompts/acties met `{{variabelen}}` (zoals een skill). | `actions` met per actie `id`, `title`, `prompt` |
| `importer` | Geeft aan welk bestandsformaat een importeerder aankan (bijv. `csv`). | `format`, `extensions` |
| `workflow` | Voegt een bloktype toe aan de werkstromen (naam, label, icoon). | `blockType.id` |

`tool` (MCP-client voor externe tools) is nog niet toegestaan in dit schema; dat volgt als aparte, expliciet goedgekeurde laag met per-aanroep-toestemming.

## Een plugin maken

1. Maak een map `plugins/<id>/` met daarin `plugin.json`. De mapnaam is gelijk aan `id`.
2. Kies een `id` van 2–40 tekens (kleine letters, cijfers, streepjes) en een semver-`version`.
3. Zet `kind`, `name`, `description` en eventueel `permissions`.
4. Draai `node scripts/plugins-check.mjs` (en `npm test` in `app/`).

Voorbeeld: [`plugins/voorbeeld-samenvatter/plugin.json`](../plugins/voorbeeld-samenvatter/plugin.json).

```json
{
  "id": "mijn-plugin",
  "name": "Mijn plugin",
  "version": "0.1.0",
  "description": "Korte uitleg in het Nederlands.",
  "kind": "prompt",
  "permissions": [],
  "actions": [
    {
      "id": "doe-iets",
      "title": "Doe iets",
      "prompt": "Doe iets met:\n{{tekst}}"
    }
  ]
}
```

## Permissies

Plugins declareren hooguit wat ze nodig hebben uit: `net`, `files`, `clipboard`, `screenshots`. Een plugin die permissies vraagt, moet door de eigenaar per plugin worden aangezet; `pluginMay(registry, id, permissie)` geeft alleen `true` voor een **ingeschakelde** plugin die de permissie expliciet noemt. Onbekende of dubbele permissies maken het manifest ongeldig.

## Veiligheidsregels

- Geen `eval`, geen scripts in een plugin, geen geheimen of persoonlijke gegevens in `plugin.json` (het bestand is openbaar in de repo).
- Plugins wijzigen nooit zelf iets aan de app; de UI toont alleen acties van ingeschakelde plugins.
- Een plugin die bestanden of het scherm wil lezen, valt onder dezelfde toestemmingsregels als de rest van de app.
- `scripts/plugins-check.mjs` draait mee in de workflow `scripts-tests.yml`.

## Code

- Pure validator en register: `app/src/plugin-registry.js`.
- Tests: `app/tests/plugin-registry.test.js`.
- CLI-controle: `scripts/plugins-check.mjs`.
