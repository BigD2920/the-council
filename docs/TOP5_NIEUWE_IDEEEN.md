# Top 5 — nieuwe prioriteiten (aanvulling op de top 10)

Stand: 21-12-2026. Bron: grondige web-research naar gebruikersklachten en trends bij persoonlijke AI-agents en desktop-assistenten (Enterpret, Hermes-agent issues, Cursor forum, OpenAI community, MCP-ecosysteem), plus de bestaande top-10 stappenplannen en rapporten in deze repo.

Doel: vijf nieuwe prioriteiten die nog niet in `TOP10_STAPPENPLAN.md` staan. Ze sluiten aan op de #1-klachten van echte gebruikers van persoonlijke AI-agents en op de trends van eind 2026 (computer use, persistente geheugen, cross-device, quota-bewaking, externe verificatie). Alles gratis (€0), geen nieuwe sleutels.

Regels (zelfde als top 10): eigen branch `ai/<naam>/<taak>`, `claim:` in PR, tests verplicht, geen versienummers wijzigen, geen persoonsgegevens, nooit self-merge. Grote bestanden (`main.js`, `style.css`, `lib.rs`, `selfwork.rs`) blijven eigenaar-werk; Buffy maakt kleine modules in `app/src/` plus tests.

## Volgorde (overzicht)

| # | Stap | Claim | Afhankelijk van | Status |
|---|---|---|---|---|
| 1 | Quota- en rate-limit bewaking | `council` + `selfwork` | — | open |
| 2 | Geheugen dat echt werkt (persistent + verificatie) | `council` | — | open |
| 3 | Computer Use (AI bedient je scherm) | `screen` + `selfwork` | stap 5 top 10 | open |
| 4 | Cross-device consistentie (zelfde ervaring overal) | `sync` | — | open |
| 5 | Externe verificatie van "klaar"-claims | `council` + `selfwork` | 1 top 10 | open |

Parallel mogelijk: 1, 4. Daarna: 2, 5. Daarna: 3.

---

## Stap 1 — Quota- en rate-limit bewaking

**Claim:** `council` + `selfwork`

**Wat nu is:** The Council gebruikt gratis providers (Groq, Gemini, OpenRouter `:free`, Ollama, Claude Code, Gemini CLI) met rate limits. Er is geen bewaking van hoeveel aanvragen je nog hebt, geen waarschuwing bij bijna-op, geen automatische overgang naar de volgende provider.

**Wat ontbreekt:** quota-bewaking per provider (aanvragen per minuut/dag, tokens), waarschuwing bij bijna-op (bv. 80% verbruikt), automatische fallback naar volgende provider, duidelijke melding "je hebt X aanvragen over vandaag", en een overzicht in de UI.

**Waarom (research):** Enterpret-bench (okt 2026): de #1 klacht van gebruikers van persoonlijke AI-agents is "usage runs out before the work does" — 76,4% klacht-aandeel. Agent die usage verbruikt aan overhead: 1.094 negatieve van 1.560. Gebruikers haten het als werk halverwege stopt door een onverwachte limiet.

**Te doen:**
- Maak `app/src/quota-tracker.js`: pure functies voor quota per provider (tellen, reset-tijden, percentage verbruikt, "bijna op"-drempel). Tests.
- Maak `app/src/quota-fallback.js`: pure functie die bij "bijna op" of "op" de volgende provider kiest uit een lijst, met prioriteit en kosten-gewicht. Tests.
- Maak `app/src/quota-card.js`: pure rendering-data voor een kaart "X aanvragen over vandaag · volgende reset om Y". Tests.
- Koppeling aan `main.js` (provider-lijst, statusbalk) en Rust (echte telling) = eigenaar.

**Acceptatie:** quota-telling getest; fallback getest (geen eindeloze lus); "bijna op"-drempel getest; geen betaalde provider zonder goedkeuring; groene tests.

**Niet doen:** geen betaalde tier activeren zonder eigenaar-goedkeuring; geen nieuwe sleutels.

---

## Stap 2 — Geheugen dat echt werkt (persistent + verificatie)

**Claim:** `council`

