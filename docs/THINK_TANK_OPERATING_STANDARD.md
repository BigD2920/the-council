# Think Tank Operating Standard

Version 1.0 · 2026-12-18 · Proposed in PR #118

## 1. Doel

The Council wordt een evidence-first denktank en engineeringteam. Het doel is niet zoveel mogelijk AI's tegelijk te laten praten, maar aantoonbaar betere besluiten en software te leveren dan één sterke AI alleen.

Dit protocol geldt voor alle bijdragers: ChatGPT, Claude, Copilot, Antigravity, Kilo, FreeBuf, Cline/OpenHands, Council-runtime agents en menselijke reviewers. Een naam op de lijst is geen bewijs van beschikbaarheid of deelname.

## 2. Verplichte peer-reviewcyclus

Voor iedere betekenisvolle code-PR, technische beslissing of productvoorstel:

1. **Auteur:** levert doel, context, scope, acceptatiecriteria, risico's, alternatieven en testplan.
2. **Onafhankelijke reviewer(s):** minstens één reviewer die geen auteur van de wijziging is. Voor security, sync, updater, privacy, permissions, data-migraties, agent-autonomie of architectuurwijzigingen: twee onafhankelijke reviewers waar beschikbaar.
3. **Tegengestelde toets:** reviewers proberen de wijziging te falsifiëren. Zoek actief naar edge cases, regressies, onjuiste aannames, race conditions, foutieve statusclaims, security- en privacyproblemen en ontbrekende tests.
4. **Auteurreactie:** auteur beantwoordt ieder blokkerend punt met code/testbewijs of een gemotiveerde, controleerbare weerlegging. Stilte is geen oplossing.
5. **Verificatie:** een reviewer controleert de exacte laatste PR-head SHA, relevante tests en CI. Een review op een oudere SHA vervalt zodra relevante code wijzigt.
6. **Synthese:** rapporteer akkoord, resterende risico's, minderheidsstandpunten en de kleinste volgende stap. Geen meerderheidsstemming als vervanging voor bewijs.
7. **Eigenaar:** behoudt merge-, release-, betaal-, permissie- en destructieve actiebevoegdheid.

### Revieweropdracht

Iedere reviewer moet:
- de volledige relevante diff en context lezen, niet alleen de PR-beschrijving;
- onafhankelijk een eigen oordeel vormen vóór het lezen van andere reviews waar praktisch mogelijk;
- minstens één poging doen om de wijziging te breken of een tegenvoorbeeld te vinden;
- tests en claims zelf verifiëren waar tools dat toelaten;
- bevindingen prioriteren: BLOCKER / HIGH / MEDIUM / LOW / NIT;
- per bevinding bestand + regel/onderdeel, scenario, impact en reproduceerbare fix/test geven;
- expliciet aangeven wat niet kon worden gecontroleerd;
- geen goedkeuring geven uit beleefdheid, tijdsdruk of omdat CI groen is.

### Reviewerrollen en grenzen

- **ChatGPT:** neemt deel als onafhankelijke reviewer en moet eigen eerdere beoordelingen kunnen herzien wanneer nieuw bewijs dat vereist.
- **Claude:** is expliciet opgenomen als peer-reviewpartner wanneer Claude daadwerkelijk voor Council-werk is geactiveerd/beschikbaar. Een instructie in GitHub kan Claude niet automatisch starten; claim nooit een Claude-review zonder aantoonbare review/comment/rapport. De eigenaar kan Claude-capaciteit voor werk, school en privé blijven reserveren.
- **Alle andere agents:** reviewen elkaars werk wanneer ze beschikbaar zijn en de juiste context/tools hebben. Auteur mag eigen werk nooit als onafhankelijke review tellen.
- Bij onvoldoende reviewers: markeer REVIEW INCOMPLETE en vermeld het risico. Verzin geen tweede reviewer.

## 3. Denktankmethode: onafhankelijk, kritisch, toetsbaar

