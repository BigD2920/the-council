# Top 20 van kilo
Datum: 2026-12-26 · Bekeken: main (965a7bd)

## 1. CI weigert code met ontbrekende imports (#401) is al geclaimd door antigravity — maar niemand heeft de rooktest (browser-smoke) werkend op main
- Probleem: smoke-browser.mjs faalt lokaal door ontbrekende playwright-core; CI heeft het wel (frontend-quality workflow). Lokale devs zien dus rood zonder reden.
- Bewijs: app/tests/smoke-and-lint.test.js faalt met ERR_MODULE_NOT_FOUND playwright-core.
- Oplossing: playwright-core als devDependency toevoegen of de smoke-test skippen als de browser ontbreekt.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: npm test lokaal groen, ook zonder playwright.
- Zekerheid: zeker (zelf getest)

## 2. De claim-tabel in AGENTS.md is handmatig en raakt uit sync met docs/claim-areas.json
- Probleem: tabel wordt "gegenereerd" via claim-areas.mjs --write, maar mensen bewerken AGENTS.md direct.
- Bewijs: AGENTS.md tabel vs docs/claim-areas.json; guard-check.test.mjs bewaakt pariteit maar alleen in CI.
- Oplossing: pre-commit hook of CI-check die --check draait (bestaat al in guard.yml? verifieer).
- Nut 3 · Werk 2 · Risico 1
- Klaar als: guard faalt bij handmatige tabel-wijziging.
- Zekerheid: afgeleid

## 3. JobHunter heeft geen offline-indicator in de UI
- Probleem: service worker is toegevoegd (sw.js) maar er is geen visuele offline-banner; gebruiker weet niet of data sync-t.
- Bewijs: app.css heeft .offline-banner.show maar app.js zet hem nooit.
- Oplossing: navigator.onLine listener + banner tonen/verbergen.
- Nut 4 · Werk 1 · Risico 1
- Klaar als: banner verschijnt bij offline, verdwijnt bij online.
- Zekerheid: zeker

## 4. sheets.js OAuth2-flow is niet gekoppeld aan de UI
- Probleem: sheets.js adapter bestaat maar app.js roept hem nooit aan; geen "Verbind Google Sheet" knop.
- Bewijs: grep sheets.js in app.js → 0 matches.
- Oplossing: login-knop + token-opslag in S + sync-functie.
- Nut 5 · Werk 3 · Risico 2
- Klaar als: eigenaar kan inloggen en tracker-rijen zien.
- Zekerheid: zeker

## 5. council-chat.js activityPanel toont geen "Gebruikt in deze sessie" lijst
- Probleem: shared progressPanel is toegevoegd maar de used-lijst is alleen member-labels; bestanden/skills/browser/geheugen ontbreken.
- Bewijs: activityPanel in council-chat.js mapt alleen members.
- Oplossing: councilStatus uitbreiden met usedFiles/usedSkills/usedMemory.
- Nut 3 · Werk 3 · Risico 2
- Klaar als: "Gebruikt" toont AI's + bestanden + skills.
- Zekerheid: zeker

## 6. Geen test voor de nieuwe progress.js component
- Probleem: app/src/ui/progress.js heeft geen test; duo.js en council-chat.js gebruiken het.
- Bewijs: app/tests/ bevat geen progress test.
- Oplossing: node:test met stepClass + progressPanel output checks.
- Nut 2 · Werk 1 · Risico 1
- Klaar als: test bestaat en slaagt.
- Zekerheid: zeker

## 7. PR #423 (review-ledger) is conflicting en wordt niet automatisch gemerged
- Probleem: docs-files conflicteren door main-beweging; automerge faalt.
- Bewijs: gh pr view 423 → mergeable=CONFLICTING.
- Oplossing: rebase op main en force-push (of handmatig merge).
- Nut 2 · Werk 1 · Risico 1
- Klaar als: PR mergeable.
- Zekerheid: zeker

## 8. JobHunter app.js is 828 regels in één bestand
- Probleem: moeilijk te onderhouden, geen module-splitsing.
- Bewijs: apps/jobhunter/app/app.js 828 regels.
- Oplossing: splitsen in view-*.js modules.
- Nut 3 · Werk 4 · Risico 3
- Klaar als: app.js < 300 regels.
- Zekerheid: zeker

