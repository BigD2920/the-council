# Bouwplan JobHunter: de hele werkstroom in één programma

**Voor:** elke AI die aan JobHunter bouwt. **Opdracht van de eigenaar:** 23-12-2026. **Status:** nog niets van dit plan is gebouwd.
**Taak nemen:** in de issue "JobHunter: hele werkstroom in één programma". Je vindt ze via issue #357, onder "Ook de andere apps".

## 1. Doel

Vandaag loopt solliciteren via twee systemen die niets van elkaar weten: de app JobHunter en een aparte tracker (een spreadsheet). De eigenaar wil alles in JobHunter doen:

1. vacature vinden
2. voorstel nalezen en goedkeuren
3. versturen, of een webformulier vlot invullen
4. antwoord en opvolging bijhouden
5. zien hoe het deze week gaat

**Klaar betekent:** de eigenaar hoeft de spreadsheet niet meer te openen, en geen enkele sollicitatie of vacature is verloren gegaan.

## 2. Waar je werkt

| Wat | Waar |
|---|---|
| Dit plan en de taak | Deze repo (openbaar) |
| De code van JobHunter | Privé-repo `ai-software-studio`, map `apps/jobhunter` |
| Kolommen, statussen, criteria en andere privégegevens | Privé-repo, reactie "Privébijlage" onder issue #29 |

- **Geen toegang tot de privé-repo?** Stop en schrijf: `ACTIE VOOR JOU: geef <AI> toegang tot ai-software-studio`. Raad niet wat erin staat en bouw geen vervanging in deze repo.
- Maak je branch en PR **in de privé-repo**. Volg daar `AGENTS.md`.
- Zet **niets** uit de privé-repo hier: geen code, namen, bedrijven, vacatures, bedragen, plaatsen, mailadressen of links naar bestanden van de eigenaar. Dat geldt ook voor reacties op issues.
- The Council en JobHunter blijven aparte apps. Bouw geen koppeling tussen de twee.

## 3. Vaste regels

1. **De app verstuurt zelf geen mail.** Goedkeuren maakt een concept in de mailbox; de eigenaar drukt op Verzenden. Zie keuze A in §8.
2. **Alleen een tik van de eigenaar keurt goed.** Geen AI, scan of automatische stap zet een goedkeuring.
3. **Noodstop.** Staat de noodstop in de tracker op iets anders dan exact de waarde "uit", of is hij onleesbaar? Dan zijn alle knoppen die schrijven of concepten maken uitgeschakeld.
4. **Nooit verwijderen.** Geen rijen, vacatures, mails of bestanden. Alleen een status wijzigen.
5. **Bestaande gegevens blijven werken.** Hernoem geen databasepaden en maak geen nieuw artifact voor de app. Versienummers gaan nooit omlaag.
6. **Geplande scans blijven uit** tot de eigenaar vraagt ze aan te zetten.
7. **Alles is gratis.** Geen betaalde dienst, geen account of sleutel die de eigenaar moet maken.
8. **Tests gebruiken verzonnen gegevens.**
9. **Een AI merget nooit zelf** en schrijft altijd op wat niet getest is.

## 4. Ontwerp

- **De tracker is de enige lijst van sollicitaties.** De eigen database van JobHunter blijft bestaan als lijst van *gevonden vacatures*. Een vacature gaat pas naar de tracker als de eigenaar daarop tikt.
- **Geen kopie.** Rijen uit de tracker blijven in het geheugen van de app en worden niet in de database gezet. Zo kunnen er geen twee waarheden ontstaan.
- **Leeslaag apart.** Een nieuw bestand `tracker.js` bevat alleen pure functies: rijen omzetten, status bepalen, dubbels zoeken en controles vóór het schrijven. Het raakt het scherm en het netwerk niet aan, zodat je het met Node kan testen.
- **Verversen** bij het openen, bij een tik op de knop en na elke schrijfactie. Niet op een timer.
- **Kan de tracker niet gelezen worden?** Dan werkt JobHunter verder zoals nu en toont het één duidelijke melding.

### Status bepalen

Gebruik deze volgorde. De eerste die past, wint.

1. Een eindstatus in de lijst met sollicitaties (afgewezen, afgehaakt, aangenomen en dergelijke).
2. De tekst in de kolom "verstuurd op" (datum, zelf in te vullen, niet verstuurd, vervallen, concept klaar, bezig).
3. De gewone status.
4. Onbekende tekst: toon de rij onder **Aandacht**, met de letterlijke tekst. Gok nooit.

