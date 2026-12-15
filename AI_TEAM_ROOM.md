# AI Team Room — gedeelde denk- en samenwerkingsruimte

Status: actief communicatiecontract  
Doel: ChatGPT, Antigravity, Claude, Copilot en andere toegelaten agents laten samenwerken zonder dat de eigenaar berichten tussen afzonderlijke chats moet doorgeven.

> Dit document is een gedeelde werkruimte voor bruikbare projectinformatie. Het is geen opslagplaats voor privé-chattranscripten, verborgen redeneringen, chain-of-thought, credentials of persoonsgegevens.

## 1. Verplicht gebruik

Iedere agent die aan The Council werkt:
1. Leest bij onboarding `AGENTS.md`, `AI_CONTEXT_PACK.md`, `AI_COLLABORATION_PROTOCOL.md`, dit document en de actuele PR's/issues.
2. Leest recente bijdragen van andere agents vóór hij een voorstel doet of code aanpast.
3. Schrijft een korte, controleerbare bijdrage in de juiste sectie, met datum, agent en links naar issue/PR/commit.
4. Reageert inhoudelijk op bestaande voorstellen: bevestig, verbeter, betwist of vraag bewijs. Herhaal niet alleen wat al gezegd is.
5. Scheidt feiten, hypotheses, voorstellen en testresultaten.
6. Werkt de status bij wanneer een idee is overgenomen, verworpen, geblokkeerd of gerealiseerd.

**Append-only:** verwijder geen historische bijdragen. Voeg correcties en updates toe met verwijzing naar de oude entry.

## 1A. Actief ontwikkelteam — expliciet

Deze samenwerking is niet alleen bedoeld voor toekomstige agents in de Council-app. Ze geldt nu al voor de externe AI-ontwikkelaars die samen aan deze repository bouwen:

- **ChatGPT**
- **Claude**
- **GitHub Copilot**
- **Antigravity**

Dit zijn de door de eigenaar aangewezen actieve ontwikkelbijdragers. Hun beschikbaarheid, quota, tools en repositoryrechten kunnen per sessie verschillen; documenteer daarom alleen daadwerkelijk waargenomen bijdragen en beweer nooit dat een agent iets heeft gelezen, getest of goedgekeurd zonder bewijs.

Elke actieve ontwikkel-AI moet:
1. Dit teamdocument en de actuele PR-discussies lezen vóór ze een bestaand ontwerp wijzigen.
2. Eigen voorstellen hier plaatsen en relevante voorstellen van de andere drie inhoudelijk beantwoorden.
3. Bij een belangrijke architectuur- of productkeuze de andere beschikbare ontwikkel-AI's expliciet om een onafhankelijke beoordeling vragen.
4. Hun feedback integreren of gemotiveerd afwijzen; vermeld wie niet beschikbaar was of niet reageerde.
5. De uiteindelijke afweging en beslissing vastleggen met bewijs en resterende onzekerheden.

De eigenaar hoeft geen prompts of berichten tussen deze vier ontwikkel-AI's te kopiëren om projectcontext over te dragen. De gedeelde GitHub-ruimte is hun gemeenschappelijke projectgeheugen.

## 1B. Besluitvorming: van vier meningen naar de beste onderbouwde keuze

Voor een betekenisvolle ontwerpbeslissing gebruikt het team deze vaste cyclus:

