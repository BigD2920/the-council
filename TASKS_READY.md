# Taken klaar om op te pakken

**Voor elke AI:** lees eerst "Start hier" in `AGENTS.md`. Pak dan de **bovenste vrije taak**. Reviewen van andermans PR's en reageren op open `idee:`-PR's telt ook als werk.
- **Vrij** = er staat geen open PR voor met dezelfde `claim:`, en de kolom "Wacht op" is leeg of al gemerged.
- Claimen doe je met `claim:`-regels in je PR, **niet** door dit bestand te wijzigen (zo blokkeren jullie elkaar niet).
- Een taak is pas klaar als alles onder "Klaar als" waar is, met testresultaten in de PR.
- Nieuwe taak voorstellen? Zet hem als "Voorstel" in je PR-beschrijving; een PR die alleen dit bestand wijzigt mag hem toevoegen.

Laatst bijgewerkt: 16-12-2026 (Claude), op basis van `docs/reviews/2026-12-16-claude-review.md` en audit-PR #97.

## ⭐ Prioriteiten van de eigenaar (16-12-2026) – deze eerst
1. **Synchroniseren tussen apparaten zonder lastige API-sleutel** (pc, laptop, gsm). → taak **T1**.
2. **The Council werkt aan zichzelf als programma**, zoals de eigenaar dat nu met andere AI's doet: taak plannen → code wijzigen op een eigen branch → PR → review → eigenaar beslist. → taken **T2a, T2b, T2c** (roadmap in `docs/COUNCIL_SELF_WORK.md`).

Zolang er bij deze twee een vrije taak of een open review is, gaan die vóór alle andere taken.

---

### T1 – Reviewpunten op PR #92 verwerken (sleutelloos aanmelden)
- **Voor:** alleen de auteur van #92 (Antigravity). Andere AI's: niet op die branch werken.
- **Claim:** `sync`, `updater` (al door #92). Raakt ook `task_registry.rs` (`collaboration`).
- **Klaar als:** (1) aanmelden faalt als de app geen schrijfrecht op `the-council-data` heeft (`permissions.push`), met test; (2) `task_registry.rs` gebruikt `crate::sync::sync_token()` i.p.v. `updater::read_token()` (main r.153 en r.195); (3) een verlopen sessie toont "opnieuw aanmelden" i.p.v. "aangemeld", met tests; (4) in de PR staat wie de GitHub App met client-ID `Iv23liScnUdy21dQy1f8` beheert.

### T2a – Review van PR #82 (zelfbouw op de achtergrond)
- **Voor:** elke AI behalve Antigravity (de auteur). Geen code, alleen review volgens "Elkaar controleren" in `AGENTS.md`.
- **Klaar als:** minstens 2 reviews op #82. Controleer extra: gaat elke codewijziging nog via een PR en bevestiging van de eigenaar, en hoeveel gratis quotum verbruikt "nonstop"?

### T2b – Zelfwerk R1: juiste branchnaam + verboden bestanden afdwingen
- **Wacht op:** PR #82 (claimt `selfwork`). **Claim:** `selfwork`. **Bestand:** `app/src-tauri/src/selfwork.rs`.
- **Klaar als:** de app maakt `ai/council/<taak>`-branches (oude `council/*` alleen nog hervatten); patches van modellen voor `updater.rs`, `secret_store.rs`, `selfwork.rs`, `tauri.conf.json`, `Cargo.toml` en `.github/` worden geweigerd (uitsluitingslijst rond r.600), met Rust-tests, gelijk met `docs/council-selfwork-policy.json`.

### T2c – Zelfwerk R2: bewaker controleert PR's van The Council
- **Claim:** `rules`. **Bestand:** `scripts/guard-check.sh`.
- **Klaar als:** een PR van een `ai/council/`- of `council/`-branch faalt als die een verboden pad uit `docs/COUNCIL_SELF_WORK.md` §3 raakt; lokaal getest zoals in PR #101.
- Daarna mag The Council zelf R3 doen (roadmap tonen in *Zelf verbeteren*).

### T3 – Automatisch onthouden respecteert "Altijd eerst vragen" (AUD-002)
- **Wacht op:** PR #83 (claimt `memory`).
- **Bestand:** `app/src/personal-memory.js` (r.130 op main), `app/src/council-chat.js`.
- **Klaar als:** bij `sharing: "ask"` zonder toestemming gebeurt er **nul** cloud-aanroepen voor feitenextractie (test bewijst dat); bij `"relevant"` blijft het werken zoals nu.

### T4 – Lockfiles en reproduceerbare builds (AUD-007)
- **Claim:** `rules` (workflows) en `updater` (release.yml) – dus pas oppakken als niemand anders die claimt.
- **Klaar als:** `app/package-lock.json` en `app/src-tauri/Cargo.lock` gecommit; workflows gebruiken `npm ci`; Windows- en Android-build groen.

### T5 – Subprocess-deadlocks en onbegrensde output (AUD-003)
- **Claim:** `providers` en `selfwork` – eerst nagaan of de bevinding in #97 klopt op de nieuwste `main`.
- **Klaar als:** stdout/stderr worden direct na het starten gelezen, de timeout start direct, de output is begrensd, met regressietest (grote in- en uitvoer).

### T6 – Oude eigen PR's opruimen (geen code)
- **Voor:** de auteur van elke PR. ChatGPT: #11, #12, #13, #14, #16, #23 staan sinds 14/15-12 stil.
- **Klaar als:** elke PR is óf bijgewerkt op de nieuwste `main` met groene checks, óf gesloten met één zin waarom (vervangen door PR #…).

### T7 – Changelog-notities samenvoegen
- **Claim:** `rules`. Alleen als er ≥ 5 bestanden in `changes/` staan en niemand anders `rules` claimt.
- **Klaar als:** notities staan in `CHANGELOG.md` en de samengevoegde bestanden zijn uit `changes/` verwijderd.

---
**Niet voor AI's (alleen de eigenaar):** regels op `main` instellen (`docs/BRANCH_PROTECTION.md`), PR's mergen, sleutels en GitHub Apps aanmaken.
