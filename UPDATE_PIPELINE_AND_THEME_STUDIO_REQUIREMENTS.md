# Update pipeline and appearance studio — owner priorities

Date: 2026-12-15
Status: approved product requirements; implementation not yet claimed

## Priority 0 — reliable self-updating from the repository

The owner's immediate priority is to stop manually downloading installers for routine updates and to make The Council capable of safely developing from its GitHub repository.

### Distinguish the three update flows

1. **Installed-app update (user-facing):** the running app checks the canonical stable release, downloads the correct signed/verified update payload in the background, verifies its authenticity and integrity, stages it, installs it, and restarts. The user should not visit GitHub or manually download an installer. Show progress, release notes, retry, defer, and rollback/recovery status.
2. **Development workspace sync:** an explicitly enabled developer mode connects a local working copy to the configured repository/branch, fetches changes, shows incoming/outgoing commits and conflicts, and can open/switch to a task branch. It must never silently overwrite uncommitted local work or another agent's branch.
3. **Self-improvement delivery:** Council agents propose changes on isolated branches, run tests, create PRs, obtain independent review, and present a concise approval card. Only approved, passing changes may be merged into the release branch. A merge triggers CI, release creation, and the installed-app updater. The app must not rewrite its own installed executable directly from arbitrary source files in GitHub.

### Required update behaviour

- One canonical release channel and explicit stable/beta/development channel selection.
- Automatically check on startup and periodically while running, with backoff and manual "Check now".
- Download and stage silently in the background; no browser, installer hunting or repeated user steps.
- Use Tauri's supported updater/signature verification where possible. If retaining a custom updater, require cryptographic signature verification in addition to SHA-256; a checksum hosted beside an asset is integrity checking, not publisher authentication.
- Never embed a private GitHub token in the frontend, source, logs, database or installer. Prefer public signed release metadata/assets if repository visibility permits; otherwise use the narrowest viable credential scope stored in OS credential storage and explain expiry/revocation.
- Avoid depending on a long-lived personal token for normal updates if a signed public release endpoint can serve the update safely. Do not silently broaden repository permissions.
- Verify platform, architecture, version, signature, package format and compatibility before installation.
- Preserve user data: WAL-safe database backup, migration checks, adequate disk space, atomic staging, failure recovery and documented rollback.
- Do not install a downgrade unless explicitly selected as recovery.
- Do not update while critical writes/tasks are active; defer safely and explain why.
- Show truthful states: checking, available, downloading, verifying, ready, installing, restarting, current, failed, deferred, rollback.
- Handle offline mode, rate limits, expired credentials, missing assets, interrupted downloads, corrupt payloads and failed migrations.
- Keep an auditable update history: previous/current version, source release/tag/commit, verification result, timestamps, outcome and rollback point. Never log credentials.
- Build and test the actual Windows installer/update path in CI and on a Windows runtime before claiming complete.
- Release only from the reviewed canonical branch. A successful build on an intermediate feature branch is not a production release.
- Never auto-merge PRs, approve model-generated changes, or deploy unreviewed self-modifications.

### Development-from-repo behaviour

- Make the repository/branch visible in Settings → Development & Updates.
- Show current branch, local commit, remote commit, dirty working tree, ahead/behind count, active task branches and sync timestamp.
- Fetch before proposing a sync. Show a diff and conflict list before any destructive operation.
- Preserve uncommitted changes; stash/backup only with explicit user approval and clear restore controls.
- Keep each AI contributor on an isolated branch and PR, with task ownership and file/resource claims from the collaboration protocol.
- The app may orchestrate local Git operations only through a constrained, auditable service; no arbitrary shell commands from model output.
- Never let an AI overwrite another agent's work, force-push, merge its own PR or alter the stable branch without owner approval.
- A repo update is source code, not a runnable Windows binary. CI must build, test, sign/verify and publish the installable update artifact.

### Acceptance criteria

1. A user with an installed supported version receives a new approved stable release without manually opening GitHub or downloading an installer.
2. Signature verification fails closed; modified or unsigned payloads are never installed.
3. A failed/interrupted update leaves the previous working app and user data recoverable.
4. App reports exact version, release channel, source commit, update status and last successful check.
5. Development sync shows local/remote state and never destroys dirty work.
6. Council-generated code changes follow branch → tests → independent review → owner approval → merge → CI release → app auto-update.
7. Tests cover version comparison, manifest validation, signature failure, interrupted download, backup/migration failure, rollback, channel selection and dirty-tree/conflict handling.
8. End-to-end Windows update tests are recorded with exact CI/run evidence.

## Priority 1 — Settings: extensive Theme & Layout Studio

The owner wants a substantial settings area where he can freely experiment with colours and screen arrangements. This is a real interactive customization system, not a small list of preset themes.

### Theme controls

- Built-in light, dark, system, high-contrast and several curated visual themes (including futuristic/neon and classic/round-table directions).
- Full custom palette editor with colour pickers and HEX/RGB input for: app background, surfaces/cards, sidebar, chat, primary/secondary accent, buttons, borders, hover/selected states, text, muted text, success, warning, error and info.
- Live preview across representative screens and components before applying.
- Preset gallery with preview, duplicate, rename, reset, import/export and restore defaults.
- Separate light/dark palettes; accessible contrast warnings and one-click contrast correction.
- Optional gradients, subtle textures, corner radius, shadows, density and animation intensity. Respect reduced-motion and system accessibility preferences.
- Persist settings locally per user/device; do not sync/export secrets or personal content with a theme.

### Layout studio