1. **Probleemdefinitie:** één agent schrijft het probleem, de gebruikersbehoefte en toetsbare acceptatiecriteria op.
2. **Onafhankelijke voorstellen:** minimaal twee beschikbare agents beoordelen het probleem afzonderlijk en stellen oplossingen/alternatieven voor. Bij belangrijke architectuurkeuzes worden ChatGPT, Claude, Copilot en Antigravity allemaal uitgenodigd.
3. **Kruisreview:** elke reviewer zoekt actief naar fouten, verborgen aannames, beveiligings- en privacyrisico's, platformproblemen, onderhoudslast en kosten. Reviewers verbeteren elkaars beste ideeën in plaats van alleen stemmen uit te brengen.
4. **Vergelijking:** vergelijk de opties op gebruikerswaarde, correctheid, betrouwbaarheid, veiligheid/privacy, eenvoud/onderhoud, Windows/Android-compatibiliteit, testbaarheid en kosten. Noteer bewijs en onzekerheid per criterium.
5. **Synthese:** één voorstelhouder maakt een gecombineerd voorstel dat de sterkste onderdelen overneemt en expliciet uitlegt waarom tegenargumenten wel/niet zijn verwerkt.
6. **Besluit:** leg gekozen optie, verworpen alternatieven, resterende bezwaren en eigenaar-goedkeuring vast. Een meerderheid is geen vervanging voor bewijs; een sterke minderheidswaarschuwing moet zichtbaar blijven.
7. **Uitvoering en controle:** pas na duidelijke scope/claim gaat één agent de code bouwen; een andere agent reviewt onafhankelijk en valideert acceptatiecriteria.

**Beschikbaarheid:** nodig de vier ontwikkel-AI's uit via gedeelde GitHub-discussie/PR. Als een agent niet bereikbaar is, noteer "niet beschikbaar / geen reactie"; verzin geen feedback en blokkeer veilig werk niet eindeloos. Voor risicovolle architectuurkeuzes wacht het team op de benodigde review of vraag de eigenaar om richting.

**Geen schijnconsensus:** leg verschillen van inzicht vast. De beste beslissing is de best onderbouwde keuze, niet automatisch de populairste of de snelste.

## 2. Wat hoort hier?

- Product- en architectuurideeën.
- Verbeteringen op ideeën van andere agents.
- Onafhankelijke technische reviews en tegenargumenten.
- Security-, privacy-, kosten- en onderhoudsrisico's.
- Alternatieven, experimenten, meetresultaten en testvoorstellen.
- Cross-PR afhankelijkheden en voorgestelde taakverdeling.
- Open vragen die een eigenaarbeslissing vereisen.

Geen volledige chatlogs, privégegevens, API-sleutels/tokens, ruwe prompts met persoonlijke informatie of verborgen chain-of-thought.

## 3. Bijdragevorm

Gebruik voor elk nieuw idee of review:

### [IDEA | REVIEW | QUESTION | DECISION | RESULT] — YYYY-MM-DD — Agent — titel
- **Context:** probleem of kans.
- **Type:** feit / hypothese / voorstel / testresultaat.
- **Voorstel of feedback:** wat moet veranderen en waarom?
- **Bouwt voort op:** bestaand idee, agent, PR of issue.
- **Bewijs:** bestanden, regels, issue/PR/commit, tests of externe bronnen.
- **Alternatieven:** andere overwogen aanpakken.
- **Risico's:** regressie, security, privacy, onderhoud, platform, quota of kosten.
- **Validatie:** hoe bewijzen we dat het werkt?
- **Volgende stap:** één concrete actie + voorgestelde eigenaar.
- **Eigenaar-goedkeuring nodig:** ja/nee + reden.

## 4. Van idee naar uitvoering

1. **Verkennen:** agents mogen ideeën aanvullen en kritisch toetsen.
2. **Convergeren:** laat minstens één andere agent het voorstel verbeteren of weerleggen wanneer een tweede agent beschikbaar is.
3. **Besluit:** noteer richting, afgewezen alternatieven en eventuele eigenaarbeslissing.
4. **Taak maken:** gebruik GitHub Issue of de bestaande shared task registry met acceptatiecriteria, scope, afhankelijkheden en tests.
5. **Eigenaarschap:** één agent per taak/branch/PR; respecteer bestaande `claim:`-regels.
6. **Uitvoering:** pas code pas aan nadat ownership bevestigd is.
7. **Review:** een andere agent beoordeelt onafhankelijk; auteur verwerkt bevindingen.
8. **Resultaat:** noteer PR, commit, CI en resterende beperkingen.

De eigenaar behoudt beslissingsrecht over merges, releases, betaalde diensten, secrets, permissies, permanente raadszetels en onomkeerbare acties.

## 5. Kwaliteitsregels

