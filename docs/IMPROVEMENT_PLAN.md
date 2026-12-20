# The Council — Verbeterplan (alle stappen in de repo)

Alle stappen hieronder zijn concrete, uitvoerbare taken. Elke taak krijgt een eigen `ai/kilo/<naam>/<taak>`-branch met een `claim:`-regel in de PR-beschrijving (zie AGENTS.md). Geen enkele taak introduceert betaalde features: The Council blijft gratis.

---

## P0 — Eerst doen (beveiliging, CI, onboarding, foutafhandeling)

| # | Taak | claim | Status |
|---|------|-------|--------|
| P0-1 | CI uitbreiden met `cargo test` + `npm audit` | `ci` | open |
| P0-2 | Update-script signeren en `ExecutionPolicy Bypass` verwijderen (updater.rs) | `updater` | open |
| P0-3 | Eerste-run wizard (modellen, API-keys, privé-datarepo) | `onboarding` | open |
| P0-4 | Actiegerichte foutmeldingen in het Nederlands (providers + connections) | `errors` | **in uitvoering** |
| P0-5 | Secret-scanning allowlist voor test-fixtures | `ci` | open |

---

## P1 — Gebruiksvriendelijker (UX + NL)

| # | Taak | claim | Status |
|---|------|-------|--------|
| P1-1 | Voortgang zichtbaar tijdens raadsrondes (per model) | `council-ui` | open |
| P1-2 | Thema (dark/light) onthouden over herstarts | `themes` | open |
| P1-3 | Toetsenbordverkortingen (Ctrl+Enter, Ctrl+K, Esc) | `council-ui` | open |
| P1-4 | Tooltips voor NL-jargon (bank, rotatie, veto, selfwork) | `council-ui` | open |

---

## P2 — Functioneler (allemaal gratis)

| # | Taak | claim | Status |
|---|------|-------|--------|
| P2-1 | Rondeschiedenis met vergelijking per model | `council-chat` | open |
| P2-2 | Zelfwerk via de raad (review door vrije leden vóór Claude Code) | `selfwork` | open |
| P2-3 | Sync: 3-way conflict-ui + apparaatbeheer | `sync` | open |
| P2-4 | Bibliotheek: full-text search + mapimport | `library` | open |
| P2-5 | Updates: release-notes + rollback-knop | `updater` | open |
| P2-6 | Specialistenteams: parallel visualisatie per specialist | `specialist-teams` | open |
| P2-7 | Eigen kennisbestanden per project | `library` | open |

---

## Uitgevoerd

| # | Taak | Branch | Commit |
|---|------|--------|--------|
| — | Issue #20: evidence-based answer fallback (degraded state) | `ai/kilo/review-report` | fc341c6, 4e79952 |
| — | Test coverage workflow + CHANGELOG | `ai/kilo/review-report` | bbd71a7 |
| — | Sitrep dashboard herstellen + hover-border + usage | `main` | f0c91f3 |
| — | Vite 7.3.8 (CVE fix) | `ai/kilo/improvements` | 2b4f164 |
| — | .gitignore geheimen/db patterns | `ai/kilo/improvements` | 2d3082d |
| — | SECRET_PATTERNS uitgebreid (AWS, Stripe, Azure, Slack) | `ai/kilo/improvements` | 3affe3f |
| — | Update-bevestiging vóór installatie | `ai/kilo/improvements` | c3ceac9 |
| — | guard-check claim-parse hardening | `ai/kilo/improvements` | 9df1e0e |
| — | library.rs inhoudsgebaseerde tekstdetectie | `ai/kilo/improvements` | 3359642 |
| — | updater.rs back-up integriteitscheck | `ai/kilo/improvements` | f3b4b21 |

---

## Hoe een nieuwe taak start

1. Maak branch `ai/kilo/<gebied>/<taak>` van `main`.
2. Voeg `claim: <gebied>` toe aan de PR-beschrijving.
3. Werk de taak uit, voeg tests toe, run `npm test` en build.
4. Open een draft PR; merge pas na groene CI (en nooit je eigen PR).
