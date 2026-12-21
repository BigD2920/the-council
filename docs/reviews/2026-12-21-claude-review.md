# Review Claude — 21-12-2026 00:30 (werk sinds 20-12 22:00)

Zuinige controle: PR-lijst, bestanden op `main`, CI, issue #259. Vergelijking met bestaande systemen: zie `docs/specs/PRO_ROADMAP.md` (niet opnieuw onderzocht).

## Feiten (gecontroleerd)
- **10 PR's van Buffy zijn gemerged in de branch `ai/buffy/tijdlijn`, niet in `main`**: #257, #269, #270, #271, #274, #276, #278, #279, #280, #281 (orchestrator-state, human-gate, action-executor, voice-state, screen-state, specialist-routing, worktree-sandbox, skills…). Die code staat **niet** in de app. De branch loopt 23 commits voor op `main` en **botst** ermee. Ook open #291, #292, #293 richten op die branch. Er is geen open PR `ai/buffy/tijdlijn → main`.
- **Prioriteit 1 (#259) niet aangeraakt**: `selfwork.rs` gebruikt nog 11× `council/…` en 0× `ai/council/…`; `docs/COUNCIL_ACTIVITY_LOG.md` heeft nog geen enkele echte regel. Nog steeds nooit één echte zelfwerk-PR.
- Op `main` sinds 22:00: 62 bestanden, +4035 regels. Nieuwe modules `app/src/ui/components.js` en `app/src/workflows.js` worden **nergens geïmporteerd** (dode code).
- Drie overlappende plannen: `docs/TOP10_WERKORDERS.md`, `docs/TOP10_WERKORDERS_NIEUW.md`, open #290 (top 5). Geen enkele werkorder staat op "opgepakt".
- Goed: automerge draait nu echt (meerdere geslaagde runs), release v0.2.109, Kilo's e2e-smoketest + branchbescherming (#264), opencode werkt Buffy's halve PR's af (#268, #273, #275, #277), push-to-talk (#288) is de eerste echte stap van de spraak-cockpit.
- Sitrep-instructies-workflow faalt op #259 (2 foutmeldingen).

## Oorzaak
De bewaker controleert niet of de basis `main` is. Gestapelde PR's lijken "gemerged" maar komen nooit in de app.