- Adjustable left navigation/sidebar width and visibility.
- Adjustable right-side question/approval rail width and visibility; it remains available while the main conversation scrolls.
- Chat/content width, max-width, spacing, font size, line height, message density and code block sizing.
- Reorderable or hideable panels/widgets with sensible minimum widths and reset.
- Layout presets: Focused Chat, Council Dashboard, Research Workspace, Coding Workspace, Voice/Screen mode and Custom.
- Responsive behaviour for different window sizes and high-DPI displays; no horizontal page overflow.
- Drag-to-resize with keyboard-accessible alternatives and reset controls.
- Preview mode with Apply / Cancel / Reset; changes should not corrupt or lose the current chat draft.
- Save multiple named workspace layouts and choose a startup layout.

### Acceptance criteria

1. Theme and layout changes preview live without restarting.
2. Custom colours can be entered by picker and exact HEX value.
3. Settings persist after app restart and can be reset.
4. A user can resize/reorder/toggle the navigation, conversation and decision rail.
5. Layout adapts to narrow and wide windows without clipping or horizontal overflow.
6. High-contrast and reduced-motion preferences are respected; contrast issues are surfaced.
7. Theme export/import is validated and contains only presentation settings.
8. Automated tests cover persistence, invalid colour input, reset, responsive breakpoints and draft preservation.

## Delivery order

- First: audit and harden the current updater and release pipeline; make the normal user update genuinely automatic.
- Second: implement safe repository development sync and approval-gated self-improvement delivery.
- Third: build Theme & Layout Studio as a separate coherent settings feature.
- Do not claim any requirement in this document is implemented until code, tests and Windows runtime evidence exist.


## Priority 0A — one synchronized product across desktop, laptop and future phone

The owner clarified that version alignment and workspace continuity across devices are part of the same goal. The Council must feel like one product, not separate installations with diverging state.

### Three distinct synchronization layers

1. **Release/version synchronization:** all supported devices track the same approved product release/channel and source version. Each platform receives its own compatible artifact from the same version/tag/source commit. Never deliver a Windows installer to a phone. Desktop auto-update should not require manual installer downloads. Mobile distribution must respect Android/iOS platform policies; do not promise silent installation where the OS/store requires user action.
2. **Workspace/data synchronization:** projects, conversations, memory, preferences, files/knowledge references, and long-running task state can follow the owner between desktop PC, laptop and later phone. Keep device-specific settings, hardware details, local model inventories, machine paths, caches and credentials local unless there is a specific safe reason to share them.
3. **Development synchronization:** the canonical GitHub repository remains the source-code authority. Local development clones fetch and contribute through isolated branches and PRs. This is not the same as syncing user data or installing a release.

### Cross-device protocol requirements

- Support Windows desktop/laptop first, but design a platform-neutral protocol and identity/device registry suitable for Android/iOS.
- Give every device a stable revocable device identity; support device naming, last-seen status, authorization and remote revoke.
- Replace last-write-wins for important shared objects with stable IDs, per-record revisions, conflict detection, merge policies and a visible conflict-resolution inbox. Preserve both sides when concurrent edits cannot be safely merged.
- Use tombstones for deletions so removed records do not reappear from stale devices.
- Queue local changes while offline; retry idempotently when online; surface stale sync and conflicts honestly.
- Encrypt sensitive data in transit and at rest; use platform-native secure credential storage (Windows Credential Manager, macOS Keychain, Android Keystore, iOS Keychain). Never copy credentials/API keys into synced snapshots.
- Keep the private GitHub data repository only as an interim transport if appropriate. Assess a dedicated sync backend before production mobile use; do not treat GitHub Contents API as a scalable multi-device database.
- Sync status must show current device, authorized devices, last successful sync, pending changes, conflicts and errors.
- User can choose which data categories sync and revoke a device without deleting the local data on other devices.

### Self-improving Council and AI roster growth

- Self-work must expand beyond a single Claude Code path into a coordinated multi-agent workflow using connected eligible providers and local tools. Do not assume every AI provider offers code execution or repo access.
- Agents may discover new AI/model/tool candidates, gather legal/accessibility and geographic-origin evidence, benchmark task quality, latency, cost/quota and privacy, then propose additions or same-bloc replacements.
- Maintain the exact 20-seat 5/5/5/5 invariant. Candidate discovery is not automatic membership; permanent changes require owner approval.
- Council may implement code in isolated branches, run tests, create PRs and request independent review. It cannot approve its own changes, merge, broaden permissions, incur paid spend or deploy without explicit owner approval.
- Self-optimization must use measured evidence (crashes, latency, task success, regressions, user feedback and resource usage), label uncertainty, and retain rollback paths.

### Cross-device acceptance criteria

1. Two Windows devices can share the same approved app version/channel and update without manual installer downloads.
2. Shared projects/conversations/tasks synchronize without silently discarding concurrent edits.
3. Device-specific models, paths, credentials and hardware settings remain local.
4. Offline changes queue and later reconcile safely; deletions remain deleted through tombstones.
5. The same workspace protocol can be used by a future phone client without depending on Windows-only APIs.
6. Each platform release records the same product version and source commit, but uses its own signed compatible artifact.
7. AI recruitment and self-improvement produce auditable proposals, benchmarks, PRs and independent review while preserving owner control.

Implementation audit on main found an existing per-device JSON sync prototype and Claude-only self-work prototype. These are starting points, not proof that cross-platform synchronization or general multi-agent self-improvement is complete. See GitHub Issue #15 for the implementation work packages and discovered risks.