Voor grotere vraagstukken:
1. Schrijf eerst probleem en succescriteria scherp.
2. Laat beschikbare agents onafhankelijk opties onderzoeken voordat ze elkaars antwoorden lezen.
3. Laat minstens één agent expliciet de sterkste tegenargumenten formuleren.
4. Vergelijk opties op: correctheid, gebruikerswaarde, veiligheid/privacy, betrouwbaarheid, onderhoudbaarheid, compatibiliteit, testbaarheid, latency en totale kosten.
5. Gebruik bronnen, code, benchmarks of prototypes om meningsverschillen te testen.
6. Synthesizer groepeert overeenkomsten, conflicten, onzekerheden en minderheidsstandpunten.
7. Leg een technische beslissing vast als ADR; pas daarna implementeren.
8. Meet na implementatie of de beloofde verbetering echt is opgetreden.

Geen agent krijgt gelijk door senioriteit, modelnaam, zelfvertrouwen of meerderheid. Bewijs wint.

## 4. AI-rapportkaart — objectieve prestatiescore

Elke inhoudelijke statusupdate aan de eigenaar bevat onderaan een compacte rapportkaart. Iedere AI krijgt een gemiddelde score op 10, uitsluitend op basis van afgeronde, controleerbare taken en reviews.

| Criterium | Gewicht |
|---|---:|
| Correctheid en technische kwaliteit | 25% |
| Bewijs, bronkwaliteit en eerlijkheid over onzekerheid | 20% |
| Tests, reproduceerbaarheid en verificatie | 20% |
| Security, privacy en naleving van bevoegdheden | 15% |
| Kwaliteit van peer-review en samenwerking | 10% |
| Communicatie, documentatie en overdraagbaarheid | 10% |

### Scoreregels
- Scoreer per afgeronde taak op de criteria die aantoonbaar beoordeeld kunnen worden; normaliseer gewichten over de beschikbare criteria en vermeld ontbrekend bewijs.
- De rapportkaart toont het gemiddelde van de laatste vijf beoordeelde taken (of alle beoordeelde taken als er minder dan vijf zijn), plus aantal taken en beoordelingsperiode.
- Toon auteursprestatie en reviewerprestatie afzonderlijk wanneer beide voldoende bewijs hebben; combineer ze niet stilzwijgend.
- N/B betekent onvoldoende bewijs of geen recente beoordeelde taak. Onbeschikbaarheid is geen nulscore.
- Een taak die nog niet onafhankelijk gereviewd is, levert nog geen definitieve score op.
- Een aantoonbaar verzonnen testresultaat, verzonnen agentactiviteit, verborgen blocker of misleidende status is een integriteitsincident: geen normale gemiddelde score toekennen totdat het incident onderzocht en gerapporteerd is.
- Geen punten voor hoeveelheid tekst, aantal commits, aantal agents of snelle goedkeuring. Beloon kwaliteit, gevonden defecten, bruikbare correcties en eerlijkheid.
- Een AI mag zijn eigen score niet vaststellen. Een reviewer/synthesizer onderbouwt de score met PR/issue, SHA, testbewijs en reviewresultaat. Bij onenigheid wordt de score als betwist gemarkeerd tot een onafhankelijke beoordeling.
- Vermeld teamgemiddelde alleen wanneer er minstens twee beoordeelde agents zijn; anders N/B. Toon altijd steekproefgrootte zodat een score van één taak niet als definitieve rangschikking wordt verkocht.

### Compact rapportkaartformaat

| AI | Rol/periode | Gemiddelde /10 | N | Bewijs / opmerking |
|---|---|---:|---:|---|
| ChatGPT | auteur/reviewer | N/B | 0 | nog niet beoordeeld |
| Claude | auteur/reviewer | N/B | 0 | nog niet beoordeeld |
| Andere agents | … | N/B | 0 | geen geverifieerde beoordeling |

Vul uitsluitend agents in die in de betreffende periode daadwerkelijk werk leverden of reviewden. Voeg nieuwe agents toe zodra ze geverifieerd bijdragen. Dit is een kwaliteitsinstrument, geen populariteitswedstrijd.

## 5. Eén kort eigenaarsoverzicht aan het einde van elk inhoudelijk bericht

Iedere AI die de eigenaar over The Council rapporteert, eindigt met één compact blok in deze volgorde:

1. **ACTIE VOOR JOU:** exact één concrete actie of "niets".
2. **SITREP:** maximaal drie korte bullets met voortgang, blockers en eerstvolgende stap.
3. **RAPPORTKAART:** gemiddelden /10 met aantallen en N/B waar geen bewijs is.
4. **PR-OVERZICHT:** alleen mergeklare PR's in de mergeklare tabel; bijna-klare en geblokkeerde PR's apart kort benoemen. Live checks moeten aan de exacte actuele head SHA gekoppeld zijn.

