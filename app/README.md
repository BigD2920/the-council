# The Council Desktop Preview

Windows-first Tauri 2 desktop shell. The preview is local-first and requires no API key or subscription.

## Run
Requirements: Windows 10/11, Node.js 22+, Rust stable/MSVC build tools and WebView2 Runtime.
```powershell
cd app
npm install
npm test
npm run tauri -- dev
```
Build: `npm run tauri -- build`. Installers, if CI succeeds, are uploaded as GitHub Actions artifacts. The Windows build requires `src-tauri/icons/icon.ico`; verify the latest CI run before using an installer.

## Local AI chat (new, experimental)
- The desktop app can discover locally installed Ollama models through the loopback-only Rust adapter at `127.0.0.1:11434`.
- Choose a model under Settings → Local AI (Ollama); chat then calls Ollama's local `/api/chat` endpoint. The app does not send requests to a Council cloud provider.
- Install Ollama separately and download a model first. Model size/performance depends on the PC's RAM, GPU and model quantization.
- Cloud-labelled model names are filtered from the picker. Ollama itself can be configured to proxy cloud models under custom names; users must choose a genuinely local downloaded model if they require offline/private inference.
- Chat context includes up to 18 recent user/assistant turns and up to 20 manually saved memory notes (capped). No tools or computer actions are exposed to the model.

## Shared projects workspace (experimental)
- Projects can be created and opened in separate native Tauri windows. Each project has a progress percentage and current phase that the user can update manually.
- A single central profile stores name, region, work experience, education, skills and preferences for reuse across projects. Default policy is ask-first; the chat asks before passing profile context to the selected local Ollama model.
- Chat messages and assistant replies are logged locally with project IDs. This uses WebView localStorage, not a transactional database; simultaneous-window writes, storage limits and long-term retention need a SQLite migration before this is suitable as a permanent archive.
- The profile and project records are local to the app installation; there is no cloud sync or cross-device sync.

## Working local preview features
- Tauri desktop shell, dashboard, candidate observatory and 20 geographic seat placeholders.
- Exact 5/5/5/5 bloc policy, pinned seats, same-bloc nomination proposals and approval queue.
- Local persistence, activity timeline and JSON backup.
- Chat workspace with optional local Ollama model responses; without a selected model it remains in local-note mode.
- Explicit user-managed local memory: add and delete saved preferences/context.
- Learning center covering agents, workflows, Git branches/commits/PRs, permissions, verification and free-first use.
- Self-improvement workflow explainer.

## Visible but not connected
- Voice chat controls: no microphone is accessed; realtime provider is not integrated.
- Screen-share controls: no screen capture is started; Windows capture and vision adapters are not integrated.
- Cloud AI provider adapters and remote multi-model routing are not connected.
- Council agents cannot yet read/write the repository autonomously.
- No automatic model discovery, multi-agent runtime, cloud sync or signed background updater.

## Memory and privacy
Memory and chat notes are stored in the app's local webview storage. They are not synchronized or automatically extracted from conversations. The user can delete individual memory entries. Do not store passwords, API keys or secrets.

## Important
The visible controls for unavailable integrations are intentionally disabled or clearly marked disconnected. Do not describe this preview as a complete AI assistant. See `AGENT_HANDOFF.md` and `04_ROADMAP_PROGRESS.md`.
