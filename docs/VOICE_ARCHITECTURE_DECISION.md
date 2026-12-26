# Voice architecture decision (stap 4)

Stand: 20-12-2026. Bron: `files/council-rapport.md`, `docs/specs/PRO_ROADMAP.md`, `docs/specs/TOP10_STAPPENPLAN.md` (stap 4).

## Vraag

Welke spraakstack gebruiken we voor de Nederlandse voice assistant in de Tauri-app (Windows + Android), met €0 softwarekosten, self-hosted waar mogelijk, en zonder betaalde dienst als harde afhankelijkheid.

## Opties

1. **LiveKit** — WebRTC-transport + agent-framework, self-hosted server en agent workers.
2. **Pipecat** — Python-pipeline-framework, flexibele STT/LLM/TTS-koppeling, eigen transport (SmallWebRTC of LiveKit).
3. **Huidige stack** — Nederlandse Web Speech (browser-API) via Tauri WebView.

## Vergelijking (samenvatting)

| Onderwerp | LiveKit | Pipecat | Web Speech |
|---|---|---|---|
| Self-hosted €0 | Ja (open source), eigen infra | Ja (BSD-2), eigen infra | Ja, maar afhankelijk van browser/OS |
| Tauri Windows/Android | Via JS-client in WebView; gedrag varieert per WebView | Via browser-client + Python-backend | Niet betrouwbaar als productiebasis |
| WebRTC reconnect | Sterk (ICE restart + full reconnect) | SmallWebRTC: ICE-detectie + retries | Niet van toepassing |
| Nederlands | Provider-afhankelijk (Deepgram, Gradium, enz.) | Provider-afhankelijk (Speechmatics, Voice.ai, XTTS) | `nl-NL` mogelijk, kwaliteit onvoorspelbaar |
| Turn detection / VAD | VAD + adaptive interruption (sommige features LiveKit Cloud) | Silero VAD + Smart Turn | Geen controle |
| Barge-in | VAD-based + adaptive | Standaard aan, pipeline annuleert | Beperkt |
| Latency | Meetbaar per component (TTFB, first-audio) | 500–800 ms typisch, geen garantie | Niet meetbaar end-to-end |
| Licentie | Server Apache-2.0; SDK/plugins apart checken | Framework BSD-2; modelgewichten apart (XTTS non-commercieel) | Browser-feature |
| Privacy | Self-hosted houdt controle, mits STT/LLM/TTS lokaal | End-to-end self-hosted mogelijk | Browser bepaalt verwerking |
| Onderhoud | Transport/session machinerie, provider-updates | Pipeline-assembly, meer eigen keuzes | Minste code, meeste onzekerheid |

## Aanbeveling

- **Productie-desktopapp (reconnect en gesprekscontrole belangrijk):** begin met **LiveKit**, self-host server + agent indien gewenst, kies expliciet Nederlandse STT/TTS-providers.
- **Local-first of sterk aangepaste pipeline:** begin met **Pipecat**. Meer controle (VAD, STT, LLM, TTS los), maar meer eigen integratie en beheer.
- **Prototype, dicteren of fallback:** gebruik **Web Speech API**, niet als enige spraakstack voor Windows + Android.

## Voorwaarden

- Test Nederlandse audio met echte gebruikers, microfoons en exacte WebView-versies voordat we committeren.
- Geen betaalde dienst als harde afhankelijkheid; providers moeten swappable zijn.
- Latency-metingen (TTFB, time-to-first-audio, interruption-latency) verplicht in de app, niet aannemen.

## Wat we nu bouwen (Buffy-deel)

- `app/src/voice-state.js`: pure state machine (idle, requesting_permission, connecting, listening, thinking, speaking, interrupted, reconnecting, failed).
- `app/src/voice-metrics.js`: pure latency-metingen.
- LiveKit/Pipecat-integratie (Rust/Tauri) = eigenaar-werk na spike.

## Niet doen

- Geen betaalde dienst verplicht stellen.
- Geen vendor-lock-in: STT/LLM/TTS moeten apart swappable zijn.