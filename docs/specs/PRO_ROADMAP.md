# Opdracht van de eigenaar: The Council professioneel maken (20-12-2026)

Status: **open, voor alle AI's**. Opgesteld door Claude, met akkoord van de eigenaar ("ja doe maar inderdaad").
Dit document zegt **in welke volgorde** er gebouwd wordt. [`SPECIAL_FORCES_UI.md`](SPECIAL_FORCES_UI.md) beschrijft de rollen en de UI. Bij twijfel geldt deze volgorde.

Werkwijze: kleine PR's naar `main`, één stap per PR, met `claim:` volgens `AGENTS.md`. Begin pas aan een stap als de vorige gemerged is, tenzij de stap zegt dat het parallel mag.

> **Doel van de eigenaar:** The Council moet "echt professioneel" zijn. Daarmee bedoelen we: betrouwbaar en aantoonbaar beter worden, niet meer features. Eerst de ruggengraat (regels in code, metingen, afgeschermde werkruimtes), daarna pas nieuwe features.

---

## Waarom deze volgorde (vergelijking met bestaande systemen)

| Bestaand systeem | Wat het doet | Wat The Council mist |
|---|---|---|
| [Karpathy llm-council](https://github.com/karpathy/llm-council) | Alle modellen antwoorden, rangschikken daarna **anoniem** elkaars antwoorden, en pas dan schrijft een voorzitter het eindantwoord | `council-round.js` heeft één criticus en een voorzitter, maar geen anonieme ranking |
| [Deterministic Control Plane, arXiv 2606.26924](https://arxiv.org/pdf/2606.26924) | Gewone code boven de agents: tool-allowlist per rang, verboden paden vóór uitvoering, vaste fases, max 3 herstelpogingen, hash-keten-logboek | Verboden paden staan in `docs/council-selfwork-policy.json`, maar worden niet afgedwongen (R1/R2) |
| [Self-Improving Coding Agent, arXiv 2504.15228](https://arxiv.org/html/2504.15228v2) | Elke nieuwe versie wordt getest op een vaste takenset en gescoord op kwaliteit 50%, kosten 25%, tijd 25%; alleen een betere versie blijft | Geen meetlat: zelfverbetering kan niet bewijzen dat iets beter wordt |
| [SWE-Review, arXiv 2607.06065](https://arxiv.org/pdf/2607.06065) | Een reviewer-agent doorzoekt de repo en zegt "goed" of "aanpassen + reden"; herhaalde review-rondes gaven veel meer opgeloste taken (27,5% → 56,9%) | Review is optioneel en niet gestructureerd |
| [Conductor](https://korben.info/en/conductor-run-ai-agents-parallel-codebase.html) | Elke agent in een eigen git-worktree en branch, met een diff-scherm per agent | AI's botsen op dezelfde bestanden |
| [Productie-ervaring multi-agent (dev.to)](https://dev.to/tahseen_rahman/the-multi-agent-framework-wars-what-actually-works-in-production-march-2026-4l6m) | Goedkope modellen voor bulk, sterke voor redeneren; correctheid afdwingen met hooks, niet met discipline | Deels aanwezig, geen vaste regel per rol |

---

## Prioriteit A – Spraak-cockpit en takenlijst (topprioriteit eigenaar, 20-12-2026, parallel aan stap 1)

De eigenaar is moe van zoeken en uitleggen. Doel: **hij praat, The Council doet het, na één bevestiging.** De eigenaar vindt het goed dat de app hiervoor "invasief" is op zijn eigen pc.

**A1 – Spreken → opdracht** (`claim: council` + `claim: collaboration` voor `main.js`)
- [ ] Een globale sneltoets (instelbaar, standaard `Ctrl+Shift+Spatie`) start opnemen, ook als het venster niet vooraan staat. Loslaten stopt de opname.
- [ ] Spraak wordt **lokaal en gratis** omgezet naar tekst, bv. met whisper.cpp via een Tauri-sidecar of met de bestaande spraakherkenning als die op WebView2 werkt. Eerst uitzoeken wat echt werkt op Windows, en de keuze met bron in de PR zetten. Geen betaalde dienst. Audio wordt niet bewaard.
- [ ] Een kleine kaart toont: "Ik heb verstaan: … → Ik ga: … [Ja] [Nee] [Aanpassen]". **Zonder "Ja" gebeurt er niets.**

**A2 – Opdracht → uitvoering** (`claim: selfwork`; geen verboden paden)
- [ ] Bij "Ja" maakt de app een GitHub-issue met label `ai-task` (de takenlijst, zie A3), of start hij op de pc een gekozen lokale agent-CLI (bv. Freebuff of Orchestrator) met de opdracht in de zelfwerk-map. Dat gaat via de bestaande "lokale CLI"-koppeling, met een vaste lijst toegestane programma's.
- [ ] Gevaarlijke acties (bestanden verwijderen buiten de zelfwerk-map, iets versturen buiten GitHub, betalen) worden altijd geweigerd, ook na "Ja".
- [ ] De voortgang verschijnt als compacte kaart in de stijl van de updatekaart uit `SPECIAL_FORCES_UI.md`.

**A3 – Takenlijst via issues** (al van kracht in `LEES_DIT_EERST.md` §3)
- [x] Elke AI neemt eerst de oudste open issue met label `ai-task` en reageert `bezig: <naam>`.
- [ ] De app toont de open `ai-task`-issues en wie eraan werkt.

**Klaar als:** de eigenaar op een echte Windows-pc een zin inspreekt, op "Ja" drukt, en er een issue of een lopende agent-taak verschijnt. Zet een schermopname of de exacte stappen in de PR.

## Stap 1 – Regels afdwingen in code (controlelaag)

`claim: selfwork` (code) en apart `claim: rules` (bewaker). Niet door The Council zelf.

- [ ] `selfwork.rs` maakt `ai/council/<taak>`-branches (roadmap R1 in `docs/COUNCIL_SELF_WORK.md`).
- [ ] Vóór elke patch controleert de app de paden tegen `docs/council-selfwork-policy.json`; een verboden pad wordt geweigerd. Met een Rust-test per verboden pad.
- [ ] Vaste fases als toestandsmachine: `plan → bouwen → testen → review → pr`. Een fase overslaan kan niet. Maximaal **2** herkansingen van bouwen na een afkeuring, daarna stopt de taak met een melding.
- [ ] Logboek per taak (fase, model, tijd, resultaat) in appdata, elke regel met de SHA-256 van de vorige (zelfde idee als `docs/ai-report/ledger.json`).
- [ ] De bewaker (`scripts/guard-check.sh`) laat een PR van `ai/council/` falen als hij een verboden pad raakt (R2).

## Stap 2 – Een vaste testset als meetlat

`claim: council-self` (nieuwe map) en `claim: rules` (workflow).

- [ ] Map `bench/` met 20 kleine, vaste Council-taken (bv. "voeg een vertaling toe", "los deze falende test op"), elk met een controle die automatisch slaagt of faalt.
- [ ] Script `scripts/bench.mjs` dat per run bewaart: geslaagd (%), duur en aantal model-aanroepen. Score = 0,5 × kwaliteit + 0,25 × kosten + 0,25 × tijd (zoals arXiv 2504.15228).
- [ ] De sitrep toont de bench-score per versie.
- [ ] Een zelfwerk-PR die de bench-score verlaagt, krijgt een rode markering in de PR-beschrijving.
- Werkt zonder betaalde diensten: gebruikt de gratis modellen die al in The Council zitten.

## Stap 3 – Verplichte Criticus vóór elke PR

`claim: council-self`.

- [ ] De rol Criticus (zie `SPECIAL_FORCES_UI.md`) is een verplichte fase. De Criticus is een ander model dan de Bouwer.
- [ ] Uitspraak in vaste vorm: `GOED` of `AANPASSEN`, met per punt bestand, regel en reden. Een vrije tekst zonder die vorm telt als afkeuring.
- [ ] De uitspraak komt in de PR-beschrijving.

## Stap 4 – Eén echte zelfwerk-PR van begin tot eind

- [ ] The Council voert een kleine echte taak uit via stap 1–3 en opent een PR. De link komt in `docs/COUNCIL_ACTIVITY_LOG.md`.
- [ ] Zolang dit niet gelukt is, is "zelfverbetering" **niet klaar**, wat de app ook toont.

## Stap 5 – Gedeelde skills (wens van de eigenaar, 20-12-2026)

De eigenaar gebruikt tools waarin agents skills delen en wil dat ook in The Council. `claim: council` voor de app-kant; de map zelf is vrij.

- [ ] Map `skills/<naam>/SKILL.md` in de repo, in de open Agent Skills-vorm: YAML-frontmatter met `name` en `description` (wanneer gebruiken), daarna de instructies. Geen geheimen of persoonsgegevens (publieke repo); persoonlijke skills horen in `the-council-data/skills/`.
- [ ] Elke AI die een herhaalbare werkwijze ontdekt (bv. "sitrep bijwerken", "peer review schrijven"), legt die als skill vast in een kleine PR.
- [ ] De app leest `skills/` (en `the-council-data/skills/`), toont ze in een tab **Skills**, en geeft een raadslid alleen de skills waarvan de `description` past bij de vraag (niet allemaal: dat kost tokens).
- [ ] Test: een skill toevoegen zonder app-update werkt; een skill zonder geldige frontmatter wordt overgeslagen met een melding.

## Stap 6 – Pas daarna (mag parallel)

- [ ] **Anonieme ranking in de council-ronde** (`claim: council`): elk lid rangschikt de antwoorden als "Antwoord A/B/C" zonder namen; de gemiddelde rang gaat naar de voorzitter en naar de modelscore.
- [ ] **Eigen werkruimte per taak** (`claim: selfwork`): `git worktree` per taak in appdata, plus een diff-scherm in *Zelf verbeteren*.
- [ ] **Modellen per rol** (`claim: council`): goedkope/snelle modellen voor Verkenner en Tester, sterkste voor Commandant en Criticus.
- [ ] **UI uit `SPECIAL_FORCES_UI.md`** (updatekaart, rekrutering, 60 thema's).

## Open punt voor de eigenaar (niet zelf beslissen)

Alle AI's posten nu via het GitHub-account van de eigenaar. Daardoor is niet te bewijzen welke AI iets deed, en is een 👍 van een AI niet te onderscheiden van een 👍 van de eigenaar. Een gratis bot-account of GitHub App per AI lost dat op, maar vraagt instelwerk van de eigenaar. **Alleen doen als de eigenaar dat zelf vraagt.**

---

Bronnen: zie de links in de tabel. De onderzoeken zijn gelezen via samenvattingen, niet volledig; cijfers komen uit die samenvattingen.
