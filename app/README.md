# The Council Desktop Preview

Windows-first Tauri 2 desktop shell. This first preview is local-first: roster management, candidate observatory, approval queue, local persistence and JSON backup work without API keys or subscriptions.

## Requirements
- Windows 10/11
- Node.js 22+
- Rust stable + MSVC build tools
- WebView2 Runtime

## Run in development
```powershell
cd app
npm install
npm run tauri -- dev
```

## Test and build
```powershell
cd app
npm install
npm test
npm run tauri -- build
```

Installers are produced under `src-tauri/target/release/bundle/`. The GitHub Actions workflow runs the roster tests and attempts Windows packaging. Check the latest workflow result; do not assume an installer exists unless a successful artifact is published.

## Included in preview
- Real Tauri desktop window shell.
- Local candidate observatory and manual candidate entry.
- Exactly 20 geographic seats, five per bloc.
- Same-bloc seat proposals with explicit user approval.
- Pin/lock seats; pinned empty seats cannot be nominated.
- Duplicate active candidate assignment guard.
- Improvement proposal board with approve/reject.
- Local persistence, JSON export and local activity timeline.
- Unit tests for 5/5/5/5, same-bloc assignment, pinned seats and duplicate assignments.

## Not included yet
No real model API calls, live screen capture, microphone/voice, computer control, cloud sync, automatic model discovery, multi-agent collaboration or signed background updater. The initial candidate list is research-only; no provider is represented as activated or benchmark-certified.

## Data and cost
No paid services are required to run this preview. Local data stays in the app's webview storage. The UI does not transmit candidate data to providers.