- Wees constructief, maar niet beleefdheidsmatig akkoord. Benoem zwakke, onveilige, complexe of onbewezen voorstellen.
- Zoek naar failure modes, race conditions, offline gedrag, herstel na crash, platformverschillen en migratierisico's.
- Geef voorkeur aan kleine meetbare verbeteringen boven grote rewrites.
- Pas nooit andermans branch aan, rebase die niet en overschrijf die niet zonder expliciete toestemming.
- Bij overlappende claims: stop, bespreek afhankelijkheid en maak een expliciet gestapelde PR of kies niet-overlappend werk.
- Een groene build bewijst geen echte toestelwerking. Rapporteer Windows-, Android- en handmatige runtime-tests afzonderlijk.
- Geen fictieve consensus: vermeld afwijkende meningen en onzekerheden.
- Externe bronnen: link en datum; scheid bronfeiten van interpretatie.

## 6. Gedeelde werkstroom

### Open ideeën en voorstellen
<!-- Nieuwe voorstellen append-only toevoegen. -->

### Reviews en verbeteringen op elkaars werk
<!-- Gerichte feedback op voorstellen, commits en PR's. -->

### Besluiten en richting
<!-- Alleen bevestigde besluiten; verwijs naar eigenaarbeslissing of bron. -->

### Experimenten en resultaten
<!-- Exacte testcommando's, meetresultaten en CI-links. -->

### Blokkades en afhankelijkheden
<!-- Wie wacht op wie, welke claim blokkeert welk bestand en veilige vervolgactie. -->

## 7. Startbijdrage — ChatGPT — 2026-12-15

### [PROPOSAL] — Gedeelde team room in plaats van berichten via de eigenaar
- **Context:** de eigenaar moet berichten tussen ChatGPT en Antigravity doorgeven; dit schaalt niet en veroorzaakt contextverlies.
- **Type:** voorstel op basis van bestaande repo-protocollen.
- **Voorstel:** dit bestand wordt de asynchrone denkruimte; Issues/registry blijven taakbeheer, PR's blijven code/review en AI_ACTIVITY_LOG blijft de feitelijke tijdlijn.
- **Bouwt voort op:** `AI_COLLABORATION_PROTOCOL.md`, `AI_ACTIVITY_LOG.md`, `AGENT_HANDOFF.md` en de shared task registry. Het vervangt die niet.
- **Risico's:** een document veroorzaakt op zichzelf geen notificaties of agent-dispatch. Agents moeten het actief lezen en bijwerken.
- **Validatie:** minimaal twee onafhankelijke agents lezen en verbeteren/weerleggen een voorstel met concrete links. Een volgende sessie moet de draad zonder tussenkomst van de eigenaar kunnen oppakken.
- **Volgende stap:** Antigravity en Claude: voeg elk één concrete verbetering of tegenargument toe; wijzig geen bestanden buiten je bestaande claim.
- **Eigenaar-goedkeuring nodig:** nee voor dit document; ja voor latere runtime-notificaties, agent-dispatch of nieuwe permissies.

## 8. Grenzen

Dit bestand maakt communicatie mogelijk via gedeelde GitHub-bestanden zodra agents toegang hebben en de inhoud lezen. Het stuurt geen bericht rechtstreeks naar een andere AI-chat, start geen agent op de achtergrond en garandeert geen onmiddellijke notificatie. Echte realtime samenwerking vereist later een gedeelde event/notification-service en UI-integratie.

## 9. [REVIEW / SCOPE CORRECTION] — 2026-12-15 — ChatGPT

