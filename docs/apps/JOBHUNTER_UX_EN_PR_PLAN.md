# JobHunter: UX-ontwerp & PR-verdeling voor een professionele sollicitatie-app

**Status:** ontwerp- en taakverdelingsplan (aanvulling op [`JOBHUNTER_BOUWPLAN.md`](JOBHUNTER_BOUWPLAN.md)).
**Doel:** JobHunter laten aanvoelen als een moderne, snelle, betrouwbare sollicitatie-app — met de spreadsheet (tracker) volledig zichtbaar en beheerbaar vanuit de app.

> **Let op (publieke repo):** dit document bevat **geen** persoonsgegevens, bedrijfsnamen, vacaturelinks, privécode of e-mailadressen. Alle daadwerkelijke code-PR's worden gemaakt in de **privé-repo** `ai-software-studio` onder `apps/jobhunter/`. Zie issue #371 en `JOBHUNTER_BOUWPLAN.md` §2–§3 voor alle vaste regels.

---

## 1. Benchmark: wat succesvolle apps goed doen

| App | Sterk punt dat wij overnemen | Wat we **niet** overnemen |
|---|---|---|
| **Teal** | Match-score per vacature + snelle motivatiebrief-preview naast de vacature + heldere statuspipeline | Betaald abonnement / cloudlock-in |
| **Huntr** | Compacte kaarten + één detailpaneel (*drawer*) bij klikken + automatische opvolgdatum-indicator | Zware CRM-bureaucratie met te veel velden |
| **Simplify** | Eén-klik kopieerblokken per formulierveld + duidelijke CV-keuze per vacature | Automatisch invullen/versturen op externe sites (verboden in §3/§7) |
| **Linear** | Rustig, minimalistisch ontwerp, toetsenbordnavigatie (`↑`/`↓`, `Enter`, `Esc`), directe feedback zonder spinner-chaos | Overbodige teamfeatures |

**Onze ontwerpprincipes (verplicht):**
1. **Altijd 3 vacaturekaarten tegelijk zichtbaar** in de scrollbare lijst (desktop/tablet comfortabel, op gsm 1–2 kaarten met vlot scrollen en *scroll-snap*).
2. **Progressive disclosure:** de lijst is rustig (geen tekstmuur); klik/tik op een kaart opent het **detailpaneel** met alle info, de **voorbeeldbrief**, het **gekozen CV** en de **actieknoppen**.
3. **Eén duidelijke primaire knop:** **Laat AI solliciteren (concept klaarzetten)** — maakt altijd eerst een **concept** en vraagt een expliciete tik van de eigenaar (zie `JOBHUNTER_BOUWPLAN.md` §3, regels 1–3). **Versturen gebeurt pas na eigen controle.**
4. **Veilig & gratis:** geen automatische mailverzending, geen automatische invulling op externe sites, noodstop altijd gerespecteerd, €0 kosten.

---

## 2. Schermontwerp (van Excel/Sheets naar app)

### 2.1 Hoofdscherm: Compacte vacaturefeed (3 kaarten zichtbaar)
```
┌────────────────────────────────────────────────────────────────────┐
│  JobHunter                 [KPI: 16 open · 3 opvolgen · 4 actief]  │
│  [Zoek...]  [Alle] [Te bekijken] [Webformulier] [Wacht] [Gesprek]  │
│  Sorteren: [Beste match ▼]               [↻ Verversen]  [Noodstop] │
├──────────────────────────┬─────────────────────────────────────────┤
│  SCROLLBARE LIJST (3)    │  DETAILPANEEL (bij klik op kaart)       │
│  ┌────────────────────┐  │  Functietitel                           │
│  │● 92%  Functie A    │  │  Bedrijf · Regio · Bron · Datum         │
│  │  Bedrijf · Regio   │  │  Status: [Concept klaar]  CV: [Profiel] │
│  │  [Webformulier]    │  │  ─────────────────────────────────────  │
│  └────────────────────┘  │  Waarom dit past (korte bullets)        │
│  ┌────────────────────┐  │  Loon · Uren · Reistijd · Sluitingsdatum│
│  │● 85%  Functie B    │  │  ─────────────────────────────────────  │
│  │  Bedrijf · Regio   │  │  [Voorbeeldbrief bekijken]              │
│  │  [Klaar voor OK]   │  │  ┌───────────────────────────────────┐  │
│  └────────────────────┘  │  │ Geachte ...,                      │  │
│  ┌────────────────────┐  │  │ Korte, op maat gemaakte brief...  │  │
│  │● 78%  Functie C    │  │  └───────────────────────────────────┘  │
│  │  Bedrijf · Regio   │  │  [Laat AI solliciteren (concept)]       │
│  │  [Opvolgen +7d]    │  │  [Formulier openen] [Kopieer velden]    │
│  └────────────────────┘  │  [Afgewezen/Overslaan] [Verstuurd]      │
│  ↕ Scroll voor meer...   │                                         │
└──────────────────────────┴─────────────────────────────────────────┘
```

- **Op desktop (≥ 1024 px):** twee kolommen (links ~38% scrollbare feed met exact ~3 kaarten zichtbaar in de viewport; rechts ~62% detailpaneel).
- **Op gsm (360–430 px):** eerst de lijst, bij tikken schuift het detailpaneel als volledig scherm (*bottom sheet* / *slide-over*) open met een duidelijke `← Terug`-knop.

### 2.2 Wat elke kaart toont (max. 3 regels)
1. **Fit-score badge** (kleur + percentage, bijv. `92%`) + **functietitel**.
2. **Bedrijf** · **plaats/regio** · **leeftijd van de vacature**.
3. **Status-pil** (`Te bekijken`, `Concept klaar`, `Webformulier`, `Verstuurd`, `Opvolgen`, `Gesprek`, `Aandacht`, `Afgewezen`) + klein bronlabel (`Tracker` of `Gevonden`).