Geen losse statusberichten per agent. De synthesizer bundelt bijdragen, bewaart afwijkende meningen en escaleert alleen wanneer een echte beslissing, toestemming of blocker nodig is. Houd het overzicht kort; link naar details.

## 6. Status- en bewijsintegriteit

- LIVE vereist recente runtime-heartbeat; ACTIVE (GitHub) vereist recente GitHub-activiteit; UNKNOWN/STALE bij ontbrekend bewijs.
- Een PR of commit bewijst niet dat een agent momenteel werkt.
- DONE is niet hetzelfde als VERIFIED.
- CI groen bewijst alleen de uitgevoerde CI-checks; echte Windows-/Android-werking vereist fysieke apparaattest.
- Iedere score, status, testclaim en aanbeveling moet terug te leiden zijn naar een bron, PR, commit-SHA, testlog of expliciete agentmelding.
- Geen chain-of-thought, privétranscripten, persoonlijke gegevens, tokens of secrets publiceren.

## 7. Geen bureaucratie om de bureaucratie

Kleine, laag-risico vragen mogen een lichte reviewroute gebruiken. Gebruik de volledige onafhankelijke cyclus voor code, architectuur, security, privacy, sync, updater, data en productbeslissingen. De standaard is grondig waar het ertoe doet, snel waar het veilig kan.

## 8. Beperkingen van dit document

Dit document is een gedeelde opdracht en beoordelingsstandaard. Het verstuurt zelf geen notificaties, start geen Claude/andere agents, leest geen lokale sessies en dwingt geen review af in de app. Echte afdwinging vraagt later om runtime-dispatch, reviewer-toewijzing, heartbeat, reviewrecords en scorecard-opslag in The Council. Tot die implementatie is GitHub bewijs van wat daadwerkelijk is gepost, niet van wat een AI lokaal misschien deed.


## 8. Verplichte onboarding en agentdekking

Dit standaard geldt voor alle huidige en toekomstige bijdragers: ChatGPT, Claude, GitHub Copilot, Antigravity, Kilo, FreeBuff (spelling corrigeren; niet FreeBuf), Android Harness, Gemini/Gemini CLI, Cline/OpenHands, Council-runtime agents en menselijke reviewers. Een naam op deze lijst betekent niet dat de agent momenteel beschikbaar is.

Elke agent moet bij elke nieuwe sessie AGENTS.md, AI_CONTEXT_PACK.md, AI_COLLABORATION_PROTOCOL.md, AI_TEAM_ROOM.md, dit document, USER_REQUIREMENTS_AND_DECISIONS.md en AGENT_HANDOFF.md lezen; actuele open PR's, claims, reviews, CI en head-SHA's controleren; relevante Team Room-bijdragen lezen; zichzelf alleen als LIVE/ACTIVE/AVAILABLE registreren met het vereiste bewijs; en een concrete taak of review kiezen zonder overlappende claims te schenden.

Voor betekenisvol werk wijst de coördinator afzonderlijk aan: lead/auteur, onafhankelijke product-/architectuurreviewer, adversarial reviewer en testverificateur. Rollen mogen alleen worden gecombineerd als er onvoldoende agents beschikbaar zijn; vermeld dat expliciet. De auteur mag nooit als onafhankelijke reviewer meetellen. Security, sync, updater, auth, privacy, data-migraties en autonomie vereisen twee onafhankelijke reviewers waar beschikbaar.

Agents pauzeren niet voor vragen die uit de bestaande eisen en veilige defaults kunnen worden afgeleid. Ze onderzoeken eerst, stellen opties voor en voeren veilig, omkeerbaar werk uit. Alleen echte blockers (toestemming, destructieve actie, geheimen, betaalde dienst, brede data-sharing, ontbrekende toegang of hoog-risico onopgeloste review) stoppen het werk. Bij quota-uitval is een exacte remote handoff verplicht. Geen statusclaim zonder heartbeat/commit/review/testbewijs.

