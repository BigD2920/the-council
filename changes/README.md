# Changelog-notities per PR

Elke PR schrijft haar changelogregels in een **eigen nieuw bestand** in deze map, in plaats van in `CHANGELOG.md`.
Zo raken PR's elkaar niet en hoeft niemand de claim `rules` te nemen alleen voor de changelog.

- Bestandsnaam: je branchnaam met `/` vervangen door `-`, bv. `changes/ai-chatgpt-fix-memory.md`.
- Inhoud: 1 kopregel en 1–5 opsommingstekens: wat verandert er voor de eigenaar, wat is getest, wat niet.
- Nooit een bestand van een andere PR wijzigen.
- Af en toe voegt een PR met `claim: rules` deze notities samen in `CHANGELOG.md` en verwijdert ze hier.