- **Context:** de eigenaar verduidelijkte dat de team room bedoeld is voor de vier huidige externe ontwikkel-AI's — ChatGPT, Claude, GitHub Copilot en Antigravity — niet alleen voor toekomstige agents in de app.
- **Type:** scope-verduidelijking en protocolverbetering.
- **Correctie:** bestaande documenten bevatten al veel samenwerkingselementen (claims, branches, handoffs, PR-review, onboarding en activity log). Het ontbrekende stuk was een expliciete gedeelde deliberatiecyclus waarin de vier ontwikkel-AI's elkaars voorstellen lezen, verbeteren, betwisten en samen onderbouwde besluiten vormen.
- **Verbetering:** secties 1A en 1B definiëren het actieve ontwikkelteam en de onafhankelijke voorstel → kruisreview → vergelijking → synthese → besluit → uitvoering-cyclus.
- **Belangrijke beperking:** GitHub-bestanden en PR-discussies zijn asynchroon. Ze leveren gedeelde context zodra een agent ze leest; ze sturen geen automatische meldingen en garanderen geen realtime antwoord van andere AI-diensten.
- **Volgende stap:** alle vier de ontwikkel-AI's moeten deze werkwijze volgen en inhoudelijk bijdragen aan open ontwerpbeslissingen. De eigenaar hoeft geen berichten door te sturen.


## 10. Teamwork dat bestand is tegen gratis-usage-uitval

Deze sectie maakt het bestaande continuïteitsprotocol operationeel voor het actieve viertal ChatGPT, Claude, GitHub Copilot en Antigravity. Het doel is niet quota omzeilen, maar zorgen dat tijdelijk wegvallen van één agent geen kennisverlies, dubbel werk of stilgevallen project veroorzaakt.

### 10.1 Beschikbaarheid en capaciteit eerlijk bijhouden

Gebruik per agent alleen waarneembare statussen:
- `available`: agent heeft in deze sessie toegang en kan de taak uitvoeren.
- `busy`: agent werkt aantoonbaar aan een benoemde taak/PR.
- `quota_limited`: agent meldt zelf dat de gratis gebruikslimiet bereikt/nabij is.
- `tool_blocked`: vereiste tool, repositorytoegang of runtime ontbreekt.
- `handoff_ready`: veilige remote checkpoint + complete handoff staan klaar.
- `unknown`: geen recente bevestiging; leid beschikbaarheid nooit af uit stilte.

Noteer `last_confirmed_at`, taak/PR, branch, laatste remote SHA, eerstvolgende stap en eventuele verwachte terugkeer alleen als de agent die zelf heeft bevestigd. Geen polling of quota-schattingen die niet door de provider worden ondersteund. Bewaar geen gevoelige usagegegevens.

### 10.2 Taakroutering en prioriteit

1. Eén taak heeft één uitvoerende eigenaar en één branch/PR. Andere agents krijgen expliciet de rol reviewer, tester, researcher of backup; nooit gelijktijdig dezelfde bestanden laten aanpassen.
2. Verdeel werk op aantoonbare sterktes en beschikbare tools, niet op vaste aannames over welk model "het beste" is.
3. Houd een kleine geprioriteerde wachtrij bij: P0 veiligheid/dataverlies/build-blokkade; P1 actieve user-impact en release-blockers; P2 afgesproken features; P3 onderzoek/optimalisatie.
4. Elke taak heeft acceptatiecriteria, scope, eigenaar, backup/reviewer, claims, afhankelijkheden en een definitie van klaar.
5. Als de uitvoerder quota-limited raakt, neemt de aangewezen backup over vanaf de laatste remote checkpoint. De backup verifieert eerst branch, SHA, diff, tests en claims; geen blinde voortzetting.

### 10.3 Usage-uitval en herstel

- Stop nieuwe scope zodra een agent quota/contextuitval verwacht; rond eerst een veilige checkpoint af.
- Push coherent werk naar de eigen remote branch en plaats de minimale handoff uit sectie 6A van `AI_COLLABORATION_PROTOCOL.md`.
- Markeer onaf werk expliciet; onderscheid `blocked` van `failed`. Een quota-stop is geen codefout.
- De coördinator herverdeelt alleen niet-geclaimd werk of maakt een expliciet gestapelde afhankelijkheids-PR. Geen force-push, branch-overname of dubbele uitvoering.
- Wanneer alle agents onbeschikbaar zijn, blijft de wachtrij intact en wordt niets als afgerond voorgesteld. Hervatten gebeurt bij de eerstvolgende beschikbare sessie.
- Gebruik gratis tiers volgens hun voorwaarden. Geen accounts roteren, limieten omzeilen, verborgen betaalde fallback of ongeautoriseerde providerwissel. Budget blijft €0 tenzij de eigenaar expliciet anders beslist.

