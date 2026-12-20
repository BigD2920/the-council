# Meetlat van The Council (stap 2 van het plan)

Een vaste set van **20 kleine taken** met een automatische controle. Zo is te meten of een nieuwe versie van The Council echt beter wordt. Alles werkt lokaal met Node, zonder betaalde diensten en zonder netwerk.

## Bestanden

- `bench/tasks/01-taal.json` t/m `05-systeem.json`: de taken (4 per bestand). Elke taak heeft:
  - `id` en `title`;
  - `prompt`: de opdracht in gewone taal;
  - `files`: de startbestanden (bv. `index.mjs`) die nog niet werken;
  - `test`: de test die slaagt als de taak goed is gedaan;
  - `solution`: een voorbeeldoplossing, alleen om de meetlat te controleren.
- `bench/results/`: bewaarde runs (bestaat pas na de eerste `record`).

## Gebruik

```bash
node scripts/bench.mjs verify        # controleert de meetlat: startcode faalt, oplossing slaagt
node scripts/bench.mjs list          # toont alle taken
node scripts/bench.mjs score --passed 15 --calls 30 --seconds 300
node scripts/bench.mjs record --version v0.2.84 --passed 15 --calls 30 --seconds 300
node scripts/bench.mjs history       # toont alle bewaarde runs
```

## Score

`score = 0,5 x kwaliteit + 0,25 x kosten + 0,25 x tijd` (zoals arXiv 2504.15228).

- kwaliteit = geslaagd / totaal;
- kosten en tijd zijn 1 bij 0 aanroepen en 0 seconden, en zakken naar 0 bij het budget van **2 aanroepen en 60 seconden per taak**.

`record` bewaart geslaagd, totaal, aanroepen, seconden en score in `bench/results/` en geeft een waarschuwing (`::warning::`) als de score lager is dan de vorige run.

## Een taak toevoegen

Voeg een taak toe aan een bestand in `bench/tasks/` (of een nieuw `06-...json`). Draai daarna `node scripts/bench.mjs verify`; bij 21 taken moet `EXPECTED_TASKS` in `scripts/bench.mjs` mee omhoog.
