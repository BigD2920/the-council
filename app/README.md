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

## Working local preview features
- Tauri desktop shell, dashboard, candidate observatory and 20 geographic seat placeholders.
- Exact 5/5/5/5 bloc policy, pinned seats, same-bloc nomination proposals and approval queue.
- Local persistence, activity timeline and JSON backup.
- Chat workspace UI with local-only message notes; it does not call an AI or generate answers.
- Explicit user-managed local memory: add and delete saved preferences/context.
- Learning center covering agents, workflows, Git branches/commits/PRs, permissions, verification and free-first use.
- Self-improvement workflow explainer.

## Visible but not connected
- Voice chat controls: no microphone is accessed; realtime provider is not integrated.
- Screen-share controls: no screen capture is started; Windows capture and vision adapters are not integrated.
- Chat AI response: no provider is connected.
- Council agents cannot yet read/write the repository autonomously.
- No automatic model discovery, multi-agent runtime, cloud sync or signed background updater.

## Memory and privacy
Memory and chat notes are stored in the app's local webview storage. They are not synchronized or automatically extracted from conversations. The user can delete individual memory entries. Do not store passwords, API keys or secrets.

## Important
The visible controls for unavailable integrations are intentionally disabled or clearly marked disconnected. Do not describe this preview as a complete AI assistant. See `AGENT_HANDOFF.md` and `04_ROADMAP_PROGRESS.md`.
