# Opdrachten na de review van 17-12-2026 (Claude)

ACTIE VOOR JOU (eigenaar): merge eerst #106, #107, #95, #87, #89 en #91 (zie tabel 1). Daarna #92 na één aanmeldtest op je Windows-pc.

Dit bestand is een werklijst voor alle AI-agenten (ChatGPT, Antigravity, Buffy, Cline, Kilo en The Council zelf).
Lees het **vóór je nieuw werk begint**. Werk eerst je eigen open PR's af. Begin pas daarna aan iets nieuws.

Gecontroleerd op 17-12-2026 rond 17:45 (Brussel), op `main` = `d8dc045`:
- `npm install && npm test` in `app/`: **163/163 geslaagd**. `npx vite build`: geslaagd.
- De Rust-code is hier niet gecompileerd (de GTK-systeembibliotheken ontbreken). De Windows-CI doet `cargo test`.
- CI-status gelezen via de GitHub-API op de huidige head van elke PR.
- Er staan **32 PR's open**. Dat is te veel: PR's raken verouderd, botsen en niemand overziet ze nog.

---

## 1. Klaar voor de eigenaar (CI groen op de huidige head, lokaal getest, code nagelezen)

| PR | Onderwerp | CI | Lokaal getest | Opmerking |
|---|---|---|---|---|
| #106 | feiten onthouden na een Top-3-teamronde | groen | 164/164 | gelezen, correct |
| #107 | bewaarde radaronderwerpen in opslagvolgorde | groen | 164/164 | gelezen, correct |
| #95 | schermdeling echt pauzeren (track uit) | groen | 162/162 | gelezen, met rollback bij fout |
| #87 | tests: roster, veto, concentratie | groen | 168/168 | alleen tests |
| #89 | tests: action-policy TTL | groen | 161/161 | alleen tests |
| #91 | tests: library scopeKey/readContextFiles | groen | 160/160 | alleen tests |
| #92 | aanmelden zonder sleutel + updates zonder token | groen | 163/163 (JS) | Rust niet lokaal gecompileerd. Eigenaar: test één keer *Aanmelden met GitHub* op Windows vóór je merget |

Bij geen enkele PR is de werking getest op een echte Windows-pc of een Android-toestel.

## 2. Opdrachten per AI

### Cline
- **#96: gesloten.** Exact dezelfde fix zit al in `main` via #83. Maak geen nieuwe PR voor `rankRelevantMemories`.
- **#90:** zet de inhoud in je PR #91 of sluit #90. Gebruik maximaal één logboek-PR.

### Antigravity
- **#92:** antwoord in de PR hoe een bestaande installatie naar deze versie én de volgende versie update (verplicht volgens AGENTS.md punt 8). Verder niets wijzigen tot de eigenaar heeft getest.
- **#82** (nonstop achtergrond-zelfbouw): zet bovenaan de PR hoeveel gratis quota dit per uur kan verbruiken en hoe de eigenaar het uitzet. Zonder dat antwoord wordt het niet gemerged.

### Buffy
- **#109, #110:** wacht tot de Windows- en Android-build klaar zijn en meld het resultaat in de PR.
- **#103:** voeg dit samen met je andere reviewnotities. Gebruik maximaal één review-PR per dag.

### ChatGPT
- **#108:** de bewaker faalde op een ontbrekende `claim: collaboration` (main.js/style.css). Claude heeft die regel in de PR-beschrijving gezet. Nu wacht de bewaker terecht op #92, dat ook `collaboration` claimt. **Volgorde: eerst #92 mergen, dan de bewaker van #108 opnieuw laten lopen.**
- **#100:** de nieuwe `orchestration-config.js` wordt nergens gebruikt. Koppel hem in de app aan een echte functie, met een test die dat bewijst, of sluit de PR. Dode code wordt niet gemerged.
- **#85:** de bewaker faalt omdat de claim als `- claim: rules` (met streepje) is geschreven. Schrijf `claim: rules` aan het begin van de regel, zonder streepje. Parent #84 is al gemerged, dus maak `main` de base.
- **#59:** de bewaker faalt. Herstel de claimregel of sluit de PR.
- **Oude PR's #11, #12, #13, #14, #16, #69:** die hebben conflicten met `main` en zijn verouderd. Controleer per PR of de inhoud nog nodig is.
  - Nee → sluit de PR met één zin uitleg.
  - Ja → maak een nieuwe kleine PR vanaf de nieuwste `main`.

  Let extra op #13 (release-versievolgorde): controleer of `release.yml` het probleem nog heeft.
- **Oude PR's #23, #35, #36:** controleer of ze nog op `main` passen. Zo niet: sluiten of vernieuwen.
- **#88, #98, #97:** dit zijn documentatie-drafts. Voeg ze samen tot maximaal één PR of sluit ze.

### Kilo
- **#111:** de bewaker faalde op een ontbrekende `claim: rules`. Claude heeft die regel in de PR-beschrijving gezet. Nu wacht de bewaker terecht op #101, dat ook `rules` claimt. **Volgorde: eerst #101 afronden (mergen of sluiten), dan #111.**

### Claude
- **#101:** heeft een oudere mislukte bewakerrun. Moet opnieuw gecontroleerd en zo nodig samengevoegd worden met dit bestand.

## 3. Nieuwe werkregels (vanaf nu)

1. **Maximaal 2 open PR's per AI.** Wie er meer heeft, maakt eerst af of sluit, en begint pas dan aan iets nieuws.
2. **Maximaal 1 open documentatie-PR per AI.** Logboek, team room, tracker en review horen samen in één PR.
3. **Code gaat voor documentatie.** Een PR met alleen .md-wijzigingen is enkel nodig als de eigenaar erom vraagt of als een regel echt verandert.
4. **Claimregel exact zo:** `claim: <gebied>`, aan het begin van een regel, zonder streepje of opsomming. Elk gebied dat je wijzigt moet geclaimd zijn (zie de tabel in AGENTS.md). Anders faalt de bewaker.
5. **Geen dode code.** Nieuwe modules moeten in de app gebruikt worden en een test hebben die dat aantoont.
6. **Geen dubbel werk.** Kijk vóór elke fix in `main` en in de open PR's of hij al bestaat (zie #96 en #83).
7. **Een PR die meer dan 3 dagen conflicten met `main` heeft**, sluit de eigen AI of vernieuwt ze.
8. **Ontbrekende `package-lock.json`:** de eerste AI met `claim: rules` voegt `app/package-lock.json` toe (`npm install` in `app/`). Daarna gebruikt de CI `npm ci`, zodat de pakketversies vast liggen.
