# Product pattern research — The Council

Date: 2026-12-18
Purpose: translate proven patterns from established products and official platform documentation into concrete Council design decisions.
Scope: update UX, identity, cross-device data, offline behavior and rollout.
This is a research memo, not a claim that the features are implemented or that a vendor has been selected.

## 1. Reference products and what to borrow

### Microsoft Teams desktop updates
Official Microsoft support describes Teams desktop as automatically updating while idle, with an update notice at the top of the window and an explicit "Update and restart" action. Mobile Teams updates are delivered through Google Play / Apple App Store.
Council pattern:
- unobtrusive in-app banner at the top edge (owner requested top-left);
- background update while idle;
- explicit restart action and defer option;
- mobile distribution through the platform's store/update mechanism rather than a custom silent installer.
Source: https://support.microsoft.com/en-us/teams/notifications-settings/update-microsoft-teams

### Tauri updater
Current Tauri v2 updater documentation describes signed updates and a static JSON/update-server manifest. It requires a public verification key in the app and a protected private signing key in the release pipeline. Its current docs list Windows, Linux, macOS, Android and iOS support; platform-specific installer and OS behavior still needs validation for this app's exact Tauri/plugin version.
Council pattern:
- use the official updater plugin where it is supported and compatible, instead of maintaining an unnecessary custom updater;
- release signing private key stays in protected CI/release secrets, never in the app, GitHub issue, or user's settings;
- public verification key may ship in the app;
- update manifest contains version, platform/architecture, artifact URL, signature, release notes and minimum version;
- verify exact Tauri version, Android support and installer flow before promising cross-platform updates.
Sources:
- https://v2.tauri.app/plugin/updater/
- https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/updater

### Android in-app updates
Google Play Core provides flexible updates (download in background while app remains usable) and immediate updates (full-screen required update handled by Play and app restart). It supports Android phones, tablets and ChromeOS on supported API levels.
Council pattern:
- if Council is distributed through Google Play, use Play Core flexible update for normal releases and immediate update only for critical security/compatibility releases;
- if Council is distributed as a sideloaded APK, document the OS package-installer confirmation and do not claim silent installation;
- keep the app-level update banner/state consistent, but let Android/Play own installation confirmation.
Source: https://developer.android.com/guide/playcore/in-app-updates

## 2. Cross-device data and identity patterns

### Supabase pattern (candidate, not selected)
Supabase combines Postgres, Auth, Row Level Security (RLS), Realtime and Storage. Auth issues and refreshes user sessions; RLS enforces per-user row authorization at the database boundary; Realtime streams changes.
Council pattern:
- evaluate a managed Postgres + Auth + RLS backend for user-owned records;
- enforce per-user access in database policies, not only in frontend filters;
- use Realtime as a notification/change feed, not as the only durable sync mechanism;
- retain a local SQLite cache and a versioned per-record sync protocol;
- keep service-role credentials server-side only.
Sources:
- https://supabase.com/docs/guides/auth
- https://supabase.com/docs/guides/getting-started/the-supabase-way-to-build
- https://supabase.com/realtime

Important trade-off: managed backend free tiers, project pausing, storage/egress limits, region availability and future pricing must be checked before adoption. The user's €0 default means no paid plan or surprise spend. Keep schema portable PostgreSQL and provide export/backup so vendor migration is possible.

### Firebase / Cloud Firestore pattern (comparison)
Firestore supports offline cache and synchronizes writes when devices reconnect. Its documented conflict rule for multiple writes to the same document is last-write-wins.
Council conclusion:
- useful reference for seamless offline UX;
- do not adopt naive whole-document last-write-wins for Council projects, memories or long chats where overwriting user work is unacceptable;
- if evaluated, put conflict-aware versioning and immutable events above the document store.
Source: https://firebase.google.com/docs/firestore/manage-data/enable-offline

## 3. Recommended Council design (evidence-based proposal)

