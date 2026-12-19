# The Council — Unified Product, Sync & Update Completion Standard

Status: implementation contract / not a claim that the features are already complete  
Owner intent: one Council product across Windows, laptop, tablet and Android; no personal access tokens, manual repository setup, or routine manual syncing.

## 1. Product promise

The user installs The Council once per device. After first launch, the app:
- identifies the installed app version and platform build;
- checks for a trusted update in the background;
- syncs opted-in Council data automatically whenever connectivity is available;
- keeps working offline and queues changes safely;
- resumes after restart without asking the user to paste a key or repeat setup;
- displays one consistent product UI and feature set, with platform-appropriate capabilities clearly indicated.

The user must never be asked to create a GitHub repository, generate a PAT, paste a token, understand GitHub permissions, or press a manual sync button during normal use.

"One version on every platform" means one source tree, one product version/release train, one shared data contract and compatible feature set. It does NOT mean one identical binary: Windows, Android and other operating systems require platform-specific packages and OS integration.

## 2. What the current implementation proves — and does not prove

Observed on `main` (source audit):
- `app/src/updates-ui.js` now offers GitHub Device Flow as the primary sign-in: the user approves a short code once per device. A fine-grained PAT remains available only inside a collapsed “old method” section. The user can still toggle sync and press “Nu synchroniseren”; this is not yet a hands-off, background-first setup.
- `app/src-tauri/src/sync.rs` stores the GitHub App access/refresh credentials in the OS keystore and reads/writes device snapshots to the configured private GitHub data repository. Device Flow removes manual token creation, but the app does not provision the private repository or GitHub account; repository access and the one-time authorization are still required.
- `app/src-tauri/src/updater.rs` contains a custom signed release/checksum updater; it is not the same thing as a complete cross-platform app update lifecycle.
- The latest published release observed during the original audit was Windows x64 only (EXE and MSI); re-check releases before using this as a current status claim. It is not evidence of an Android release.
- The GitHub App Device Flow and OS-keystore path described in PR #92 are now present on `main`; the remaining proof is real-device authorization, private-repo write access, Windows/Android keystore behavior, and a PC↔phone round-trip. A device-code authorization is safer and simpler than a PAT, but it remains an explicit one-time GitHub authorization—not invisible account provisioning. The legacy PAT fallback is still present.
- The update path is keyless for public release assets, but Android `update_install` remains Windows-only. Therefore it does not yet satisfy the full Android update requirement.

These are implementation gaps, not UI wording problems.

## 3. Target architecture

### 3.1 Shared application and release identity
- Keep one frontend/application source of truth and one semantic version across supported platforms.
- Build a separate signed artifact for each supported OS/CPU target.
- Publish one release manifest containing version, release channel, minimum supported version, mandatory/optional update flag, notes, platform artifact URLs, hashes and signatures.
- The app must reject downgrade, wrong-platform, wrong-architecture, malformed, unsigned or hash-mismatched packages.
- Feature flags and schema/API compatibility must be versioned. A platform must not advertise a feature until its implementation and acceptance tests pass.

### 3.2 Identity and authorization — no user-managed keys
Preferred UX:
1. First launch shows a normal **Doorgaan / Account verbinden** flow only if identity is required.
2. Use a first-party Council account with passkey/email OAuth or a trusted provider sign-in; use short-lived access credentials and rotating refresh credentials.
3. Keep credentials in the platform secure store (Windows Credential Manager/DPAPI, Android Keystore-backed storage; equivalent secure stores on any later platform).
4. Refresh silently. If revoked/expired, show one clear re-authentication prompt; never show raw tokens.
5. The client must never contain a server private key, GitHub App private key, service-role key or shared secret.

Do not make the user create or maintain a GitHub data repository. The current GitHub App Device Flow can be an interim bridge only if it can be made genuinely one-time, least-privilege, secure and supportable. It must not be marketed as "no setup" while asking users to copy codes or configure repos. Evaluate a Council-owned sync service before locking GitHub as the permanent user-data backend.

