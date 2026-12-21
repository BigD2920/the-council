# Vervolgplan The Council — 2026-12-20

Dit plan bundelt de 12 vervolgideeën uit de review van 2026-12-20, gerangschikt op waarde.
Elk idee heeft een eigen GitHub-issue met doel, eerste stap en acceptatiecriteria.
Alleen de eigenaar merget. Volg altijd `AGENTS.md` en `AI_COLLABORATION_PROTOCOL.md`.

## Rangschikking

| Rang | Idee | Grootte | Issue | Status | Hangt af van |
|---|---|---|---|---|---|
| 1 | Acceptatietest-ronde op echte Windows-pc en Android-telefoon | M | #197 | nieuw | — |
| 2 | Orchestrator: alle AI's samen één antwoord, review en stemming | L | #200 | nieuw | 1, 3 |
| 3 | AI-samenwerking betrouwbaar maken (claims, guard, sitrep) | S | #198 | gestart | — |
| 4 | Update-veiligheid afmaken (e2e-test, rollback) | M | #199 | nieuw | PR #194 |
| 5 | Versleutelde database, bewaartermijn en privacy-export | M | #201 | nieuw | — |
| 6 | Volledige tekstzoekfunctie en beheer van het gesprekslog | M | #196 | nieuw | stem af met 5 |
| 7 | Live model-observatorium en automatische stoeladviezen | M | #195 | nieuw | — |
| 8 | Veilige computer-acties met goedkeuringspoort | L | #203 | nieuw | 1, 4, 5 |
| 9 | Zelfverbeterlus in de app | L | #204 | nieuw | 2, 8 |
| 10 | Verkoopbaar maken (onboarding, licentie, documentatie) | M | #202 | nieuw | 1, 3, PR #193 |
| 11 | Grote bestanden splitsen | M | #206 | nieuw | coördinatie met open PR's |
| 12 | Spraak en scherm delen echt testen en afmaken | M | #205 | nieuw | 1 |

## Wat al is gestart (2026-12-20)

- **Idee 3:** de onterechte `claim: rules` in PR #188 is verwijderd. Die PR wijzigt geen beschermd gebied; daardoor werd de Samenwerkingsbewaker groen en staat de PR op `clean`.
- Alle 12 ideeën zijn als GitHub-issue vastgelegd (zie de tabel).

## Volgorde van werken

1. **Nu:** idee 3 afmaken (CHANGELOG-claim ontlasten en sitrep bijwerken) en idee 1 starten (testlijst op echte apparaten).
2. **Daarna:** idee 4 en 5, samen met het testen van PR #192, #193 en #194.
3. **Daarna:** idee 2 (Orchestrator) en 7 (observatorium).
4. **Als de basis staat:** idee 8, 9, 10 en 12.
5. **Doorlopend:** idee 6 en 11, één kleine PR per keer.

## Regels

- Eén taak per PR, eigen branch `ai/<naam>/<taak>`, claim alleen beschermde gebieden die je echt wijzigt.
- Alleen gratis providers of lokale modellen; €0-budget blijft de standaard.
- Nooit persoonlijke gegevens in deze publieke repo.
- Geen merge zonder groene checks en review; alleen de eigenaar merget.
- Een groene build bewijst geen runtime-werking op Windows of Android.
