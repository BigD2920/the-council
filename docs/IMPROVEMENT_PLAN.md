# The Council — Verbeterplan (alle stappen in de repo)

Alle stappen hieronder zijn concrete, uitvoerbare taken. Elke taak krijgt een eigen `ai/kilo/<gebied>/<taak>`-branch met een `claim:`-regel in de PR-beschrijving (zie AGENTS.md). Geen enkele taak introduceert betaalde features: The Council blijft gratis. Een PR die je zelf opent, merge je nooit zelf; wacht op groene CI en een andere goedkeuring.

---

## P0 — Eerst doen (beveiliging, CI, onboarding, foutafhandeling)

| # | Taak | claim | Status | Branch | Commit |
|---|------|-------|--------|--------|--------|
| P0-1 | CI uitbreiden met `cargo test` + `npm audit` | `ci` | **gedaan** | `ai/opencode-v2/ci-npm-audit` | #309 (3cd610d) |
| P0-2 | Update-script signeren en `ExecutionPolicy Bypass` verwijderen (updater.rs) | `updater` | open — wacht op het ondertekeningscertificaat/de geheimen van de eigenaar | — | — |
| P0-3 | Eerste-run wizard (modellen, API-keys, privé-datarepo) | `onboarding` | **gedaan** | `ai/opencode-v2/onboarding-stappen` | #314 (29f25cc) |
| P0-4 | Actiegerichte foutmeldingen in het Nederlands (providers + connections) | `errors` | **gedaan** | `ai/kilo/errors/actiegerichte-foutmeldingen` | `c2e1326` |
| P0-5 | Secret-scanning allowlist voor test-fixtures | `ci` | **gedaan** | `ai/opencode-v2/secret-fixtures` | #315 (b169f74) |

---

## P1 — Gebruiksvriendelijker (UX + NL)

| # | Taak | claim | Status | Branch | Commit |
|---|------|-------|--------|--------|--------|
| P1-1 | Voortgang zichtbaar tijdens raadsrondes (per model) | `council-ui` | **gedaan** | `ai/kilo/council-ui/live-activiteit` | `3a51360` |
| P1-2 | Thema (dark/light) onthouden over herstarts | `themes` | **gedaan** | `ai/kilo/settings/thema-onthouden` | `e11e259` |
| P1-3 | Toetsenbordverkortingen (Ctrl+Enter, Ctrl+K, Esc) | `council-ui` | **gedaan** | `ai/kilo/council-ui/toetsenbordverkortingen` | `4ac024b` |
| P1-4 | Tooltips voor NL-jargon (bank, rotatie, veto, selfwork) | `council-ui` | **gedaan** | `ai/opencode-v2/jargon-tooltips` | #316 (215f293) |

---

## P2 — Functioneler (allemaal gratis)

| # | Taak | claim | Status | Branch | Commit |
|---|------|-------|--------|--------|--------|
| P2-1 | Rondeschiedenis met vergelijking per model | `council-chat` | **gedaan** | `ai/kilo/council/rounds-history` | `e727275` |
| P2-2 | Zelfwerk via de raad (review door vrije leden vóór Claude Code) | `selfwork` | **gedaan** | `ai/kilo/selfwork/review-voor-agent` | `57d3768` |
| P2-3 | Sync: 3-way conflict-ui + apparaatbeheer | `sync` | **gedaan** | `ai/kilo/sync/apparaatbeheer` | `0b38dc2` |
| P2-4 | Bibliotheek: full-text search + mapimport | `library` | **gedaan** | `ai/kilo/library/mapimport` | `07052c4` |
| P2-5 | Updates: release-notes + rollback-knop | `updater` | deel 1 **gedaan** (#311); deel 2 (terugrollen) in open PR #319 | `ai/opencode-v2/updates-notities` | #311 (3459019) |
| P2-6 | Specialistenteams: parallel visualisatie per specialist | `specialist-teams` | open (PR #320, wacht op merge) | `ai/opencode-v2/specialist-visualisatie` | #320 |
| P2-7 | Eigen kennisbestanden per project | `library` | **gedaan** | `ai/opencode-v2/kennis-per-project` | #313 (3d4a364) |

---

## Uitgevoerd (op main of op branche)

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

**Let op:** de issue #20-wijzigingen (council-round.js degraded-fallback + connections.js GitHub Models retired-filter) staan nog niet op `main`; de branche `ai/kilo/review-report` staat niet op remote. Deze dienen nog op `main` te worden gebracht.

---

## Hoe een nieuwe taak start

1. Maak branch `ai/kilo/<gebied>/<taak>` van `main`.
2. Voeg `claim: <gebied>` toe aan de PR-beschrijving.
3. Werk de taak uit, voeg tests toe, run `npm test` en build.
4. Open een draft PR; merge pas na groene CI (en nooit je eigen PR).