### 3.3 Sync service and data contract
- Cloud service is the source of cross-device replication; local SQLite remains the offline-first cache.
- Each user has a private, authenticated data namespace. Every request is authorized server-side against the authenticated user; never trust a client-supplied user ID.
- Use TLS, encryption at rest, least-privilege service credentials, rate limits, audit events and abuse controls.
- Use per-record IDs, revisions, updated timestamps, deletion tombstones and idempotency keys. Do not use last-write-wins for whole-database snapshots.
- Merge append-only chat/event history by stable IDs; merge independent entities by revision; detect concurrent edits and preserve both versions or surface a conflict. Deletion must replicate without resurrecting old records.
- Separate user data from device-local data: API keys, local model inventory, local files/library, machine paths, logs and hardware metrics must never silently sync.
- Provide automatic background sync on startup, after local writes (debounced), network restoration, app resume and a periodic safety interval. Add retry with exponential backoff+jitter, bounded queues, cancellation and overlap protection.
- Sync must continue directly between each device and the cloud when every other device—including the home PC—is powered off.
- Show a compact sync state (up to date / syncing / offline changes queued / action required) without requiring the user to open Settings.
- Provide a visible conflict-resolution flow and a complete export/restore path.

### 3.4 Backups, migrations and recovery
- Take an atomic, verified local database backup before destructive schema migrations and before applying an app update that can change stored data.
- Keep a rolling set of recoverable backups with retention limits; verify backup readability, not just file existence.
- Use forward-compatible migrations and explicit schema versions. A newer client must not silently corrupt data written by an older client.
- Cloud backup/restore must be independent from device-local backups. Test restore onto a clean second device.
- A failed update or migration must leave the previous working app/data recoverable.

## 4. Update experience — the requested normal desktop UX

### 4.1 Background behavior
- Check quietly on startup and periodically while online; never block app startup or chat.
- Download in the background with resumable transfer, size limits, disk-space checks and signature/hash verification before staging.
- Do not install while the user is in a critical operation. Stage safely and wait for a suitable moment.
- Do not restart or close the app without consent. Respect OS installation requirements.

### 4.2 Top-left update banner
A small, unobtrusive banner appears at the top-left of the main app window only when relevant:
- **Update beschikbaar** — version + short release note + button "Nu installeren" and "Later".
- **Downloaden** — real progress bar, percentage, downloaded/total size and cancel/retry when safe.
- **Klaar om te installeren** — button "Herstarten en bijwerken" plus "Vanavond" / "Later".
- **Bijwerken** — progress and clear explanation; disable duplicate install actions.
- **Bijgewerkt** — brief success state, then dismiss.
- **Mislukt** — plain-language error, retry and diagnostic ID; keep current version usable.

The progress bar must reflect actual bytes/installer progress, not a timer or guessed percentage. If the OS installer cannot expose reliable progress, show honest phases (download, verify, install, restart required) instead of fabricated percentages.

### 4.3 Restart policy
- Desktop: after verified staging, ask the user to restart. Save recoverable app state, close cleanly, run the signed installer/updater, verify exit/result, then relaunch. If installation fails, retain rollback path.
- Android: follow Android's supported installation/update mechanism. Prefer managed store distribution for automatic background delivery where available. If distributing APKs directly, Android may require the OS package installer and user confirmation; do not promise silent installation or bypass platform security.
- A platform-specific updater must report the same product-level states to the shared UI.
- No update should require a GitHub PAT or GitHub account merely to download a public signed application release.

## 5. Settings UX after completion

Replace the current developer-oriented card:
- Remove PAT text field, token creation links, private-repository creation instructions and manual sync checkbox/button from normal settings.
- Show **Account**: connected identity, "Verbonden" and a simple "Afmelden" action.
- Show **Apparaten**: friendly device names, platform, last seen and sync health; allow revoking a lost device.
- Show **Synchronisatie**: "Automatisch" with last successful sync and queued offline changes; manual "Nu synchroniseren" may remain under a troubleshooting/advanced section, never as the normal workflow.
- Show **Updates**: installed version, channel, last check, automatic checks enabled and "Nu controleren" as a secondary action.
- Keep developer diagnostics behind an explicit advanced/developer section. Never display credentials.

## 6. Required implementation work packages

### P0 — establish truth and remove misleading UI
- Audit every token/PAT/repo-creation path, updater command, platform cfg and data path.
- Produce a command-to-platform capability matrix from actual code, not docs.
- Identify all places that currently claim automatic sync/update without runtime proof.
- Remove any false "all devices synced" status based solely on a local preference or stale device list.

