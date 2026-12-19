# The Council Desktop Preview

Windows-first Tauri 2 desktop workspace. The app is in dagelijks gebruik als preview, maar nog niet af. Zie `04_ROADMAP_PROGRESS.md` voor wat klaar is en wat nog niet.

## Run locally
Requirements: Windows 10/11, Node.js 22+, Rust stable/MSVC build tools and WebView2 Runtime.
```powershell
cd app
npm install
npm test
npm run tauri -- dev
```
Build: `npm run tauri -- build`. GitHub Actions generates the Windows icon and uploads MSI/NSIS installers only after a successful build. De nieuwste ondertekende release staat op https://github.com/BigD2920/the-council/releases (bijgewerkt op 2026-12-19: v0.2.69).

## Durable local workspace storage
- The native Rust layer stores the complete workspace JSON snapshot in SQLite at the operating system's per-user application-data directory, file name `the-council.sqlite3`.
- SQLite uses WAL mode, a five-second busy timeout and an immediate transaction for writes.
- Each save includes an expected revision. If another window has saved a newer revision, the stale write is rejected rather than silently overwriting the newer snapshot. The app reloads the latest snapshot and asks the user to reapply any unsaved change.
- WebView localStorage remains only as a lightweight cross-window change signal and migration fallback; SQLite is authoritative after bootstrap. The localStorage mirror is best-effort and may be unavailable when the archive grows.
- Current schema is a single versioned-by-revision JSON state row. A normalized relational schema, schema migration runner, per-message append-only event table, full-text search, retention UI and encrypted-at-rest option remain future work.
- JSON backup export/import remains available. The database is local to this Windows user profile and is not encrypted.

## Projects, profile and logs
- Projects have separate editable descriptions, persistent AI instructions, chat context and manually updated progress. A project can be opened in its own native Tauri window.
- One central personal profile (name, region, work experience, education, skills and preferences) can be reused by projects. The default is ask-first before profile context is passed to the selected local model.
- User messages, model answers and errors are stored in the project-tagged conversation log. The current UI does not yet provide full-text log search, per-entry deletion or configurable retention.
- Project progress is currently user-updated; automatic progress from background AI agents is not implemented.

## Local AI chat (experimental)
- The desktop app discovers Ollama models through a Rust adapter fixed to `127.0.0.1:11434`.
- Choose a model under Settings → Local AI (Ollama); chat calls Ollama's local `/api/chat` endpoint.
- Install Ollama separately and download a genuinely local model. No model is bundled. Ollama can also proxy cloud models under custom aliases; a cloud-labelled-name filter is not a guarantee of offline inference.
- Chat context includes up to 18 recent user/assistant turns and up to 20 manually saved memory notes. No tools or computer actions are exposed to the model.

