# Decisions and research sources
Research date: 2026-12-14 | Version 0.1.0

## Findings
- Tauri 2 documents `setAlwaysOnTop`, separate webview windows, window customization and a global-shortcut plugin. This supports a compact companion, subject to Windows validation.
- Windows.Graphics.Capture supports user selection of a display or application window via system UI and a visible yellow capture border.
- Microsoft UI Automation exposes structured information for many desktop UI elements; OCR/vision is still needed for custom or inaccessible UI.
- OpenAI Realtime supports low-latency speech-to-speech and WebRTC client connections. Credentials should be created by a trusted server.
- Gemini Live supports real-time bidirectional audio/video and text; session and modality constraints must be checked.
- ElevenLabs documents realtime interactive voice over WebSocket.
- Anthropic Computer Use can request screenshots, zoom, clicks and typing, but the application provides and executes the environment actions; this must remain behind the Council approval broker.
- Model APIs and identifiers change. A dynamic model registry and dated pricing/capability snapshots are required.

## Decision records
ADR-001 Desktop: Tauri 2 + React/TypeScript + Rust native layer. Proposed.
ADR-002 Companion: separate frameless window, always-on-top, tray, shortcut. Proposed.
ADR-003 Screen: Windows.Graphics.Capture + UIA + OCR + vision. Proposed.
ADR-004 Voice: provider-neutral adapter; OpenAI Realtime, Gemini Live, ElevenLabs candidates. Benchmark before final choice.
ADR-005 Council: 20 geographic seats; route dynamically; benchmark before top-three designation.
ADR-006 Approval: exact user approval for computer actions, paid services, external data sharing and production deployment. Required.
ADR-007 Collaboration: private GitHub repository as source of truth. Confirmed; repository created and verified private.

## Official sources
- Tauri window API: https://v2.tauri.app/reference/javascript/api/namespacewindow/
- Tauri window customization: https://v2.tauri.app/learn/window-customization/
- Tauri global shortcut: https://v2.tauri.app/plugin/global-shortcut/
- Microsoft screen capture: https://learn.microsoft.com/windows/uwp/audio-video-camera/screen-capture
- Microsoft UI Automation: https://learn.microsoft.com/en-us/windows/desktop/winauto/entry-uiauto-win32
- OpenAI Realtime: https://developers.openai.com/api/docs/guides/realtime
- OpenAI WebRTC: https://developers.openai.com/api/docs/guides/voice-webrtc
- Gemini Live: https://docs.cloud.google.com/gemini/platform/models/live-api
- Anthropic Computer Use: https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
- Anthropic Vision: https://platform.claude.com/docs/en/build-with-claude/vision
- ElevenLabs WebSocket: https://elevenlabs.io/docs/eleven-agents/libraries/web-sockets
- Mistral API: https://docs.mistral.ai/api
- DeepSeek model list: https://api-docs.deepseek.com/api/list-models/

## Open research
- Exact current model IDs, prices and API availability for all 20 seats.
- Lawful access, sanctions/payment restrictions and data terms for Russian providers.
- Data residency/retention per provider.
- Dutch voice quality and Dutch-English switching benchmark.
- Windows screen understanding benchmark on actual apps.
- Tauri behavior with multiple monitors, HDR, high DPI and fullscreen games.
- Whether remote sync is required in MVP.

## Local AI chat implementation research (2026-12-14)
- Ollama local API introduction: https://github.com/ollama/ollama/blob/main/docs/api/introduction.mdx — local server base URL is `http://localhost:11434/api`; local inference does not require an API key.
- Ollama API reference: https://github.com/ollama/ollama/blob/main/docs/api.md — `GET /api/tags` lists installed models; `POST /api/chat` accepts message history and supports non-streaming responses with `stream: false`.
- Implementation choice: first experimental chat adapter calls only the fixed loopback host `127.0.0.1:11434` from Rust. This is a practical free-first prototype, not a final provider architecture decision. Ollama can also proxy cloud models; users must select a genuinely local model for offline/private inference.
