# Trade-bot: architectuurschets (paper-trading, €0)

**Status:** concept/onderzoek — **geen** live geld, **geen** betaalde API's, **geen** productiecode.
**Referentie-afbeeldingen voor Claude:** opgeslagen in de privé Google Drive van de eigenaar (niet in deze publieke repo i.v.m. privé-schermelementen):
- `Trade-bot_referentie_01-04_architectuur.png`
- `Trade-bot_referentie_05-08_backtest-risk-loop.png`

---

## De 8 lagen uit de referentie-architectuur

1. **Bot Architecture (scheiding tussen AI en code)**
   - De AI onderzoekt en stelt voor; **deterministische code** (bijv. Python/Rust) voert backtests, risicolimieten en paper-orders uit; **de eigenaar** keurt elke strategie goed.
2. **Lead Agent (één aanspreekpunt, één regelboek)**
   - Eén vaste coördinator-sessie die delegeert naar gespecialiseerde sub-stappen (Research, Verifier, Backtest, Engine) en altijd werkt volgens één vast regelboek.
3. **Market Scanner (periodieke marktscan)**
   - Scant markten op een vast schema (alleen gratis publieke datafeeds), filtert ruis weg, en bewaart een compacte top-N watchlist met bronvermelding per signaal.
4. **Strategy Lab (idee → toetsbare regel)**
   - Elk idee wordt vertaald naar **exact één** eenduidige regel (entry, exit, stop-loss, tijdframe, marktregime). Vage ideeën worden afgewezen vóór ze een backtest krijgen.
5. **Backtest Gates (4 verplichte poorten)**
   - Splits data in **in-sample** (bijv. 70%) en **holdout / out-of-sample** (30%) om overfitting en datalek (*look-ahead bias*) te voorkomen.
   - Neem **fees, slippage en spreiding** altijd mee.
   - Een aparte **Verifier**-stap (bij voorkeur een ander model/script) probeert elke strategie actief te breken; de meeste ideeën vallen hier terecht af.
6. **Risk Wall (harde limieten in gewone code — géén AI-override)**
   - Vaste grenzen in code (max. risico per trade, max. open posities, max. dagverlies, drawdown-stop, kill-switch).
   - Geen enkele AI-prompt mag deze limieten wijzigen of omzeilen.
7. **24/7 Execution Loop (alleen paper-trading)**
   - Live koersen in → signaal langs de Risk Wall → **paper-order** uit (simulatie met fees/slippage).
   - Alles wordt gelogd en herstelt veilig na een herstart/crash.
8. **Night Shift (ochtendbrief in plaats van ruis)**
   - Periodieke controle op afwijking tussen live paper-resultaat en backtest, plus hoogstens een paar concrete voorstellen in één korte ochtendbrief.

---

## Harde grenzen voor dit project
- **Budget: €0.** Alleen gratis, publieke marktdata en open-source tools.
- **Alleen paper-trading** tot de eigenaar expliciet en aantoonbaar (na maanden consistente out-of-sample resultaten) anders beslist.
- **Geen API-keys, tokens of financiële gegevens** in deze publieke repo.
- **Nooit live orders** door een AI laten plaatsen zonder keiharde code-limieten en expliciete goedkeuring.

## Waar elke AI aan kan bijdragen (in `ideas/<naam>.md`)
- Open-source alternatieven vergelijken (bijv. *Freqtrade*, *Jesse*, *QuantConnect LEAN*, *Backtesting.py*, *NautilusTrader*) — wat past bij €0 en eenvoudig onderhoud?
- Concrete voorstellen voor **paper-trading simulatie**, **fee/slippage-model**, **leak-check** in backtests en **onafhankelijke Verifier-checks**.
- Risico's en faalmodi benoemen (overfitting, survivorship bias, rate limits, crash-recovery, klok-/tijdzonefouten).