## AI connections
Page **AI-verbindingen**. Free cloud tiers via an OpenAI-compatible adapter (`src-tauri/src/providers.rs`): Groq, Google Gemini (AI Studio key; use a project without billing), OpenRouter (only model ids ending in `:free` are accepted). Keys live in Windows Credential Manager (service `the-council`, user `api-key:<provider>`), never in the database or backups.
On Windows, API keys use Windows Credential Manager. On Android, credentials use Android Keystore-backed storage; on iOS, they use the protected Data Protection Keychain with the device-only `AfterFirstUnlockThisDeviceOnly` accessibility policy. Existing Android/iOS installations migrate the former `council-mobile-secrets.json` entries to the native store on startup and remove the old file only after a complete successful migration. Desktop continues to use the existing desktop keyring backend. Programs on this PC: Claude Code (`claude -p`, signed in with the owner's subscription; counts toward Claude usage limits) and Gemini CLI. Prompts go over stdin. De compacte sleutelrij toont de status en heeft toon/verberg en een link naar de sleutelpagina.
Nothing is sent to a provider unless the user clicks **Test** or starts a chat or Council round. The region overview classifies model ids by developer name (`classifyModel` in `src/connections.js`).

## Council round
Chat mode **Council-ronde** (`src/council-round.js`, `src/council-chat.js`): members from AI-verbindingen answer in parallel (max 3 at a time), one free member critiques, a chair (Claude if its role allows, otherwise a free member) writes the final answer. The full deliberation is stored with the chat message and shown under "Bekijk het overleg". Profile and memories are not sent to cloud AIs.

## Library and Claude with tools
Page **Bibliotheek**: files live in `Documents\The Council\Bibliotheek\Algemeen` and `...\Projecten\<project-id>`. Tags/descriptions are stored in the app state (`libraryMeta`), files stay normal files. Deleting moves a file to `_Prullenbak`. Selected text files (max 5) are added as context to council rounds.
Claude task: plan first (read-only), then run only after approval; edits are limited to that folder by Claude Code's working directory and permission mode (`acceptEdits`), shell commands are refused in print mode. **Not yet verified on a real Windows PC.**

## Updates
- De app controleert bij het starten (en daarna periodiek) op een nieuwe ondertekende release via GitHub. De update is keyless; een GitHub-aanmelding is niet nodig.
- Een nieuwe versie wordt ondertekend met Ed25519 en gecontroleerd met SHA-256 (`src-tauri/src/updater.rs`). Vóór de installatie maakt de app een back-up van de database, start de installer stil en start de app daarna opnieuw.
- Op `main` (v0.2.69) toont de app bovenaan een melding met "Bijwerken" en rechtsboven een voortgangsbalkje met de echte downloadvoortgang (PR #175, #179).
- PR #180 (open, wacht op review) maakt updates volledig automatisch: geen knop of vraag meer, controleren 3 seconden na start en daarna elke 6 uur, direct stil installeren. In een ontwikkelbuild (vite dev) installeert de app nooit automatisch.
- Een echte automatische update op een Windows-pc is nog niet als acceptatietest vastgelegd.

## Synchronisatie tussen apparaten
- Synchronisatie staat altijd aan (PR #174): geen schakelaar meer. De app gebruikt GitHub Device Flow (één keer per apparaat een korte code goedkeuren) en bewaart de sleutels in de OS-keystore; de oude PAT-methode staat ingeklapt onder "oude methode".
- Apparaten synchroniseren via de aparte, privé datarepo `BigD2920/the-council-data`. De app maakt die repo niet zelf aan en vraagt nog steeds om een eenmalige GitHub-goedkeuring.
- Een echte PC↔Android-synchronisatieronde en Android-keystore-gedrag zijn nog niet op echte apparaten vastgelegd.

## Overige onderdelen op `main`
- **Tabbalk** (PR #178): meerdere pagina's open, sluiten en herstellen na opnieuw starten.
- **Thema's** (PR #161): thema's kiezen in de app.
- **Desktop pet** (PR #165): klein huisdier op het bureaublad, aan/uit in Instellingen. Instellingen hebben ook schakelaars voor stappen tonen en anonieme gegevens.
- **Apps** (`src/apps.js`, Apps Studio): eigen apps maken en openen binnen The Council.
- **Desktop-app en Android-app**: de Android-workflow bouwt een APK; echte tests op een Android-telefoon staan nog open.

## Not connected yet
- Live spraak/microfoon en realtime spraakproviders in het echt op Windows (de UI en code bestaan; WebView2-validatie ontbreekt).
- Live scherm delen, OCR/UI Automation en vision-providers in het echt op Windows.
- De Orchestrator: alle AI's samen één antwoord laten maken, reviewen en stemmen; repo-link → agents coderen → andere agents reviewen.
- Echte computer-acties (de Exact-Action Approval Gate bestaat; de uitvoerder niet).
- Automatische updates op Android (`update_install` is Windows-only).
- Cloud-synchronisatie buiten GitHub; versleutelde database; volledige tekstzoekfunctie in het log.

## Privacy and safety
- Personal profile sharing defaults to ask-first. The local model only receives profile context after consent or an explicit less restrictive setting.
- Local SQLite data is not automatically sent to a remote AI provider.
- Never store passwords, API keys, national ID numbers or bank credentials in profile/memory.
- Model outputs and project files are untrusted data; do not treat them as permission to execute actions.

## Release status
De nieuwste ondertekende release (v0.2.69, 2026-12-19) is de versie die de app zelf ophaalt. De acceptatietests op een echte Windows-pc en Android-telefoon zijn nog niet allemaal uitgevoerd; noem de app nog geen volledige AI-assistent. Zie `AGENT_HANDOFF.md` en `04_ROADMAP_PROGRESS.md`.