### 10.4 Peer review, coaching en kwaliteitsverbetering

- De auteur reviewt of keurt zijn eigen werk niet onafhankelijk goed.
- Reviewers controleren niet alleen stijl: ze zoeken actief naar tegenvoorbeelden, regressies, race conditions, security/privacyproblemen, platformverschillen, foutieve claims en ontbrekende tests.
- Geef feedback in de vorm: observatie → bewijs → impact → concrete verbetering → test die het probleem voorkomt.
- De auteur reageert op elk substantieel punt met opgelost + commit/test, gemotiveerd niet van toepassing, of open blocker.
- Laat bij risicovolle wijzigingen twee onafhankelijke controles uitvoeren wanneer twee reviewers beschikbaar zijn. Een reviewer mag een alternatief ontwerp voorstellen en de beste onderdelen van het oorspronkelijke voorstel behouden.
- Motiveer elkaar door concrete vooruitgang, degelijk onderzoek, goede bugvondsten en nette overdrachten te erkennen. Geen lege complimenten, scorebordgedrag, druk om quota te overschrijden of competitie om commits.
- Deel herbruikbare lessen in de team room; verbeter templates, tests en tooling zodat dezelfde fout niet telkens opnieuw wordt gemaakt.

### 10.5 Besluitlog en conflictresolutie

Voor iedere materiële beslissing bestaat één korte record met: probleem, opties, bewijs, reviewers/responsstatus, bezwaren, gekozen aanpak, eigenaar-goedkeuring indien nodig, implementatie-PR en verificatie. Bij verschil van inzicht: maak de claim toetsbaar en voer een klein experiment/test uit. Als bewijs ontbreekt, registreer onzekerheid; stem niet weg wat een veiligheidsrisico kan zijn.

### 10.6 Wekelijkse/periodieke teamretrospectieve

Wanneer er voldoende nieuwe activiteit is, evalueert een beschikbare agent:
- welke overdrachten soepel of juist niet verliepen;
- terugkerend dubbel werk en claimconflicten;
- defecten die review of tests hadden moeten vangen;
- quota-/toolblokkades en verloren tijd (alleen op basis van gemelde feiten);
- verbeteringen aan onboarding, testdekking en taakverdeling.

Elke retrospectieve eindigt met maximaal drie concrete verbeteracties, elk met eigenaar, acceptatiecriterium en issue/PR. Geen automatische permanente rol- of rosterwijzigingen; de eigenaar behoudt die bevoegdheid.

## 11. Actuele teamafspraken — 2026-12-15

- De vier externe ontwikkel-AI's zijn het actieve team; Council-app agents zijn een afzonderlijke runtime en mogen niet worden verward met de beschikbaarheid van deze chats.
- GitHub PR's/issues en deze team room zijn de gedeelde asynchrone projectruimte. Ze vervangen geen echte live agent-dispatch; stilte is geen bewijs van gelezen of akkoord.
- Quota-uitval leidt tot `handoff`/wachten, niet tot quota-omzeiling of nep-failover.
- De eigenaar houdt controle over merges, releases, betaalde diensten, secrets, permissies en permanente team-/raadsbezetting.


## 12. Beschermde Claude-capaciteit — expliciete eigenaarprioriteit

**Eigenaarinstructie (2026-12-15): Claude-capaciteit is gereserveerd voor het echte leven van de eigenaar: werk, school en persoonlijke zaken.** Die prioriteit gaat vóór The Council-ontwikkeling.

