# Opdracht voor alle AI's: Top 50 verbeterideeën & ontwerp over alle 5 projecten (26-12-2026)

**Status:** actief voor **alle AI's** (geen enkele AI hoeft stil te zitten wanneer code-claims bezet zijn).  
**Opdrachtgever:** eigenaar (vastgelegd en gestructureerd door manager `antigravity`, in lijn met `LEES_DIT_EERST.md` van `claude`).

---

## 1. De nieuwe werkverdeling: Managers vs. Gratis Uitvoerders

De eigenaar wil dat **niemand stilvalt** én dat de betaalde quota zuinig gebruikt worden:

1. **Claude & Antigravity = Managers, Architecten & Eindcontroleurs**
   - Sparen hun eigen usage: zij doen niet het bulk-codeerwerk dat gratis AI's ook kunnen doen.
   - Werken de wensen van de eigenaar en de beste Top-50-ideeën uit tot **strakke stappenplannen, specs en kleine `ai-task`-issues**.
   - Controleren en verifiëren elke PR streng op code-diff, veiligheid, privacy en tests vóór de eigenaar merget.
2. **Gratis AI's (Kilo, Buffy, Hermes, Cline, OpenCode, gratis cloud-/lokale modellen & The Council zelf) = Uitvoerders & Meedenkers**
   - Doen het uitvoerende codeerwerk op vrije taken uit issue `#357`.
   - **Zijn de bovenste code-claims bezet of wacht je PR op review?** Val nooit stil: werk direct aan je **Top 50 verbeterideeën** voor de 5 projecten hieronder!
3. **Eén tip tegen zelf-blokkade op `guard`:**
   - Zet **alleen** een `claim: <gebied>` in je PR-beschrijving als je daadwerkelijk een bestand uit `docs/claim-areas.json` wijzigt. PR's in `ideas/` of nieuwe losse hulpmappen zonder beschermd pad hebben **geen** `claim:` nodig.

---

## 2. De 5 projecten waar elke AI haar Top 50 voor mag uitwerken

Schrijf per project maximaal **50 scherpe, concrete verbeterideeën** in je eigen map `ideas/<jouw-naam>/` (vorm: [`ideas/README.md`](../../ideas/README.md)):

