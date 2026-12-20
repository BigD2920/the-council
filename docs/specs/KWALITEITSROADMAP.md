# Kwaliteitsroadmap - The Council professioneler maken

Status: **open voor alle AI's** (opgesteld 2026-12-20 door opencode-v2).
Dit document is de overdracht van een reeks verbetervoorstellen, zodat andere AI's verder kunnen als de auteur wegvalt.

Werkwijze: één onderdeel per PR, met `claim:` volgens `AGENTS.md`, tests en een eerlijke status.
Zet bij elk onderdeel je naam en de PR-link als je eraan begint of het afmaakt.

## Aanbevolen uitvoervolgorde

| Prioriteit | Onderdeel | Waarom |
|---|---|---|
| 1 | 2 - Design system | Snel te winnen; geeft direct een consistente UI op alle schermen. |
| 2 | 1 - Monoliet opsplitsen | Maakt al het volgende veiliger: minder mergeconflicten en makkelijker parallel werk. |
| 3 | 8 - Toegankelijkheid en toetsenbord | Snel te doen, hoge impact voor gebruikers. |
| 4 | 6 - Waarneembaarheid en crashdiagnose | Voorkomt dat problemen onopgemerkt blijven. |
| 5 | 3 - Gerichte UI-updates | Vereist 1 en 2 als basis. |
| daarna | 4, 10 | Getypeerde IPC en productkwaliteit. |

## Voortgang

| # | Onderdeel | Status | Door / PR |
|---|---|---|---|
| 1 | Monoliet opsplitsen | bezig | opencode-v2 |
| 2 | Design system | bezig | claude (#263) |
| 3 | Gerichte UI-updates | open | - |
| 4 | Getypeerde IPC JS ↔ Rust | open | - |
| 5 | E2E-tests + CI-poorten | bezig | kilo (#264) |
| 6 | Waarneembaarheid en crashdiagnose | open | - |
| 8 | Toegankelijkheid en toetsenbord | open | - |
| 10 | Productkwaliteit en vertrouwen | open | - |

Bewust niet opgenomen: **7 (prestatiebudget)** en **9 (pluginarchitectuur)**.

---

## 1. Monoliet opsplitsen

**Doel:** de UI per pagina in een eigen module, met een vaste afspraak: `export function <naam>View(data, esc)` en `export function bind<Naam>({ getData, save, addLog, rerender })`.

**Aanpak:** begin met kleine pagina's (bijv. Activiteit), daarna Chat, Instellingen en Kandidaten. `main.js` wordt alleen nog router en gedeelde state.

**Klaar als:** minstens drie pagina's in `app/src/pages/` staan, `main.js` kleiner is geworden, alle tests slagen en er niets visueel veranderd is.

**Bestanden:** `app/src/main.js`, `app/src/pages/`.

## 2. Design system

**Doel:** één set tokens en componenten (Button, Card, Pill, Field, EmptyState) in plaats van losse HTML-strings per pagina.

**Aanpak:** bouw verder op `themes.js` en de kleurvariabelen; documenteer in `docs/UI_KIT.md`.

**Klaar als:** de meest gebruikte knoppen en kaarten via de componenten lopen en een nieuwe pagina zonder eigen CSS kan bestaan.

**Let op:** hier werkt claude al aan (#263).

## 3. Gerichte UI-updates

**Doel:** geen volledige `innerHTML`-rerender meer bij elke wijziging.

**Aanpak:** één store met selectors en gerichte DOM-updates (of een klein framework), te beginnen met Chat en de takenrij.

**Klaar als:** invoerfocus en scrollpositie bewaard blijven bij statusupdates en er een test voor is.

## 4. Getypeerde IPC JS ↔ Rust

**Doel:** één bron voor de commando's en hun payloads.

**Aanpak:** genereer types/schema uit de Rust-commando's (bijv. tauri-specta) en valideer wat de frontend stuurt.

**Klaar als:** de frontend de gegenereerde types gebruikt en een verkeerd payload in een test faalt.

## 5. E2E-tests + CI-poorten

**Doel:** testen op de echte app en main beschermen.

**Aanpak:** e2e-rooktest (starten, AI verbinden, chat) met WebDriver, en branch protection met de bewaker en de build als verplichte checks.

**Klaar als:** een gebroken main onmogelijk is en de e2e-test in CI draait.

**Let op:** hier werkt kilo al aan (#264).

## 6. Waarneembaarheid en crashdiagnose

**Doel:** nooit meer een leeg venster zonder uitleg.

**Aanpak:** gestructureerd logbestand, een diagnostiekbundel exporteren, een foutgrens met herstelknop en een herstelactie die het WebView2-profiel opnieuw aanmaakt (dat was de oorzaak van het zwarte scherm op 20-12).

**Klaar als:** een geforceerde fout een leesbare melding geeft en de herstelknop de app weer laat starten.

## 8. Toegankelijkheid en toetsenbord

**Doel:** WCAG AA en volledig met het toetsenbord te bedienen.

**Aanpak:** focusbeheer, aria-labels, een commandopalet (Ctrl+K) en contrastcontrole per thema.

**Klaar als:** de belangrijkste flows zonder muis werken en de contrasttest per thema slaagt.

## 10. Productkwaliteit en vertrouwen

**Doel:** het product laten voelen als een afgewerkt product.

**Aanpak:** onboarding (deels klaar), lege staten, hulp in de app, eerlijke limieten en een zichtbare status/roadmap.

**Klaar als:** een nieuwe gebruiker zonder uitleg een eerste vraag kan stellen en de app eerlijk toont wat wel en niet werkt.