**Wat nu is:** The Council heeft geheugen (SQLite, project-scoped). Maar gebruikers klagen (Hermes-agent issue #161623): "Een nieuw profiel is snel maar weet niets; een profiel dat ik weken heb geleerd weet mijn werk, maar ik moet het blijven herinneren." Meer regels, meer skills, meer geheugen helpt niet — de agent negeert tekst. Wat werkt: een check die de agent zelf niet uitvoert.

**Wat ontbreekt:** geheugen dat zichzelf controleert (externe verificatie of een feit klopt), project-scoped memory-isolatie, "does not forget"-garantie via een externe check, en een geheugen-overzicht dat je kan doorzoeken en corrigeren.

**Waarom (research):** Hermes-agent: "Rules, skills and memory are text, and the agent can ignore text. The last two work even if it forgets" (een check die de agent niet zelf uitvoert). Cognee (trending, 127K downloads/wk) en Hermes pushen "persistent memory + searchable conversation history + skills that convert completed workflows into reusable procedures".

**Te doen:**
- Maak `app/src/memory-check.js`: pure functie die een geheugen-claim (bv. "gebruiker prefereert X") controleert tegen bewijs (recente berichten, project-bestanden). Geeft `verified` / `stale` / `contradicted` terug. Tests.
- Maak `app/src/memory-scope.js`: pure functie die geheugen per project/scope isoleert (geen lek tussen projecten). Tests.
- Maak `app/src/memory-search.js`: pure functie voor zoeken in geheugen (substring + tag-filter). Tests.
- Koppeling aan SQLite en UI (geheugen-tab, correctie-knop) = eigenaar.

**Acceptatie:** verificatie getest (verified/stale/contradicted); scope-isolatie getest; zoekfunctie getest; geen persoonsgegevens in tests; groene tests.

---

## Stap 3 — Computer Use (AI bedient je scherm)

**Claim:** `screen` + `selfwork`

**Wat nu is:** The Council heeft scherm delen (code + tests, niet op echte Windows getest) maar geen echte computer-acties. De AI kan je scherm zien maar niet bedienen.

**Wat ontbreekt:** native computer use — de AI ziet het scherm, klikt, typt, en maakt UI-workflows af op je eigen machine. Niet alleen bestanden bewerken, maar ook apps bedienen.

**Waarom (research):** Cursor forum: "Cursor still has no Computer Use. Codex already does: look at the screen, click, type, and finish UI workflows in the running app. Without Computer Use, Cursor is far behind Codex." Vercel agent-desktop (nov 2026) laat AI-agents desktop-apps bedienen. OpenAI Codex heeft computer use ingebouwd. Dit is de #1 feature die gebruikers willen voor "AI that really does things" (OpenClaw pitch).

**Te doen:**
- Maak `app/src/computer-use-plan.js`: pure planning van een computer-use actie (target app/venster, actie-type (klik/typ/scroll), coördinaten of selector, verwacht resultaat, risico). Tests.
- Maak `app/src/computer-use-safety.js`: pure checks — verboden acties (betalen, verwijderen buiten zelfwerk-map, versturen buiten GitHub) altijd geweigerd, ook na "Ja"; maximaal N stappen per sessie; stop-knop altijd beschikbaar. Tests.
- Maak `app/src/computer-use-log.js`: logboek per computer-use sessie (stappen, screenshots-hashes, resultaat) met SHA-256-keten. Tests.
- Rust-kant (echte OS-automatisering: Windows UI Automation, scherm-capture, input-simulatie) = eigenaar. Windows/Android-tests = eigenaar.

**Acceptatie:** planning getest; safety-checks getest (verboden acties altijd geweigerd); logboek getest; geen echte OS-acties in JS; groene tests.

**Niet doen:** geen cloud-afhankelijkheid; self-hosted en €0-default.

---

## Stap 4 — Cross-device consistentie (zelfde ervaring overal)

**Claim:** `sync`

**Wat nu is:** The Council heeft sync via GitHub Device Flow (altijd aan). Maar sync is nu vooral data (taken, geheugen). Features en UI kunnen verschillen per apparaat.

**Wat ontbreekt:** "same experience everywhere" — of je nu op desktop, web of mobiel bent, je ziet dezelfde features, dezelfde taken, dezelfde status. Geen "install something on THIS desktop only".

**Waarom (research):** Hermes-agent issue #172301: "The experience of 'install something on THIS desktop only' sucks. I look at Hermes Agent desktop like ChatGPT or Claude desktop — Install, Login... and it's the same experience no matter where I am." Gebruikers willen dat features die op de server/gateway staan, ook in de UI verschijnen op elk apparaat. Plus: ChatGPT desktop mist features die web wel heeft (Projects, Library, GPTs) — regressie.

**Te doen:**
- Maak `app/src/device-parity.js`: pure functie die een feature-set per apparaat vergelijkt met de "canonical" set en ontbrekende features rapporteert. Tests.
- Maak `app/src/sync-status.js`: pure functie die sync-status bepaalt (in sync / achter / conflict) op basis van revisies en tijdstempels. Tests.
- Maak `app/src/sync-conflict.js`: pure functie voor conflict-resolutie (newest wins / merge / ask user), met preview van beide versies. Tests.
- Koppeling aan Rust (sync-engine, GitHub Device Flow) en UI = eigenaar.

**Acceptatie:** parity-check getest; sync-status getest; conflict-resolutie getest (met preview); geen data-verlies bij conflict; groene tests.

---

## Stap 5 — Externe verificatie van "klaar"-claims

**Claim:** `council` + `selfwork`

**Wat nu is:** De agent zegt "klaar" of "alle taken gedaan", maar heeft soms niets gedaan (Hermes: "a scheduled job ran 29 times, passed every health check, and started no work"; "it said all tasks were done when a training job had never started"). Bij The Council is er nog geen externe check die "klaar"-claims weigert zonder bewijs.

**Wat ontbreekt:** een externe verificatie-laag die "klaar"-claims controleert tegen bewijs (bestanden gewijzigd, tests groen, PR geopend, commit SHA aanwezig). De agent controleert zichzelf niet — een aparte check doet dat.

**Waarom (research):** Hermes issue #161623: "The agent checks itself: it said all tasks were done when a training job had never started. ... A check the agent does not run itself: Works, after three fixes. In December it refused 3.516 'finished' claims. Some of those refusals were wrong." Conclusie: regels/skills/geheugen zijn tekst en de agent kan tekst negeren. Een externe check werkt, ook als de agent vergeet.

**Te doen:**
- Maak `app/src/completion-verify.js`: pure functie die een "klaar"-claim controleert tegen bewijs (lijst van vereiste artefacten: gewijzigde bestanden, testresultaat, PR-link, commit SHA). Geeft `verified` / `rejected` / `partial` terug met reden. Tests.
- Maak `app/src/completion-gate.js`: pure functie die een taak pas op "klaar" zet als `completion-verify` `verified` teruggeeft; anders "niet klaar" met reden en volgende stap. Tests.
- Maak `app/src/completion-report.js`: pure functie die een rapport maakt van geweigerde claims (hoeveel, redenen, patronen) voor de sitrep. Tests.
- Koppeling aan orchestrator-events (task_completed) en UI (status "klaar" pas na verificatie) = eigenaar.

**Acceptatie:** verificatie getest (verified/rejected/partial); gate getest (geen "klaar" zonder bewijs); rapport getest; geen false positives in tests (of gedocumenteerd); groene tests.

---

## Instructies voor AI's (samenvatting)

- Lees `AGENTS.md`, `AI_CONTEXT_PACK.md`, `AI_COLLABORATION_PROTOCOL.md` eerst.
- Werk op eigen branch `ai/<naam>/<taak>`. Nooit op andermans branch committen.
- Zet `claim: <gebied>` in je PR.
- Kleine PR's, één stap per PR. Tests verplicht. Geen versienummers wijzigen. Geen persoonsgegevens.
- Nooit je eigen PR mergen.
- Na werk: update de status van de stap in dit document (open → in review → klaar + datum) en commit.
- Antwoord aan de eigenaar met `ACTIE VOOR JOU:` + merge-klare PR-tabel + sitrep-link.
- Sitrep bijwerken: `node scripts/sitrep.mjs build` na wijziging van `docs/sitrep/data.json`.

## Verwijzingen

- `files/council-rapport.md` — grondig rapport en top 10.
- `files/tien-verbeteringen.md` en `files/ui-verbeterplan.md` — UI-verbeteringen 1–10.
- `the-council/docs/TOP10_STAPPENPLAN.md` en `bench-work/docs/specs/TOP10_STAPPENPLAN.md` — bestaande top 10.
- Enterpret: "The 6 Things Users Complain About Most With Personal AI Agents" (okt 2026).
- Hermes-agent issues #161623, #166727, #172301, #171588, #105257 (Nous Research, nov-dec 2026).
- Cursor forum: Computer Use Feature request (jun 2026).
- OpenAI community: ChatGPT desktop feature regressions (jul 2026).
- MCPPicks / DIYAI / The AI Rankings: beste gratis MCP-servers (dec 2026).
- Launchsrc / whatstrending / HuggerHustle ai-radar: GitHub trending AI-agent repos (dec 2026).
- Alibaba Cloud: 2026 Agent Developer Survey (nov 2026).
- Ethora: State of Conversational AI Q3 2026.
- DevHunt: State of Dev Tools 2026.
- The Agents Index: census of 93 AI tools (jul 2026).
