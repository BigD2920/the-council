# Brainstorm: Trade Bot (idee van de eigenaar, 26-12-2026)

## Wat de eigenaar wil
Een trade bot bouwen. Details (markt, exchange, strategie, paper vs live) nog te bepalen.

## Mogelijke richtingen
1. **Crypto (spot/futures)** — exchanges met gratis API (Binance, Kraken, Coinbase). Goed voor paper-trading en backtesting. Risico: volatiliteit, liquidatie.
2. **Aandelen/ETF** — brokers met paper-trading (Alpaca, Interactive Brokers). Regulering strenger, maar stabielere markten.
3. **Forex** — OANDA/IG, hoge leverage, hoge risico.
4. **Arbitrage** — prijsverschillen tussen exchanges; lage marge, hoge frequentie, complex.

## Architectuur (gratis, €0)
- **Data**: gratis marktdata (Binance WebSocket, Yahoo Finance, Alpha Vantage free tier).
- **Backtesting**: Python + pandas + vectorbt/backtrader (gratis).
- **Live**: paper-trading eerst (Alpaca paper of Binance testnet), daarna live met kleine bedragen.
- **Opslag**: SQLite (lokaal) of Google Sheets (zoals JobHunter).
- **UI**: webapp of The Council-integratie (aparte app in ai-software-studio).

## Risico's
- Geen enkele bot garandeert winst; overfitting op historische data.
- API-keys en secrets: nooit in publieke repo (the-council is publiek!).
- Rate limits en API-kosten (gratis tiers hebben limieten).
- Regulering: sommige landen verbieden geautomatiseerd traden zonder licentie.

## Volgende stap
Eigenaar kiest: markt + exchange + strategie + paper/live. Dan maak ik een spec in docs/specs/ en een taak in #357-stijl.

## Niet nagekeken
- Bestaande trade-bots in de privé-repo (zoeken in ai-software-studio).
- Juridische aspecten per land.