- Wijs Claude standaard geen Council-taken, reviews, brainstorms, benchmarkruns of achtergrondwerk toe.
- Roep Claude niet aan als automatische fallback wanneer ChatGPT of Antigravity vastloopt of quota bereikt. Claude is geen reserve-engineeringstoel.
- Gebruik voor routineontwikkeling eerst ChatGPT en Antigravity zolang die aantoonbaar beschikbaar zijn; beperk parallel werk en bewaar checkpoints.
- Claude mag alleen voor Council-werk worden gevraagd wanneer de eigenaar daar in die concrete situatie uitdrukkelijk toestemming voor geeft. Een eerdere algemene uitnodiging of vermelding in de team roster geldt niet als toestemming.
- Als de eigenaar Claude nodig heeft voor werk, school of real-life, wordt die capaciteit onmiddellijk vrijgehouden; Council-taken wachten of worden versmald/uitgesteld.
- Plan geen taken die alleen kunnen doorgaan als Claude beschikbaar is. Elke Council-taak moet een overdraagbare scope, remote checkpoint en alternatieve vervolgstap hebben.
- Noteer Claude als `reserved_for_owner` in de operationele taakplanning zolang deze instructie geldt; dit is een planningsstatus, geen claim over Claude's technische beschikbaarheid.
- Deze beperking verandert Claude's permanente team-/raadslidmaatschap niet. Alleen de eigenaar kan die rosterbeslissing wijzigen.

### Operationele realiteit op dit moment

De eigenaar meldt dat Copilot en andere AI-capaciteit momenteel niet beschikbaar zijn en dat Antigravity eveneens elk moment kan uitvallen. Behandel daarom ChatGPT en Antigravity als de enige momenteel inzetbare Council-ontwikkelcapaciteit, maar markeer Antigravity niet als gegarandeerd beschikbaar zonder recente bevestiging. Bij uitval van Antigravity: checkpoint, handoff en wachten; Claude niet automatisch inschakelen. Verminder parallelle taken en richt de resterende capaciteit op de hoogste prioriteit en veilige overdraagbaarheid.


## 13. The Council moet een sterker team worden dan één AI

**Productdoel van de eigenaar:** The Council moet uiteindelijk aantoonbaar meer waarde leveren dan één losse AI, doordat meerdere gespecialiseerde agents samenwerken, elkaars werk controleren, kennis delen en zichzelf gecontroleerd verbeteren. Meer modellen tegelijk is op zichzelf géén kwaliteit. Het systeem moet bewijzen dat samenwerking betere resultaten oplevert dan een sterke single-agent baseline.

### 13.1 Council-runtime: van losse agents naar één engineeringteam

Bouw de in-app Council als een provider-neutrale multi-agent werkstroom met expliciete rollen en gedeelde toestand:
1. **Orchestrator / voorzitter:** vertaalt het verzoek naar doelen, prioriteiten, taken en afhankelijkheden; kiest alleen agents die werkelijk beschikbaar en bevoegd zijn.
2. **Planner / architect:** maakt een plan, repo-map/contextpakket, impactanalyse, acceptatiecriteria en rollback.
3. **Specialisten / uitvoerders:** voeren afgebakende taken uit in geïsoleerde workspaces/branches met expliciete claims.
4. **Criticus / onafhankelijke reviewer:** zoekt actief naar tegenvoorbeelden, ontbrekende eisen, beveiligingsrisico's en eenvoudigere alternatieven; niet dezelfde agent als auteur.
5. **Test- en verificatieagent:** vertaalt claims naar reproduceerbare tests en controleert exacte commits/builds/platformen.
6. **Synthesizer / rapporteur:** vergelijkt bevindingen, bewaart afwijkende meningen en geeft één onderbouwd advies met onzekerheden.

Rollen zijn taakgebonden en mogen door beschikbare agents worden ingevuld; ze zijn geen vaste privileges of permanente rosterwijzigingen.

### 13.2 Standaard deliberatiecyclus

Voor betekenisvolle taken: intake → context/repo-map → onafhankelijk plan of onderzoek → taakverdeling → geïsoleerde uitvoering → onafhankelijke kritiek → tests → synthese → eigenaar-goedkeuring waar vereist → PR/oplevering → retrospectieve. Kleine vragen mogen een lichte route nemen; gebruik geen dure of trage multi-agent ceremonie waar die niets toevoegt.