## 9. Geen PWA-icons (icon-192.png, icon-512.png) in manifest
- Probleem: manifest.webmanifest verwijst naar icons die niet bestaan → installatie faalt.
- Bewijs: ls apps/jobhunter/app/*.png → leeg.
- Oplossing: genereer icons of gebruik inline SVG/data-URI.
- Nut 4 · Werk 2 · Risico 1
- Klaar als: manifest valideert in Chrome Lighthouse.
- Zekerheid: zeker

## 10. The Council heeft geen "installeer als PWA" prompt
- Probleem: geen beforeinstallprompt handler; gebruiker weet niet dat installatie mogelijk is.
- Bewijs: grep beforeinstallprompt in app/src → 0.
- Oplossing: prompt bij eerste bezoek, dismissable.
- Nut 3 · Werk 2 · Risico 1
- Klaar als: install-banner verschijnt op mobiel.
- Zekerheid: zeker

## 11. Open PR #418 (duo-skills) is conflicting
- Probleem: botst met main, kan niet mergen.
- Bewijs: gh pr view 418 → CONFLICTING.
- Oplossing: rebase door eigenaar/author.
- Nut 3 · Werk 1 · Risico 1
- Klaar als: PR mergeable.
- Zekerheid: zeker

## 12. Open PR #413 (ollama) is mergeable maar zonder review
- Probleem: geen reviewer heeft goedgekeurd → niet merge-klaar per regels.
- Bewijs: reviewDecision leeg.
- Oplossing: review posten (gedaan door kilo op 26-12).
- Nut 3 · Werk 1 · Risico 1
- Klaar als: 1 review + groene checks.
- Zekerheid: zeker

## 13. JobHunter tracker.js heeft geen Google Sheets schrijf-functies in de UI
- Probleem: sheets.js adapter bestaat maar is niet geïntegreerd.
- Bewijs: app.js bevat geen sheets-referentie.
- Oplossing: login-knop + sync in settings-view.
- Nut 5 · Werk 4 · Risico 2
- Klaar als: eigenaar kan inloggen en tracker zien.
- Zekerheid: zeker

## 14. Geen dark/light theme toggle in JobHunter
- Probleem: alleen dark theme; light theme CSS bestaat maar geen toggle.
- Bewijs: :root[data-theme=light] bestaat maar geen knop.
- Oplossing: toggle in top-bar.
- Nut 2 · Werk 1 · Risico 1
- Klaar als: toggle werkt en persisteert.
- Zekerheid: zeker

## 15. The Council heeft geen "offline" indicator
- Probleem: geen navigator.onLine handling.
- Bewijs: grep onLine in app/src → 0.
- Oplossing: banner bij offline.
- Nut 2 · Werk 1 · Risico 1
- Klaar als: banner verschijnt.
- Zekerheid: zeker

## 16. Geen keyboard shortcuts documentatie in The Council
- Probleem: shortcuts bestaan maar zijn niet gedocumenteerd in UI.
- Bewijs: grep shortcut in app/src.
- Oplossing: help-modal met shortcuts.
- Nut 2 · Werk 2 · Risico 1
- Klaar als: ?-toets opent help.
- Zekerheid: afgeleid

## 17. JobHunter heeft geen "laatste scan" timestamp in de UI
- Probleem: S.meta.laatsteScan bestaat maar is alleen in side-nav.
- Bewijs: scanInfo in top-bar.
- Oplossing: al aanwezig; verbeteren met relatieve tijd.
- Nut 1 · Werk 1 · Risico 1
- Klaar als: "2 uur geleden" format.
- Zekerheid: zeker

## 18. The Council lacks automated accessibility tests
- Probleem: geen axe-core of pa11y in CI.
- Bewijs: workflows hebben geen a11y step.
- Oplossing: voeg axe-core toe aan smoke-browser.mjs.
- Nut 3 · Werk 3 · Risico 1
- Klaar als: CI faalt bij a11y-regressie.
- Zekerheid: afgeleid

## 19. JobHunter CV-upload naar Drive is niet geautomatiseerd
- Probleem: CV wordt handmatig gekozen; geen auto-upload.
- Bewijs: viewPakket cvKaart toont Drive-link.
- Oplossing: auto-upload bij goedkeuring.
- Nut 3 · Werk 3 · Risico 2
- Klaar als: CV automatisch in Drive.
- Zekerheid: afgeleid

## 20. The Council heeft geen "what's new" changelog in-app
- Probleem: CHANGELOG.md bestaat maar is niet in de app getoond.
- Bewijs: grep CHANGELOG in app/src → 0.
- Oplossing: modal met recente changes.
- Nut 2 · Werk 2 · Risico 1
- Klaar als: "Wat is nieuw" knop.
- Zekerheid: zeker

## Niet nagekeken
- Rust-code (geen toolchain lokaal)
- Android-build (CI only)
- Echte device-tests
- Privé-repo apps behalve JobHunter