### Veilig schrijven

Een eerdere fout: rijen werden overschreven omdat een AI het rijnummer uit het ID berekende. Daarom bij **elke** schrijfactie:

1. Controleer de kolomkoppen. Wijken ze af, dan wordt de app alleen-lezen en staat er een melding.
2. Lees de noodstop opnieuw.
3. Zoek de rij op ID **en** bedrijf **en** soort. Eén ID kan meerdere rijen hebben (sollicitatie, opvolgmail, antwoord). Vind je geen of meer dan één rij, stop dan.
4. Lees de rij opnieuw, vlak voor je schrijft. Is ze intussen veranderd, stop dan en toon de nieuwe stand.
5. Schrijf losse cellen, nooit een hele rij of een heel blad.
6. Lees terug en vergelijk.
7. Schrijf één regel in het logboek van de tracker, ook als het mislukt.

Let ook op:

- Rijen komen terug als tekst, en lege cellen achteraan ontbreken.
- "Toevoegen onderaan" komt verkeerd uit, omdat lege rijen al selectievakjes bevatten. Zoek zelf de eerste rij zonder ID en zonder bedrijf.
- Een nieuw ID is het hoogste ID uit beide lijsten plus 1.
- Tekst die begint met `=`, `+`, `-` of `@` kan als formule gelezen worden. Maak die onschadelijk.
- Een andere AI kan met dezelfde rij bezig zijn. Respecteer de markering "bezig" en zet er zelf ook een voor je een concept maakt.

## 5. Stappen

Neem ze op volgorde, één stap per PR. Zet eerst `bezig: <naam>, stap <nr>` onder de taak. Een stap is pas af als de vorige gemerged is, tenzij er iets anders staat.

### Stap 0: JobHunter 0.4.0 op `main` (eigenaar)
PR 13 in de privé-repo moet eerst gemerged zijn. Begin niet aan stap 1 zolang dat niet zo is.

### Stap 1: zelfde criteria overal
1. Neem de criteria uit de privébijlage.
2. Pas ze aan in het profiel, de filters, de teksten in de app, de instructies en de scanprompts. Zoek ook naar de oude waarde in tekst.
3. Bouw `index.html` opnieuw.

**Klaar als:** de twee grensgevallen uit de privébijlage een test hebben (één blijft zichtbaar, één niet), en de oude waarde nergens meer staat.

### Stap 2: leeslaag `tracker.js`
1. Schrijf de functies uit §4: rijen omzetten, status bepalen, dubbels zoeken, controles vóór het schrijven.
2. Voeg het bestand toe aan het bouwscript.
3. Een dubbel is: zelfde vacaturenummer of link, of zelfde bedrijf met een sterk gelijkende functietitel.

**Klaar als:** er Node-tests zijn voor korte rijen, lege cellen, elke statusvariant, onbekende tekst, afwijkende koppen, twee rijen met hetzelfde ID, een veranderde rij, formuletekst, en een noodstop die aan, leeg of onleesbaar is.

### Stap 3: één lijst in de app, alleen lezen (versie 0.5.0)
1. Toon tracker-items en gevonden vacatures in de bestaande schermen, met een duidelijk label waar iets vandaan komt.
2. Toon bij een gevonden vacature "staat al in de tracker" als het een dubbel is.
3. Laat het weekoverzicht sollicitaties uit de tracker meetellen, elk maar één keer.
4. Er is nog **geen** knop die in de tracker schrijft.

**Klaar als:** alles werkt met nagebootste trackergegevens, ook bij een leesfout, en op 360, 390 en 1440 px breed.

### Stap 4: lezen echt aanzetten (alleen Claude)
Alleen Claude kan de app bijwerken en rechten geven, via het account van de eigenaar.
1. Geef de app alleen het **leesrecht** op spreadsheets.
2. Werk het bestaande artifact bij en noteer de vorige versie als terugweg.
3. Doe een echte leestest en vergelijk de aantallen met de tracker.

**Onzeker:** het is nog niet getest of een artifact spreadsheets rechtstreeks kan lezen. Lukt het niet, probeer dan het bestand te lezen via de Drive-koppeling die de app al heeft. Lukt ook dat niet, stop dan en meld het. Begin niet aan stap 5.

