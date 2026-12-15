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