### P1 — identity and sync foundation
- Decide and document the permanent backend (Council-owned service vs interim GitHub App).
- Implement secure account authorization and credential refresh/revocation on Windows and Android.
- Provision the user's data namespace automatically; no manual repository creation.
- Implement authenticated server-side access control, per-record sync protocol, conflict handling, tombstones, retries, offline queue and device management.
- Add migration, backup, restore and export verification.

### P2 — unified updater and release pipeline
- Make versioning/release metadata authoritative and consistent across targets.
- Build/sign Windows x64 and Android packages from the same tagged source; add other platforms only when supported and tested.
- Publish per-platform manifests/assets and verify signatures/hashes before installation.
- Implement desktop staging/restart/rollback and Android's compliant update flow.
- Add top-left update banner with truthful progress and explicit restart consent.
- Ensure failed update checks never disable normal app use.

### P3 — integration and UX
- Remove PAT/repository setup from ordinary UI.
- Turn on background sync by default after account authorization, with clear privacy disclosure and opt-out.
- Ensure app resume/network reconnect/startup sync; show unobtrusive global status.
- Ensure identical core data and product version on PC/laptop/Android; mark genuinely platform-specific capabilities honestly.

### P4 — security, QA and release gate
- Threat-model account takeover, token theft, cross-user data leakage, replay, stale writes, malicious update metadata, downgrade, signature substitution, path traversal, oversized payloads and interrupted migrations.
- Test authorization expiry/revocation, device loss, offline edits, simultaneous edits, deletion, clock skew, corrupted local DB, interrupted downloads, low disk space, failed installer, rollback and app upgrade from every supported prior version.
- Run unit/integration tests plus real Windows and Android device tests. CI green alone is not device acceptance.
- Require independent review of auth, sync, updater and migration code. No author self-approval.
- Release only when all P0/P1/P2 acceptance criteria below pass.

## 7. Definition of done — owner acceptance tests

A release is NOT "finished" until all tests below have evidence attached to the exact release commit:

1. Fresh Windows install: no GitHub PAT, no repository setup, no terminal or developer instructions.
2. Fresh Android install: no GitHub PAT, no repository setup; sign-in/first-run is clear and minimal.
3. Sign in once per device; subsequent launches refresh credentials silently until revoked/expired.
4. Create a chat on Windows; within the documented sync target it appears on Android and laptop while the Windows PC is shut down.
5. Edit different records offline on two devices; reconnect; both changes survive.
6. Concurrent edits to the same record do not silently destroy either user's content.
7. Delete a project/memory on one device; it remains deleted after sync and restart on all devices.
8. API keys, local files, machine paths and local-only model data do not appear in cloud payloads.
9. Update published: all supported platforms detect the same release version.
10. Desktop shows top-left banner; download progress equals actual transfer; signature/hash are verified; user can defer; restart/install succeeds and relaunches.
11. Android update arrives through the supported Android delivery mechanism; no silent-install promise is made where Android requires confirmation.
12. Network loss, expired login, revoked access, invalid signature, corrupted download and failed migration produce actionable errors without data loss.
13. Restore a verified backup onto a clean device and compare expected records/counts.
14. Confirm the app remains usable when sync/update services are unavailable.
15. Publish a release evidence report with commit SHA, artifact checksums/signatures, test device/OS versions, test results and known limitations.

## 8. Current PR #92 disposition

PR #92 is useful groundwork, not acceptance of the finished product. Before considering it merge-ready:
- reconcile it with current main and current release pipeline;
- remove any claim that Android app updating is complete while `update_install` is Windows-only;
- prove actual GitHub App configuration, redirect/device flow, token refresh, secure storage on both platforms and Contents:write access;
- decide whether the GitHub private data repo is an interim bridge or the permanent sync backend;
- test a real PC↔Android round-trip with the PC powered off;
- remove PAT fallback from the normal UI (it may remain temporarily behind developer diagnostics only);
- attach Windows + Android build and device-test evidence.

Do not merge PR #92 solely because it is conflict-free or unit tests pass. Do not close it until its useful work is either integrated or explicitly superseded.

## 9. Product decisions to keep stable

- No user-generated PATs or API keys for core app operation.
- No manual GitHub repository setup.
- No always-on home PC requirement.
- No routine manual sync.
- No silent loss of user data.
- No unsigned updates or bypass of OS security.
- User may defer restart; the app never force-quits during active work.
- One shared product/release train, with platform-specific signed packages.
- Privacy-first: local secrets and user data are not sent to external AI providers or unrelated services without explicit permission.