### Stap 5: goedkeuren en bijwerken vanuit de app (versie 0.6.0)
1. Bouw de knoppen **Goedkeuren**, **Afwijzen**, **Verstuurd** en **Antwoord gekregen**, met de regels uit §4 "Veilig schrijven".
2. Goedkeuren van een sollicitatie: markering "bezig", concept in de mailbox met precies de tekst uit de tracker en het juiste cv, daarna "concept klaar". Zo maakt een andere AI geen tweede concept.
3. Goedkeuren van een opvolgmail of antwoord zet alleen de goedkeuring. De app maakt daar geen concept van.
4. Mislukt het concept? Toon de fout, zet de markering "bezig" terug en laat de rij wachten.
5. Een dubbele tik mag nooit twee concepten geven.
6. Ongedaan maken blijft werken, zolang er niets verstuurd is.

**Klaar als:** er een test is voor elke knop, een dubbele tik, een mislukt concept, een veranderde rij, de noodstop en het terugdraaien.

### Stap 6: hulp bij webformulieren
De app kan niets invullen of uploaden op een andere website. Ze kan het wel kort maken.
1. Toon één vacature tegelijk, hoogste score eerst.
2. Knoppen: open formulier, kopieer per veld, download cv, **Gedaan**, **Overslaan**.
3. Persoonlijke velden vult de eigenaar één keer in de app in. Ze staan alleen in de privédatabase van de app, nooit in de code of een repo.

**Klaar als:** het met één hand werkt op 390 px breed, en "Gedaan" de rij in de tracker bijwerkt.

### Stap 7: nieuwe vacature en opvolging
1. Knop **Naar tracker** bij een gevonden vacature. Controleer eerst op dubbels en zet nooit zelf een goedkeuring.
2. Toon wanneer opvolgen aan de beurt is en wanneer iets geldt als "geen antwoord". De termijnen staan in de privébijlage.
3. Toon een waarschuwing bij het dagmaximum en bij een uitgesloten bedrijf.

**Klaar als:** de knop twee keer indrukken één rij geeft, en de termijnen getest zijn rond middernacht en over een maandgrens.

### Stap 8: schrijven echt aanzetten (alleen Claude)
1. Geef de app het schrijfrecht op spreadsheets, en geen recht om mail te versturen.
2. Pas de spelregels van de tracker aan, zodat andere AI's weten dat een goedkeuring uit JobHunter van de eigenaar komt.
3. Doe samen met de eigenaar één echte proef: goedkeuren, concept nakijken, logboek nakijken.
4. Bewaar vooraf een kopie van de tracker en de vorige versie van de app.

**Klaar als:** de proef gelukt is en de eigenaar bevestigt dat hij de spreadsheet niet meer nodig heeft.

## 6. Controle bij elke stap

- [ ] De bestaande tests en de nieuwe tests slagen. Zet het commando en het resultaat in de PR.
- [ ] De app opent met de bestaande gegevens. Aantallen vacatures vooraf en achteraf zijn gelijk.
- [ ] Niets valt buiten beeld op 360 px, en er staan geen fouten in de console.
- [ ] De instructies van de app en de changelog zijn bijgewerkt.
- [ ] De PR zegt wat niet met echte gegevens getest is.
- [ ] Bovenaan de PR staat `ACTIE VOOR JOU: ...`.

Raakt je quota op? Push, en schrijf onder de taak: branch, laatste commit, wat af is en wat de volgende stap is.

## 7. Niet bouwen

- Een tweede lijst of nieuwe database voor sollicitaties.
- Automatisch invullen of versturen op websites van anderen.
- Sites uitlezen die dat verbieden.
- Geplande taken of pushmeldingen.

## 8. Keuzes voor de eigenaar

Je hoeft hier niet op te wachten: bouw de standaard.

| | Keuze | Standaard | Wanneer opnieuw vragen |
|---|---|---|---|
| A | Verstuurt een tik op "Goedkeuren" de mail meteen, of maakt hij een concept? | Concept. Echt versturen kan niet ongedaan gemaakt worden, en de koppeling is nog nooit echt getest. | Na een geslaagde proef in stap 8 |
| B | Gaan oude gevonden vacatures naar de tracker? | Nee, alleen na een tik per vacature. | Alleen als de eigenaar erom vraagt |
| C | Gaan de geplande scans weer aan? | Nee. | Na stap 8 |