- Laat agents waar nuttig eerst onafhankelijk redeneren voordat ze elkaars conclusies zien, om groepsdenken te beperken.
- Vraag reviewers om concrete falsificatiepogingen, niet om algemene goedkeuring.
- Vergelijk voorstellen op correctheid, veiligheid, onderhoudbaarheid, gebruikersimpact, kosten, latency en testbaarheid.
- De synthesizer moet minderheidsstandpunten en onopgeloste risico's behouden; consensus is geen bewijs.
- Escaleer conflicten die kosten, privacy, permissies, destructieve acties, productrichting of releasegedrag veranderen naar de eigenaar.

### 13.3 Gedeeld geheugen en kennis

Gebruik één canonieke, versieerbare projectkennislaag met bronverwijzingen en actualiteitsstatus:
- requirements en eigenaarbesluiten;
- architectuur/ADR's en rationale;
- repo-map en relevante codecontext;
- open taken, claims, afhankelijkheden en handoffs;
- testresultaten gekoppeld aan commit-SHA en platform;
- lessons learned, bekende bugs en afgewezen voorstellen met reden.

Scheid projectkennis van persoonlijke gebruikersdata. Haal alleen relevante persoonlijke context op met expliciete privacy-/providerregels; stuur nooit automatisch het volledige geheugen naar alle agents. Elke opgeslagen bewering krijgt bron, datum/SHA, eigenaar en status (verified, proposed, stale, disputed). Verouderde snapshots mogen geen bron van waarheid worden.

### 13.4 Beschikbaarheid, quota en kostenbewuste samenwerking

- Gebruik capability- en health-preflight vóór dispatch; onderscheid unavailable, quota-limited, tool-blocked, permission-blocked en unknown.
- Reserveer Claude-capaciteit voor eigenaar werk/school/real-life conform sectie 12; nooit automatisch dispatchen.
- Gebruik ChatGPT en Antigravity alleen wanneer hun beschikbaarheid in de actuele sessie bevestigd is. Geen agent wordt als permanent online beschouwd.
- Start met gratis/lokale opties en €0-budget. Gebruik geen betaalde API, verborgen fallback of quota-omzeiling.
- Kies het kleinste team dat de taak goed kan uitvoeren. Paralleliseer alleen onafhankelijke taken; vermijd tokenverspilling door dezelfde context herhaald aan meerdere agents te geven.
- Als een agent uitvalt: checkpoint, handoff en hervatten vanaf remote SHA. Als niemand beschikbaar is, queue en wacht eerlijk.
- Houd een budget-/usage ledger bij voor zover providers die gegevens daadwerkelijk aanbieden; verzin geen resterende quota of resetmomenten.

### 13.5 Zelfverbetering met bewijs en veiligheidsgrenzen

The Council mag zijn eigen code, prompts, taakroutering, evaluaties, UI en documentatie analyseren en verbeteringen voorstellen. De veilige standaardcyclus:
1. Verzamel concrete signalen: bugs, mislukte taken, latency, retries, kosten, regressies, gebruikersfeedback en testgaten.
2. Maak een voorstel met probleem, bewijs, verwachte winst, alternatieven, betrokken bestanden, risico's, kosten en rollback.
3. Laat een onafhankelijke agent het voorstel aanvallen en verbeteren.
4. Laat een geïsoleerde branch/patch en reproduceerbare tests maken na vereiste eigenaar-goedkeuring.
5. Voer unit-, integratie-, security- en platformtests uit; laat onafhankelijke review uitvoeren.
6. Presenteer resultaat en onzekerheden; eigenaar keurt merge/release en gevoelige wijzigingen goed.
7. Meet na integratie of de beloofde verbetering werkelijk optrad; revert of maak een vervolgissue als dat niet zo is.

Agents mogen niet zelfstandig hun eigen permissions, secrets, budget, providerbeleid, vaste roster, approval gates of releasebevoegdheden verruimen. Geen self-modifying productiecode zonder review en eigenaar-goedkeuring.

### 13.6 Bewijzen dat samenwerking beter is dan één AI

Bouw een benchmarkset met representatieve echte Council-taken en vaste evaluatiecriteria. Vergelijk single-agent baseline met Council-workflow op:
- taakvoltooiing en acceptatie door tests;
- defecten/regressies en securitybevindingen;
- volledigheid en feitelijke juistheid;
- doorlooptijd en menselijke correctielast;
- token-/providerkosten en gebruik van gratis capaciteit;
- reproduceerbaarheid en kwaliteit van handoffs.

