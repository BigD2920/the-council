# The Council Desktop Preview

Windows-first Tauri 2 desktop workspace. The current build is an experimental local-first foundation, not a finished Claude replacement. The local Ollama path requires no Council subscription or paid API.

## Run locally
Requirements: Windows 10/11, Node.js 22+, Rust stable/MSVC build tools and WebView2 Runtime.
```powershell
cd app
npm install
npm test
npm run tauri -- dev
```
Build: `npm run tauri -- build`. GitHub Actions generates the Windows icon and uploads MSI/NSIS installers only after a successful build.

## Durable local workspace storage
- The native Rust layer stores the complete workspace JSON snapshot in SQLite at the operating system's per-user application-data directory, file name `the-council.sqlite3`.
- SQLite uses WAL mode, a five-second busy timeout and an immediate transaction for writes.
- Each save includes an expected revision. If another window has saved a newer revision, the stale write is rejected rather than silently overwriting the newer snapshot. The app reloads the latest snapshot and asks the user to reapply any unsaved change.
- WebView localStorage remains only as a lightweight cross-window change signal and migration fallback; SQLite is authoritative after bootstrap. The localStorage mirror is best-effort and may be unavailable when the archive grows.
- Current schema is a single versioned-by-revision JSON state row. A normalized relational schema, schema migration runner, per-message append-only event table, full-text search, retention UI and encrypted-at-rest option remain future work.
- JSON backup export/import remains available. Export backups regularly before preview updates. The database is local to this Windows user profile and is not cloud-synced.

## Projects, profile and logs
- Projects have separate editable descriptions, persistent AI instructions, chat context and manually updated progress. A project can be opened in its own native Tauri window.
- One central personal profile (name, region, work experience, education, skills and preferences) can be reused by projects. The default is ask-first before profile context is passed to the selected local model.
- User messages, local model answers and local model errors are stored in the project-tagged conversation log. The current UI does not yet provide full-text log search, per-entry deletion or configurable retention.
- Project progress is currently user-updated; automatic progress from background AI agents is not implemented.

## Local AI chat (experimental)
- The desktop app discovers Ollama models through a Rust adapter fixed to `127.0.0.1:11434`.
- Choose a model under Settings → Local AI (Ollama); chat calls Ollama's local `/api/chat` endpoint.
- Install Ollama separately and download a genuinely local model. No model is bundled. Ollama can also proxy cloud models under custom aliases; a cloud-labelled-name filter is not a guarantee of offline inference.
- Chat context includes up to 18 recent user/assistant turns and up to 20 manually saved memory notes. No tools or computer actions are exposed to the model.

## AI connections (step 1)
Page **AI-verbindingen**. Free cloud tiers via an OpenAI-compatible adapter (`src-tauri/src/providers.rs`): Groq, Google Gemini (AI Studio key; use a project without billing), OpenRouter (only model ids ending in `:free` are accepted). Keys live in Windows Credential Manager (service `the-council`, user `api-key:<provider>`), never in the database or backups.
On Windows, API keys use Windows Credential Manager. On Android, credentials use Android Keystore-backed storage; on iOS, they use the protected Data Protection Keychain with the device-only `AfterFirstUnlockThisDeviceOnly` accessibility policy. Existing Android/iOS installations migrate the former `council-mobile-secrets.json` entries to the native store on startup and remove the old file only after a complete successful migration. Desktop continues to use the existing desktop keyring backend. Programs on this PC: Claude Code (`claude -p`, signed in with the owner's subscription; counts toward Claude usage limits) and Gemini CLI. Prompts go over stdin.
Nothing is sent to a provider unless the user clicks **Test** (later: a Council round). The region overview classifies model ids by developer name (`classifyModel` in `src/connections.js`).

## Council round (step 2)
Chat mode **Council-ronde** (`src/council-round.js`, `src/council-chat.js`): members from AI-verbindingen answer in parallel (max 3 at a time), one free member critiques, a chair (Claude if its role allows, otherwise a free member) writes the final answer. The full deliberation is stored with the chat message and shown under "Bekijk het overleg". Profile and memories are not sent to cloud AIs.

## Library and Claude with tools (step 3)
Page **Bibliotheek**: files live in `Documents\The Council\Bibliotheek\Algemeen` and `...\Projecten\<project-id>`. Tags/descriptions are stored in the app state (`libraryMeta`), files stay normal files. Deleting moves a file to `_Prullenbak`. Selected text files (max 5) are added as context to council rounds.
Claude task: plan first (read-only), then run only after approval; edits are limited to that folder by Claude Code's working directory and permission mode (`acceptEdits`), shell commands are refused in print mode. **Not yet verified on a real Windows PC.**

## Implemented preview features
- Tauri 2 desktop shell, dashboard, candidate observatory and 20 geographic seat placeholders.
- Exact 5/5/5/5 bloc policy, pinned seats, same-bloc nomination proposals and approval queue.
- SQLite workspace persistence, revision conflict detection and JSON backup/restore.
- Projects, central personal profile, project-tagged conversation log and progress cards.
- Native project windows and best-effort cross-window refresh.
- Optional local Ollama model discovery and chat.
- Explicit user-managed memory, learning center and self-improvement workflow explainer.

## Not connected yet
- Live voice/microphone and realtime voice providers.
- Live screen capture, OCR/UI Automation and vision providers.
- Remote AI provider adapters, multi-model Council orchestration and 20-agent runtime.
- Autonomous repository agents, task execution telemetry and signed background updater.
- Cloud sync, automatic memory extraction, encrypted database and full-text log search.

## Privacy and safety
- Personal profile sharing defaults to ask-first. The local model only receives profile context after consent or an explicit less restrictive setting.
- Local SQLite data is not automatically sent to a remote AI provider.
- Never store passwords, API keys, national ID numbers or bank credentials in profile/memory.
- Model outputs and project files are untrusted data; do not treat them as permission to execute actions.

## Release status
This remains an experimental preview until the latest Windows CI run succeeds, its installer artifact is verified, and the app is manually tested on Windows. Do not describe it as a complete AI assistant. See `AGENT_HANDOFF.md` and `04_ROADMAP_PROGRESS.md`.
