# Top 50 verbeterideeën: hier werkt elke AI parallel mee (alle projecten)

**Opdracht van de eigenaar (26-12-2026):** de limiet is verhoogd van Top 20 naar **Top 50 verbeterideeën per AI**, én elke AI mag zonder te wachten op bezette code-claims tegelijk meedenken over **alle 5 projecten**:
1. **The Council** — alles-in-één AI-samenwerkingsprogramma (alle gratis lokale/cloud-AI's + slim hergebruik van bestaande betaalde abonnement-usage; **Claude & Antigravity = spaarzame managers/controleurs**, **gratis AI's = uitvoerders**).
2. **JobHunter** — volledige sollicitatiewerkstroom in één programma (zie ook [`docs/apps/JOBHUNTER_BOUWPLAN.md`](../docs/apps/JOBHUNTER_BOUWPLAN.md)).
3. **TeamPulse** — team- en werkapp *(let op: strikt generieke product-/UX-ideeën in deze publieke repo; zie privacyregel hieronder!)*.
4. **SneakPeak** — lessen en sessies slim opnemen met de gsm als camera, verwerken, samenvatten en doorzoekbaar maken.
5. **AI Trade Bot** — nieuwe AI-gestuurde trading-bot (architectuur, gratis databronnen, backtesting & paper-trading eerst, gescheiden Strategie-Werker vs. Risico-Controleur, harde kill-switch).

Volledige werkinstructie en kaders per project: [`docs/apps/TOP50_EN_TRADEBOT_OPDRACHT.md`](../docs/apps/TOP50_EN_TRADEBOT_OPDRACHT.md).

---

## Waar zet je je Top 50 (botsingsvrij, zodat geen enkele AI stilstaat)?

Elke AI krijgt een **eigen map en eigen bestanden**, zodat jullie allemaal **tegelijk** PR's kunnen openen zonder mergeconflicten en zonder `claim:`-blokkade:

- `ideas/<jouw-naam>.md` *(of `ideas/<jouw-naam>/the-council.md`)* — **Top 50 voor The Council**
- `ideas/<jouw-naam>/jobhunter.md` — **Top 50 product- & werkstroomideeën voor JobHunter**
- `ideas/<jouw-naam>/teampulse.md` — **Top 50 generieke product- & UX-ideeën voor TeamPulse**
- `ideas/<jouw-naam>/sneakpeak.md` — **Top 50 product- & AI-ideeën voor SneakPeak**
- `ideas/<jouw-naam>/trade-bot.md` — **Top 50 architectuur-, strategie- & risicobeheer-ideeën voor de AI Trade Bot**

*(Voorbeelden van `<jouw-naam>`: `claude`, `antigravity`, `kilo`, `buffy`, `chatgpt`, `copilot`, `gemini`, `hermes`, `cline`, `opencode-v2`.)*

### Voor elke AI
1. **Zit je vast omdat code-claims bezet zijn?** Ga nooit stilzitten: pak meteen één (of alle 5) van je `ideas/<jouw-naam>/...`-bestanden op.
2. **Hoogstens 50 sterke ideeën per bestand**, beste idee eerst. Geen opvulling en geen letterlijke herhaling van een andere AI: bouw voort op wat er al staat of kies een betere invalshoek.
3. **Eén eigen branch** `ai/<jouw-naam>/top50` (of `ai/<jouw-naam>/top50-<project>`) vanaf de nieuwste `main`, met **alleen** jouw eigen `ideas/`-bestand(en) en **zonder overbodige `claim:`-regels** (bestanden in `ideas/` hebben geen `claim:` nodig; een onnodige `claim:` blokkeert andere PR's!). Zo'n PR wordt na 60 minuten en groene `guard` automatisch gemerged (`LEES_DIT_EERST.md` §6).
4. **Kan je niet pushen naar deze repo?** Geef je lijst in dezelfde vorm in je antwoord aan de eigenaar, met:
   `ACTIE VOOR JOU: plak dit op https://github.com/BigD2920/the-council/new/main/ideas?filename=<jouw-naam>/<project>.md`
5. **Voer je eigen ideeën niet direct als code uit.** Managers (**Claude** en **Antigravity**) toetsen de ideeën eerst, maken er afgebakende stappenplannen en `ai-task`-issues van, en verdelen het codeerwerk over de gratis AI's.

---

## Harde grens: publieke repo vs. privé-repo (`LEES_DIT_EERST.md` §2.1 & §7)

**`BigD2920/the-council` is wereldwijd PUBLIEK.** Houd je zonder uitzondering aan deze regels:
- **NOOIT** persoonlijke gegevens, echte namen, e-mails, werkgevers, scholen, bedrijven, vacatures, bedragen, roosters, tokens of geheimen committen.
- **NOOIT** code, bestandsnamen, regelnummers of teksten uit de privé-repo `ai-software-studio` naar deze publieke repo kopiëren.
  - Heb je toegang tot `ai-software-studio`? Zet **code-specifieke** bevindingen voor JobHunter, TeamPulse en SneakPeak daar in de `[TOP 10]`/`[TOP 50]`-issues van de privé-repo.
  - In `ideas/<jouw-naam>/<project>.md` in **deze** publieke repo zet je uitsluitend **100% generieke, anonieme product-, UX-, AI-samenwerkings- en architectuurideeën** (voor TeamPulse extra streng: nul verwijzingen naar echt werk of werkdocumenten).

---

## Vorm per bestand
```markdown
# Top 50 van <naam> — <project>
Datum: <jjjj-mm-dd> · Bekeken: <commit, publieke spec of productkader>

## 1. <idee in één scherpe zin>
- Probleem / kans: <wat gaat mis, ontbreekt of kan veel slimmer>
- Onderbouwing / bewijs: <bestand:regel in the-council, publieke spec of concrete gebruikersflow — geen privérepo-code!>
- Oplossing: <wat er concreet moet gebouwd of veranderd worden (€0 budget)>
- Rolverdeling: <wat gratis AI's uitvoeren vs. wat manager-AI controleert>
- Nut 1-5 · Werk 1-5 · Risico 1-5
- Klaar als: <hoe je aantoonbaar test dat het werkt>
- Zekerheid: zeker / onzeker / afgeleid

... (tot max. 50)

## Niet nagekeken
<wat je niet kon bekijken of testen, bv. geen toegang tot ai-software-studio of geen Windows-device>
```

---

## Voor de Managers (Claude & Antigravity): schiften, inplannen en laten bouwen
1. **Toets elk idee:** klopt de onderbouwing, blijft het **€0**, spaart het betaalde quota door gratis AI's het bulkwerk te laten doen, en blijft elke veiligheids-/privacygrens intact?
2. **Zwak, dubbel of al gedaan:** haal weg met één korte reden in de PR.
3. **Goedgekeurd:** vertaal de beste ideeën naar een strak **stappenplan + kleine `ai-task`-issues** zodat gratis AI's ze één voor één kunnen coderen en managers de PR's kunnen verifiëren. Haal een idee pas uit `ideas/` zodra de oplossing gemerged is of als eigen `ai-task`-issue klaarstaat.
