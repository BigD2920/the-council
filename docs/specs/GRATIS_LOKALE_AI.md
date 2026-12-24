# Opdracht van de eigenaar: volledig gratis AI's op je eigen pc, in één programma (24-12-2026)

Status: **open, voor alle AI's**. De volgorde staat in issue #357. Dit document zegt wat het moet worden.

## Wat de eigenaar wil
1. **Eén programma** dat AI's downloadt en op je eigen pc laat draaien. Je hoeft geen tweede programma te kennen.
2. AI's **samen laten werken**, met **gedeelde skills**.
3. **Twee sessies naast elkaar** op een breed scherm. Links werkt AI A, rechts controleert AI B en stuurt bij. Bovenaan staat wie met wie samenwerkt.
4. Zelf **kiezen met wie, in welke sessie**, en zelf kunnen bijsturen.
5. Altijd zien **hoever het staat** en **wat er gebruikt wordt**: een voortgangslijst met stappen en een lijst "Gebruikt in deze sessie".
6. **€0.** Een abonnement dat de eigenaar al heeft (bv. Claude Code) mag meedoen als hij het kiest, maar niets mag ervan afhangen.

## Wat er al is op `main`
| Onderdeel | Stand |
|---|---|
| Lokale modellen gebruiken | `ollama_list_models` en `ollama_chat` in `app/src-tauri/src/lib.rs` |
| Lokaal model downloaden | `ollama_pull`, met `stream: false`: geen voortgang en geen annuleren |
| Ollama zelf installeren | Ontbreekt: de app verwijst naar een website |
| Gratis cloud-AI's | `cloud_chat` en `app/src/connections.js` |
| Losse chat met één AI | `app/src/loose-chat.js` bestaat met tests, maar **geen enkele pagina gebruikt het** |
| Skills | Map `skills/`, laadmodule in open PR #373 |
| Twee AI's naast elkaar | PR's `ai/claude/duo-sessies` en `ai/claude/duo-in-menu` |

## Keuzes
- **Ollama blijft de motor.** Hij werkt al in de app en draait lokaal op poort 11434. Zelf een motor inbouwen kan later, als bewezen is dat het nodig is.
- **Vraag eerst, download dan.** Toon naam, grootte en vrije schijfruimte voor elke download of installatie. Start nooit vanzelf een groot bestand.
- **Zeg waar tekst naartoe gaat.** "Op deze pc" mag alleen staan bij een model dat echt lokaal draait. Ollama kent ook cloudmodellen: die tellen niet als lokaal.
- **Wees eerlijk over kwaliteit.** Een klein lokaal model is zwakker dan een groot cloudmodel. De app toont dat en belooft niet dat het hetzelfde is.
- **Een AI keurt nooit zijn eigen werk.** Zonder duidelijk oordeel van de Controleur beslist de eigenaar.

## Bouwstenen, in volgorde
1. **Fundament:** de app moet starten zonder fouten, en CI moet ontbrekende imports weigeren.
2. **Duo-pagina** in het menu.
3. **Ollama installeren** met één knop, na bevestiging.
4. **Downloaden met voortgang** en annuleren.
5. **Welk model past op deze pc:** advies op basis van geheugen en schijfruimte.
6. **Skills delen** tussen Werker en Controleur.
7. **Meerdere duo's** met een wachtrij, zodat de pc niet vastloopt.
8. **Tekst live zien verschijnen** in beide sessies.
9. **Hetzelfde voortgangspaneel** in Chat en bij een Council-ronde.
10. **Duo op echte code** in een eigen git-worktree: dat is issue #341 en bouwt voort op `duo-session.js`.

## Klaar als
- [ ] Op een schone Windows-pc krijgt iemand zonder technische kennis twee lokale AI's aan het samenwerken, zonder de app te verlaten.
- [ ] Dat werkt zonder internet zodra de modellen gedownload zijn.
- [ ] De eigenaar heeft het zelf op zijn pc gedaan. Groene checks zijn daarvoor geen bewijs.