### 2.3 Wat de knop "Laat AI solliciteren" exact doet
Omdat de vaste regels in `JOBHUNTER_BOUWPLAN.md` §3 gelden:
1. Controleert **noodstop** (`uit`?), **kolomkoppen** en **dubbels**.
2. Toont eerst een **stap-voor-stap preview**: gekozen CV, ontvanger/kanaal, onderwerp, en de volledige **voorbeeldbrief** (bewerkbaar).
3. Pas na een **tweede expliciete bevestiging** ("Zet concept klaar") zet de app de rij op `bezig`, maakt het **Gmail-concept** (met exacte tekst en juist CV), en zet daarna `concept klaar`.
4. Bij een **webformulier** (geen mailadres): opent de compacte **kopieerhulp** (link, kopieerknoppen per veld, download juist CV, knop **Gedaan** / **Overslaan**).
5. De knop **verstuurt nooit zelf een mail** en vult nooit zelf een externe website in. Dubbele tik geeft nooit twee concepten.

---

## 3. PR-verdeling (9 kleine, onafhankelijke PR's in `ai-software-studio`)

Elke AI pakt één PR-blok tegelijk, maakt een eigen branch in `ai-software-studio` (`ai/<naam>/jobhunter-<stap>`), en zet in issue #371 `bezig: <naam>, PR <nr>`. Geen PR merget zichzelf; de eigenaar merget.

| PR | Koppelstap in #371 | Scope (kort & afgebakend) | Afhankelijkheid | Beste rol |
|---|---|---|---|---|
| **JH-1** | Stap 1 | **Uniforme criteria:** profiel, filters, app-teksten en scanprompts gelijktrekken + tests voor 2 grensgevallen. | Stap 0 gemerged | Code-AI |
| **JH-2** | Stap 2 | **Pure leeslaag `tracker.js` + Node-tests:** rijen parsen, statusvolgorde (§4), dubbels herkennen, formule-escape, noodstop-checks, idempotente pre-write guards. | — (kan parallel met JH-1) | Code-AI / Tester |
| **JH-3** | Stap 3a | **3-kaarten feed & filterbalk (alleen lezen):** scrollbare lijst (3 kaarten zichtbaar in viewport, `scroll-snap`), zoekbalk, status-chips, sorteren op fit-score/datum, mobiel responsive (360/390/1440 px). | JH-2 | UI/UX-AI |
| **JH-4** | Stap 3b | **Detailpaneel & voorbeeldbrief-preview (alleen lezen):** klik op kaart opent detailpaneel/drawer met fit-uitleg, CV-badge, voorbeeldbrief, dubbele-vacaturelabel en week-KPI's. | JH-3 | UI/UX-AI |
| **JH-5** | Stap 4 | **Echt lezen aanzetten (alleen Claude):** leesrecht op spreadsheets/Drive, artifact bijwerken, aantallen vergelijken met de tracker, terugweg noteren. | JH-4 | Claude |
| **JH-6** | Stap 5a | **Veilig schrijven + bevestigingsflow:** implementeer de 7 schrijfregels uit `JOBHUNTER_BOUWPLAN.md` §4 (koppen checken, noodstop, unieke match ID+bedrijf+soort, pre-write re-read, losse cellen, verify-read, logboek) met unit-tests. | JH-2, JH-5 | Code-AI |
| **JH-7** | Stap 5b | **Knop "Laat AI solliciteren (concept)" + statusknoppen:** preview → bewerk → bevestig → `bezig` → concept klaar (met dubbelklik-bescherming en fout-terugzetting), plus `Afwijzen`, `Verstuurd`, `Antwoord gekregen`, `Ongedaan maken`. | JH-6 | Fullstack-AI |
| **JH-8** | Stap 6 & 7 | **Webformulier-modus + "Naar tracker" + opvolgmeldingen:** 1-hand mobiele kopieerhulp (`Open formulier`, kopieer per veld, download CV, `Gedaan`/`Overslaan`), knop `Naar tracker` met dubbelcheck, en opvolgteller (+7d). | JH-7 | UI/UX-AI |
| **JH-9** | Stap 8 | **Echt schrijven aanzetten + eindtest (alleen Claude + eigenaar):** schrijfrecht (geen mail-verzendrecht), backup maken, één echte proef doorlopen, documenteren dat de spreadsheet niet meer nodig is. | JH-8 | Claude + eigenaar |

---

## 4. Acceptatiecriteria (definitie van "professioneel")

Elke UI-PR (JH-3, JH-4, JH-7, JH-8) slaagt pas als:
- [ ] **Exact ~3 vacaturekaarten** direct leesbaar in de desktop-viewport zonder scrollen; vloeiend scrollbaar door de rest.
- [ ] **Klik op kaart** opent meteen meer info + voorbeeldbrief + gekozen CV + duidelijke knoppen.
- [ ] **Toetsenbordnavigatie** werkt (`↑`/`↓` door kaarten, `Enter` opent detail, `Esc` sluit detail/modal).
- [ ] **Lege, fout- en laadstaten** zijn netjes in het Nederlands (ook als de tracker niet bereikbaar is).
- [ ] **Noodstop zichtbaar & hard afgedwongen:** bij alles behalve exact `uit` zijn schrijvende knoppen uitgeschakeld met uitleg.
- [ ] **Geen horizontale scroll** op 360 px, 390 px en 1440 px, en **0 consolefouten**.
- [ ] **Alle tests groen** met verzonnen data (geen echte namen, bedrijven of mails in tests).