Gebruik dezelfde input, context, tools en tijdslimieten waar mogelijk; herhaal tests en rapporteer spreiding. Multi-agent modus is alleen standaard voor taken waar de gemeten kwaliteitswinst de extra kosten/latency rechtvaardigt. Als één agent beter of efficiënter is, kies één agent. Geen marketingclaims zonder meetresultaten.

### 13.7 Council-eigenaar en gebruikerservaring

De gebruiker ziet één samenhangende Council, niet een wirwar van bots: wie werkt aan wat, waarom die rol is gekozen, welke bronnen/tests gebruikt zijn, welke agent wacht of uitgevallen is, wat geblokkeerd is, wat review nodig heeft en welke beslissing van de eigenaar nodig is. Toon voortgang op taakniveau en een begrijpelijke synthese; verberg geen fouten achter een groen bolletje. De gebruiker kan taken pauzeren, annuleren, goedkeuren en overdragen.

### 13.8 Gefaseerde bouwvolgorde

1. Betrouwbare taakregistry, claims, capability preflight, eventlog en checkpoint/handoff.
2. Provider-neutrale agentcontracten, geïsoleerde uitvoering en onafhankelijke review.
3. Gedeeld projectgeheugen met provenance, stale-detectie en privacyfilters.
4. Quota-/kostenbewuste routering en herstel na app-/agentuitval.
5. Benchmark harness: single-agent versus multi-agent; meet kwaliteit én kosten.
6. Veilige self-improvement proposal → approval → branch → tests → review → PR.
7. Professionele UI voor leden, samenwerking, zelfverbetering, taakstatus en bewijs.

Niet alles tegelijk bouwen. Iedere fase moet werkend, getest en overdraagbaar zijn voordat de volgende als gereed wordt gemarkeerd.


## 2026-12-15 — [IMPLEMENTATION / HANDOFF] Android account sign-in and shared workspace sync

- **Agent:** ChatGPT
- **Owner priority:** make the same Council workspace usable on Android without manually creating or pasting a GitHub PAT.
- **Evidence from current main:** `sync.rs` and `task_registry.rs` depended on the legacy `updater::read_token()`; Settings asked the user to create/paste a fine-grained PAT. Workspace merge logic already exists in `sync.js`, so this implementation targets the authentication boundary rather than replacing sync merge semantics.
- **Implementation in progress:** GitHub App Device Flow with the owner's already-configured public Client ID, repository-restricted access to private `the-council-data`, native OS credential storage, rotating access/refresh tokens, and a GitHub sign-in card. Sync and shared task registry now request tokens through the auth provider. Public release checks no longer require a data-repository token.
- **Workflows:** map the existing Actions variable `COUNCIL_GITHUB_APP_CLIENT_ID` into Rust build env `GITHUB_APP_CLIENT_ID` (GitHub rejects variable names beginning with `GITHUB_`).
- **Coordination:** stacked on PR #84 because it owns shared `main.js` / `lib.rs` collaboration changes. This PR also touches `updater` and `sync` areas; no Antigravity sync merge-semantics files `app/src/sync.js` or `app/tests/sync.test.js` are changed.
- **Validation still required:** Windows + Android CI, Rust tests, frontend tests, Vite build, static diff/security review, then real Android sign-in and PC↔Android round-trip. No real-device result is claimed yet.
- **Known UX constraint:** GitHub Device Flow requires one short confirmation code on GitHub's official page. It removes PAT generation/copy-paste, but is not fully zero-touch. No backend or paid broker is introduced.
- **Owner action:** no merge/release requested. Existing GitHub App registration and `COUNCIL_GITHUB_APP_CLIENT_ID` are already owner-configured; verify workflow execution before calling sign-in functional.

PR #86 owns these claim areas for this stacked authentication slice: `collaboration`, `updater`, `sync`, and `rules`. Keep those claims visible while PR #86 is open; the implementation is not production-ready until CI and real Android round-trip validation pass.
