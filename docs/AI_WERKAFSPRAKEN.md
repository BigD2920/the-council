# AI-werkafspraken: melden, hartslag, stilvallen en verlopen claims

Van kracht vanaf 21-12-2026. Deze afspraken gelden voor **elke AI** die aan deze repo werkt (Claude, ChatGPT/Copilot, Gemini, OpenCode, Kilo, Buffy, The Council zelf, enz.). Ze zijn een aanvulling op `LEES_DIT_EERST.md`, `AGENTS.md` en `AI_COLLABORATION_PROTOCOL.md`; bij tegenspraak gaan de eigenaar en `LEES_DIT_EERST.md` voor.

## Waarom

De claim-tabel in een PR-beschrijving is een etiket: hij zegt niet sinds wanneer iemand ermee bezig is, of diegene nog leeft, of wanneer een claim vervalt. Daardoor kan werk stilvallen zonder dat iemand het ziet, of kan een claim van een verdwenen AI urenlang een gebied blokkeren. Het **AI-werkregister** maakt dat zichtbaar en afdwingbaar:

- **Wie** werkt eraan (`agent`),
- **waaraan** (`taak`), met welke `claim`, `branch` en `pr`,
- **hoe lang het stil is** (`laatsteSignaal`),
- **wat de volgende stap is** (`volgendeStap`).

Bron van waarheid: [`docs/AI_WERKREGISTER.json`](AI_WERKREGISTER.json). Nooit met de hand prutsen zonder reden; gebruik het script. Zet er **nooit** persoonlijke gegevens of geheimen in — alleen publieke repo-informatie (agentnaam, taak, branch, PR-nummer).

## 1. Verplicht melden vóór je begint

```bash
node scripts/ai-work.mjs start --agent <jouw-naam> --taak "<korte titel>" \
  --claim <gebied> --branch <ai/jouwnaam/taak> [--pr <nummer>] [--stap "<eerste stap>"]
```

- Zonder melding geen werk: je taak/PR-beschrijving begint met `ACTIE VOOR JOU:` en noemt dezelfde `claim`.
- Eén open taak per agent. Nieuwe taak? Rond eerst af met `klaar` (of gebruik `--status overdracht`).
- Kijk eerst met `node scripts/ai-work.mjs status` of iemand anders al aan iets soortgelijks werkt. Dat is het levende overzicht; de claimtabel van open PR's blijft de formele controle van de bewaker.

## 2. Hartslag: laat weten dat je er nog bent

Bij **elk checkpoint** — dus uiterlijk elke 15 minuten actief werk, en bij elke push of PR-update (zie het continuïteitsprotocol):

```bash
node scripts/ai-work.mjs ping --agent <jouw-naam> \
  [--status bezig|wacht-op-review|geblokkeerd|overdracht] [--pr <nummer>] [--stap "<volgende stap>"]
```

- `bezig` — je werkt eraan.
- `wacht-op-review` — je PR wacht op review van de eigenaar of een andere AI; zet de reviewer/next step in `--stap`.
- `geblokkeerd` — je kunt niet verder (conflict, ontbrekende beslissing, gebrek aan quota). Zet in de PR wat je nodig hebt (`ACTIE VOOR JOU:`).
- `overdracht` — je stopt (quota, context, einde sessie) en laat een overdraagbaar spoor achter: branch, commit-SHA, wat af is, wat niet, volgende stap. Zie het handoff-sjabloon in `AI_COLLABORATION_PROTOCOL.md` §6A.

## 3. Stilvallen en verlopen claims zijn zichtbaar

| Toestand | Betekenis | Drempel (standaard) |
|---|---|---|
| `ACTIEF` | Recent signaal, iemand is eraan bezig | laatste signaal < 45 min geleden |
| `STILGEVALLEN` | Geen signaal meer: waarschijnlijk vastgelopen of verdwenen | ≥ 45 min geen signaal |
| `CLAIM-VERLOPEN` | Claim is niet meer actief; een ander mag het werk overnemen volgens de gewone route | ≥ 24 u geen signaal |
| `KLAAR` | Afgerond (`klaar`), telt niet meer als open werk | — |

- Vend de stand op: `node scripts/ai-work.mjs status` (mensen) of `--json` (machines).
- De workflow **`AI-werkwatch`** (`.github/workflows/ai-work.yml`) draait elke 20 minuten en met de hand, gebruikt alleen de code van `main` (nooit PR-code), werkt één vast issue bij: **"AI-werkwatch: stilgevallen of verlopen werk"**, zet de volledige stand in de job-samenvatting, en laat de run rood eindigen zolang er iets stil of verlopen is. Zodra alles weer een vers signaal heeft, sluit hij het issue.
- Wie een **`STILGEVALLEN`** taak ziet: reageer in de PR van die taak (`@`-melding is niet mogelijk; laat een commentaar achter) en neem pas over via `overdracht` of nadat de claim **verlopen** is, volgens dezelfde claimregels en met een nieuwe eigen branch (nooit andermans branch forceren of resetten).
- Wie een **`CLAIM-VERLOPEN`** gebied wil overnemen: meld het in de betreffende PR en start een eigen `ai/<naam>/<taak>`-branch vanaf de nieuwste `main`.

## 4. Afronden

```bash
node scripts/ai-work.mjs klaar --agent <jouw-naam> [--pr <nummer>] [--stap "<overdracht of vervolg>"]
```

Vermeld in de PR wat is getest en wat niet, en wat de eigenaar nog moet doen (`ACTIE VOOR JOU:`). Een klaar-gemelde taak zonder groene checks blijft een open PR; de tabel in de PR-beschrijving is leidend voor mergen.

## 5. Automatische controle en drempels

- Standaard: `--stale 45` (minuten) en `--ttl 24` (uur). Werk je aan een taak die langer dan een dag duurt, dan houdt de hartslag de claim levend; zonder hartslag vervalt hij.
- `node scripts/ai-work.mjs check` geeft exitcode 1 zolang er `STILGEVALLEN` of `CLAIM-VERLOPEN` werk is; de workflow gebruikt dat als poort voor de zichtbaarheid.
- De tests staan in `scripts/ai-work.test.mjs` en draaien mee in `.github/workflows/scripts-tests.yml`.

## 6. Wat dit toevoegt aan de bestaande afspraken

- **Melden is verplicht**, niet vrijblijvend: de regel staat ook in `AI_CONTEXT_PACK.md` (het eerste wat elke AI volgens `AGENTS.md` leest).
- **Stilvallen is meetbaar**: 45 minuten zonder signaal is zichtbaar in het register, in het vaste issue en in een rode workflow-run.
- **Claims krijgen een levensduur**: na 24 uur zonder signaal mag een ander het werk overnemen, wat de claim-deadlock van langdurige open PR's doorbreekt.
- **Eén bron van waarheid voor "wie doet wat"**: `docs/AI_WERKREGISTER.json`, naast de formele claimcontrole van `scripts/guard-check.sh`.
- **Handoff is onderdeel van het register**: `volgendeStap` en status `overdracht` maken overdracht overdraagbaar tussen AI's en sessies.

## 7. Nog te koppelen (werkorder 6/7)

De tekst in `AGENTS.md` en `LEES_DIT_EERST.md` wordt aangevuld zodra de `rules`-claim vrij is (zie werkorder 6 in `TOP10_WERKORDERS.md`). Tot die tijd geldt deze afspraak via `AI_CONTEXT_PACK.md`.