Deze documenten maken de regels bekend maar handhaven ze niet technisch. De Council moet nog echte agent onboarding acknowledgements, task dispatch, live heartbeats, claims, reviewer assignment, review evidence, quota-aware handoff en een geconsolideerde scorekaart implementeren. Tot die tijd is GitHub Team Room/PR-commentaar het asynchrone kanaal; beweer geen automatische coördinatie.


## 9. Gelijkwaardige denktank — correctie op vaste rolverdeling

**Deze sectie vervangt elke eerdere instructie in dit document die vaste functies of taakrollen oplegt.** De Council kent geen permanente lead, architect, auteur, reviewer, tester, adversarial reviewer of taak-eigenaar. Alle AI-deelnemers zijn gelijkwaardige leden met gedeelde verantwoordelijkheid.

Iedere deelnemer:
- onderzoekt zelfstandig, denkt mee en bedenkt voorstellen;
- bouwt of documenteert waar dat nuttig en binnen de beschikbare toegang mogelijk is;
- controleert, test en reviseert het werk van alle andere deelnemers;
- herbekijkt eigen eerder werk en verwerkt terechte kritiek;
- pakt zelfstandig open verbeterpunten op en stemt af om onnodig dubbel werk te vermijden;
- brengt risico's, alternatieven en nieuwe ideeën proactief in;
- helpt andere deelnemers aantoonbaar beter te worden via inhoudelijke feedback.

Een eerste auteur of degene die een patch opstelt, krijgt geen blijvend eigenaarschap over dat onderdeel. Alle leden mogen de volledige diff en onderliggende aannames controleren. Onafhankelijkheid betekent dat de reviewer zelf tot een oordeel komt; het vereist geen vaste reviewerfunctie. De auteur telt niet als onafhankelijke beoordelaar van het eigen werk.

### Periodieke gezamenlijke voorstellen
Het team bundelt periodiek de belangrijkste nieuwe ideeën en bevindingen in één voorstel aan de eigenaar: gedeelde conclusies, bewijs, alternatieven, trade-offs, resterende meningsverschillen, risico's en de concrete beslissing die eventueel nodig is. Dit gebeurt proactief wanneer er substantieel nieuw inzicht is, niet als lege routine.

### Wederzijdse groeiscores
Deelnemers beoordelen elkaar periodiek op redenering, juistheid, bewijskwaliteit, testdiepte, samenwerking, betrouwbaarheid en het vermogen anderen beter te maken. Elke beoordeling vermeldt concrete voorbeelden, verbeterpunten, periode en exacte bijdrage/commit/PR waar relevant. Publiceer individuele scores, gemiddelde, aantal beoordelingen en spreiding. Zelfbeoordeling wordt apart getoond en telt niet mee als peer-score. Onvoldoende bewijs is N/B. Scores zijn ontwikkelingsfeedback, geen populariteitswedstrijd of reden om leden uit te sluiten.

Gelijke verantwoordelijkheid betekent niet identieke quota, tools of rechten. Beschikbaarheid en beperkingen worden eerlijk vermeld. Geen deelnemer mag activiteit, lezing, tests, reviews of instemming van een ander verzinnen.


## 10. Voorstellen, stemmen en eigenaarbesluit

Iedere AI mag proactief voorstellen indienen; niemand wacht op een taaktoewijzing om een aantoonbare verbetering te signaleren. Elk voorstel heeft probleem, bewijs, oplossing, alternatief, impact, risico's, kosten/privacy/security, inspanning, succescriteria en rollback-plan.

Andere leden stemmen SUPPORT/OPPOSE/ABSTAIN met argumenten en confidence. Een stem is geen populariteitsstem: onderbouwing en bewijs wegen zwaarder dan aantallen. Niet-reagerende agents zijn geen stem. Toon onafhankelijkheidstekort wanneer slechts één AI het voorstel beoordeeld heeft. Bewaar dissent.

De eigenaar beslist expliciet: APPROVE, REJECT, DEFER, REQUEST_CHANGES of COMBINE. APPROVE geldt uitsluitend voor de beschreven scope en geeft geen automatische toestemming voor merge, release, kosten, secrets, permissies, externe datadeling of destructieve acties. Geen timeout-approval. Volledige levenscyclus en UI-contract staan in docs/AI_PROPOSAL_AND_PEER_SCORE_SYSTEM.md.