1. **Identity:** normal first-run sign-in to a Council account, using passwordless email/passkey or a mainstream OAuth provider. One sign-in per device; secure OS credential store; silent refresh; clear re-auth prompt only after revocation/expiry. No personal GitHub PAT, no manually created data repository.
2. **Data:** local SQLite remains the fast offline cache. Cloud records are per-user, versioned entities with stable IDs, revisions, updated timestamps, deletion tombstones and idempotency keys. Merge by entity/event, not by replacing a whole SQLite snapshot.
3. **Conflict safety:** append-only chat events merge by stable event ID. Independently edited entities use revisions and explicit conflict detection. Never silently discard concurrent edits. Deletion tombstones prevent old devices resurrecting removed data.
4. **Transport:** background sync on startup, local write (debounced), network restoration, resume and periodic retry. Use exponential backoff+jitter, bounded queues, idempotency and single-flight protection. Cloud sync must work with the home PC switched off.
5. **Updates:** one product release version, separate signed artifacts per OS/architecture, authoritative manifest, signature/hash verification, staged download, real byte progress, top-left banner, Later/Restart controls and rollback/recovery.
6. **Android:** prefer Play distribution + Play flexible updates for normal releases. If owner chooses sideloading, clearly disclose that Android may require package-installer approval. Do not pretend Windows updater code updates Android.
7. **Privacy:** never sync provider API keys, local paths, local files or device secrets by default. Keep user-owned data encrypted in transit and at rest; enforce per-user authorization server-side.
8. **Operational transparency:** show app version, update state, sync state, last successful sync, queued offline changes and recoverable errors in one small status surface. Do not show GitHub implementation details to ordinary users.

## 4. Decision matrix

| Pattern | Strong point | Risk / limitation | Council stance |
|---|---|---|---|
| Teams desktop update UX | Idle background update + top-window notice + restart | Product-specific implementation | Copy the UX pattern |
| Tauri signed updater | Signed artifact verification and release manifest | Exact platform/plugin support must match pinned Tauri version | Prefer official plugin over bespoke updater where compatible |
| Google Play flexible updates | OS-managed background download/install state | Requires Play distribution; Android controls install flow | Preferred Android route if Play publishing is accepted |
| Supabase Auth + Postgres RLS + Realtime | Standard identity, relational records, authorization at DB boundary | Free-tier reliability/limits/region/pricing; vendor ops | Shortlist for prototype, not yet approved |
| Firestore offline cache | Simple offline persistence | Same-document conflicts are last-write-wins | Borrow offline UX; avoid naive conflict model |

## 5. Required experiments before vendor/platform lock-in

- Prototype a Windows + Android sign-in with secure token refresh and revoke.
- Sync a chat event from Windows to Android while Windows is powered off.
- Perform simultaneous offline edits and prove no silent data loss.
- Verify row-level isolation using two test accounts.
- Test backup export and restore to a clean device.
- Build signed Windows and Android artifacts from the same tagged commit.
- Verify update manifest signature/hash and interrupted download recovery.
- Test desktop defer/restart UX and Android Play/sideload update flow on a real device.
- Record actual free-tier quotas, region, retention, pause behavior, backup and migration cost before any production choice.

## 6. Sources
- Microsoft Teams update behavior: https://support.microsoft.com/en-us/teams/notifications-settings/update-microsoft-teams
- Tauri v2 updater: https://v2.tauri.app/plugin/updater/
- Tauri updater plugin repository: https://github.com/tauri-apps/plugins-workspace/tree/v2/plugins/updater
- Android Play Core in-app updates: https://developer.android.com/guide/playcore/in-app-updates
- Supabase Auth: https://supabase.com/docs/guides/auth
- Supabase build architecture and RLS guidance: https://supabase.com/docs/guides/getting-started/the-supabase-way-to-build
- Supabase Realtime: https://supabase.com/realtime
- Firestore offline persistence and conflict semantics: https://firebase.google.com/docs/firestore/manage-data/enable-offline