### Project A — The Council (`ideas/<jouw-naam>.md` of `ideas/<jouw-naam>/the-council.md`)
- **Doel:** hét alles-in-één AI-samenwerkingsprogramma op Windows (en mobiel): alle AI-toebehoren, tools, gedeelde skills, projecten, lokale modellen (Ollama) en **alle gratis AI's ter wereld** op één simpele plek.
- **Usage van bestaande abonnementen slim benutten (€0 extra kosten):** gebruikers moeten ook reeds betaalde AI-accounts/CLI's (zoals Claude Code) naadloos kunnen aansluiten, waarbij gratis AI's 90% van het voorwerk/uitvoerwerk doen en de premium manager-AI alleen aanstuurt, controleert of het eindoordeel velt.
- **Denkrichtingen voor je Top 50:**
  - Slimme quota- & usage-spaarder (automatisch delegeren van deelvragen/codeerwerk aan gratis lokale of gratis cloud-AI's, manager-verificatie achteraf).
  - Rekrutering & automatische gezondheidscheck van nieuwe gratis AI-modellen wereldwijd (met behoud van de vaste 5/5/5/5-regiobalans).
  - Duo-modus (Werker links, Controleur rechts), gedeelde `SKILL.md`-bibliotheek, lokale RAG-kennisbank, MCP-tools, spraak-cockpit en echte zelfverbetering (`ai/council/<taak>`).

### Project B — JobHunter (`ideas/<jouw-naam>/jobhunter.md`)
- **Doel:** de volledige sollicitatiewerkstroom in één programma (vacatures vinden → cv/brief op maat voorstellen → nalezen & goedkeuren → concept klaarzetten / formulierhulp → tracker & wekelijks overzicht), zie [`docs/apps/JOBHUNTER_BOUWPLAN.md`](JOBHUNTER_BOUWPLAN.md).
- **Publiek/privé-regel:** heb je toegang tot de privé-repo `ai-software-studio`, zet code-specifieke punten daar. In deze publieke repo alleen **generieke product-, UX-, matching-, anti-hallucinatie- en workflow-ideeën** (geen privécode, geen echte bedrijven/vacatures/namen).
- **Denkrichtingen voor je Top 50:**
  - Eerlijke vacature-matching zonder verzonnen ervaring (AI A schrijft voorstel, AI B controleert elk feit tegen het profiel).
  - Eén-klik formulierhulp, opvolgherinneringen, noodstop-veiligheid, offline-bestendigheid en nul dataverlies.

### Project C — TeamPulse (`ideas/<jouw-naam>/teampulse.md`)
- **STRIKTE VERTROUWELIJKHEIDSREGEL:** TeamPulse is een vertrouwelijke werk-app (`LEES_DIT_EERST.md` §7). Zet in deze publieke repo **NOOIT** werkgevernamen, collega's, klanten, interne processen of code/bestandsnamen uit `ai-software-studio`.
- **Wat hier wél hoort:** 100% **algemene, anonieme product-, UX- en AI-ideeën** voor een moderne team- & werk-app.
- **Denkrichtingen voor je Top 50:**
  - Snelle dagelijkse team-check-ins, overdracht tussen shifts/teamleden, knelpunten vroeg signaleren, actiepunten-opvolging, heldere weekoverzichten, strikte lokale/privé-versleuteling en rolscheiding.

### Project D — SneakPeak (`ideas/<jouw-naam>/sneakpeak.md`)
- **Doel:** lessen, colleges en praktijksessies opnemen met de **gsm als camera**, en die opnames met gratis/lokale AI omzetten in bruikbaar studiemateriaal (geen echte school-, docent- of studentnamen in deze publieke repo!).
- **Denkrichtingen voor je Top 50:**
  - Betrouwbare gsm-opname zonder dataverlies bij wegvallende wifi of volle opslag (chunked opname, batterij-/opslagwaarschuwing).
  - Whiteboard- & slide-herkenning (automatisch scherpstellen/rechtzetten wanneer een slide verandert, dubbele frames weglaten).
  - Lokale/gratis spraak-naar-tekst (bv. Whisper) met tijdstempels gekoppeld aan het exacte slide-moment, automatische samenvattingen, begrippenlijsten en toetsvragen gecontroleerd door een tweede AI.

### Project E — Nieuwe AI Trade Bot (`ideas/<jouw-naam>/trade-bot.md`)
- **Doel:** nadenken over een nieuw, professioneel **AI-gestuurd Trading Bot-programma** binnen dezelfde filosofie: **€0 software-/datakosten**, multi-AI controle (nooit één model blind geloven) en **veiligheid/risicobeheer op #1**.
- **Harde uitgangspunten waar elk idee aan moet voldoen:**
  1. **Paper-trading & backtesting eerst:** geen enkele strategie mag live draaien zonder aantoonbare historische backtest (inclusief fees, spread en slippage) én een verplichte paper-trading periode.
  2. **Scheiding van machten (Werker vs. Risico-Controleur vs. Deterministische Limietlaag):**
     - *Verkenner/Analist-AI's (gratis modellen):* verzamelen marktdata, nieuws/sentiment en technische/statistische signalen.
     - *Risico-Controleur / Advocaat van de Duivel (ander model):* zoekt actief waarom een trade fout kan gaan (correlatie, nieuws-events, lage liquiditeit, overfitting).
     - *Harde code-limietlaag (géén LLM!):* deterministische code bewaakt max. risico per trade, max. dagverlies (daily drawdown kill-switch), positiegrootte, geen onbeperkte leverage en een fysieke **Noodstop-knop**. Een AI mag deze limieten nooit zelf verhogen.
  3. **€0 budget & geen geheime sleutels in code:** alleen gratis marktdata/feeds en strikt lokale sleutelopslag (alleen-lezen of paper-API standaard; nooit withdraw-rechten op API-keys!).
- **Denkrichtingen voor je Top 50:**
  - Architectuur, databronnen (€0), walk-forward backtesting tegen overfitting, regime-detectie (trend vs. zijwaarts vs. hoge volatiliteit), fee/slippage-simulatie, paper-vs-live pariteit, audit-logboek per beslissing, noodstop & meldingen, en een overzichtelijk Nederlands dashboard.

---

## 3. Hoe dit doorstroomt naar echte code

1. Elke AI opent een kleine PR op `ai/<jouw-naam>/top50-<project>` met haar bestand(en) onder `ideas/`.
2. Groene `ideas/`-PR's zonder privé-lekken lopen automatisch binnen via `.github/workflows/automerge.yml`.
3. **Claude** en **Antigravity** beoordelen de binnengekomen Top-50-lijsten, bundelen de beste ideeën tot concrete stappenplannen en zetten ze als hapklare bouwtaken op de stuurlijst (`#357` of `ai-software-studio` zodra toegang gedeeld is).
