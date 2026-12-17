# The Council — Code Review Report

**Date:** 2026-12-17
**Reviewer:** Kilo (AI agent)
**Scope:** Full repository read (all frontend JS, Rust src, tests, CI, docs, scripts)
**Repo state:** `main` at `b995c60`, clean working tree

## 1. Architecture Overview

The Council is a Windows-first Tauri 2 desktop AI workspace.

- **Frontend:** Vanilla ES module JS, Vite dev server on port 1420, 28 source files in `app/src/`, no framework, no TypeScript build step. Entry: `app/index.html` → `app/src/main.js`.
- **Backend:** Rust/Tauri 2 library crate `the_council_lib` (staticlib+cdylib+rlib), entry `app/src-tauri/src/main.rs` → `lib.rs::run()`. 8 Rust modules.
- **Storage:** SQLite WAL database at `%APPDATA%\The Council\the-council.sqlite3`, revision-based optimistic concurrency (`WORKSPACE_CONFLICT`).
- **Tests:** `node:test` based, 20 test files in `app/tests/`, run via `npm test` (which is `node --test`). Rust unit tests embedded in each `.rs` file.
- **CI:** 3 workflows — `guard.yml` (PR claim enforcement), `release.yml` (signed Ed25519 updates on main push), `windows-build.yml` (PR builds).

## 2. Area-by-Area Review

### 2.1 Updater (`app/src-tauri/src/updater.rs`, `app/src/updates-ui.js`, `app/scripts/*`)
**Status: Complete, security-hardened.**

- Ed25519 signed release manifests. Public key embedded via `UPDATE_SIGNING_PUBLIC_KEY` env at build time; private key only in GitHub Actions secret.
- Verifies signature before downloading installer; verifies SHA256 of installer against `SHA256SUMS.txt`.
- Backs up SQLite (`VACUUM INTO`) before install, keeps newest 10 backups.
- First version must be manually installed (SECURE_OPERATIONS.md).
- Token stored in Windows Credential Manager, never in SQLite/frontend/Git/artifacts.
- 400 MB installer cap, safe asset name validation.

### 2.2 Sync (`app/src-tauri/src/sync.rs`, `app/src/sync.js`)
**Status: Complete.**

- Each device writes only its own `devices/<device-id>.json` to private data repo `BigD2920/the-council-data`.
- Frontend merges all device snapshots by timestamp; local-only fields (`availableModels`, `localModel`) excluded from snapshot.
- Device ID validation: 8–64 chars, lowercase/digits/hyphens only.
- Knowledge files (`kennis/*.md`, `*.txt`) synced for personal context.

### 2.3 Selfwork (`app/src-tauri/src/selfwork.rs`, `app/src/selfwork-ui.js`)
**Status: Complete.**

- Clones `BigD2920/the-council` into app data folder; Claude Code makes read-only plan, then after owner approval edits isolated `council/task-*` branch.
- App (not agent) performs `git add`, `commit`, `push`, and `gh pr create`.
- `.claude/settings.local.json` deny list blocks `git push`, `git commit`, `gh pr create/merge`, `.git/**`, `.secrets/**`, `.env*`, `Read(.git/**)`, `Edit(.git/**)`.
- Sensitive path scanner blocks commits touching secrets/credentials/keys.

### 2.4 Providers (`app/src-tauri/src/providers.rs`, `app/src/connections.js`)
**Status: Complete.**

- 6 cloud providers: Groq, Gemini (AI Studio), OpenRouter (`:free` only), Cerebras, Mistral, GitHub Models.
- 2 CLI tools: `claude` (`-p --output-format text --permission-mode plan`), `gemini`.
- API keys in Windows Credential Manager (`keyring`), per-provider entries.
- Model name validation, OpenRouter `:free` suffix enforcement, image data URL validation (4 MB cap, JPEG/PNG/WebP only).
- Message validation: 1–24 messages, 12k chars each, 48k total, images only in user messages.

### 2.5 Council (`app/src/council-round.js`, `council-chat.js`, `specialist-teams.js`, `observatory.js`, `recommendations.js`, `app/src-tauri/src/task_registry.rs`)
**Status: Complete.**

- 20-seat roster: 5 Europe / 5 Asia / 5 Americas / 5 Other (Eurasia), enforced by `roster-policy.js` (`validateSeatLayout`, `findOpenSeat`, `canAssignCandidate`).
- Per-round member selection respects API keys, Claude role (boss/eindantwoord/lid/uit), bloc balance, rotation, bench substitution, 15-min rate-limit cooldown.
- Prompt messages capped at 12,000 chars each, 48,000 total (matches Rust Ollama/provider limits).
- Specialist teams: 6 roles, max 3 per role, screen role restricted to vision models, 3-stage collaboration (independent → error-check → synthesis).
- Observatory: model family classification, region scoring, auto-arrange with per-region max 5.
- Recommendations: max 3 per task, newest stable, no preview/lite/gemma.

### 2.6 Library (`app/src-tauri/src/library.rs`, `app/src/library.js`)
**Status: Complete.**

- Files in `Documenten\The Council\Bibliotheek\`, scopes: `algemeen` or `project:<id>`.
- Sanitizes Windows file names (reserved names CON/PRN/etc., path traversal blocked).
- Max 25 MB import, 200 kB text read, 2000 list entries, depth 6.
- Claude task: `plan` mode (read-only) vs `uitvoeren` mode (acceptEdits, no shell), snapshots before/after to compute diff.

### 2.7 Collaboration (`app/src/collaboration.js`, `app/src-tauri/src/task_registry.rs`, `app/src-tauri/src/lib.rs`)
**Status: Complete.**

- Shared task registry in `coordination/tasks.json` in `BigD2920/the-council-data`.
- GitHub Contents API SHA as compare-and-swap; max 200 tasks, 1 MB.
- Case-insensitive path overlap detection for claims.
- Statuses: claimed, in_progress, blocked, done, failed, cancelled.
- Stale heartbeat highlighted; never auto-releases claims.

### 2.8 Rules / Governance
**Status: Complete.**

- `AGENTS.md`: branch `ai/<name>/<task>`, claim via `claim:` in PR body, never merge own PR, no force-push, green CI before merge.
- `guard-check.sh` enforces area claims on every PR; independent PRs cannot claim same area.
- Version numbers only set by `release.yml` (`0.2.<run_number>`).
- `BRANCH_PROTECTION.md`: protect main via GitHub ruleset (requires PR, status checks, no force push).

## 3. Security Strengths

| Control | Implementation |
|---------|---------------|
| Signed updates | Ed25519, public key in build env, private key in GH Actions only |
| API key storage | Windows Credential Manager (`keyring`), never in SQLite/logs/backups |
| XSS prevention | HTML escaping everywhere, CSP in tauri.conf.json, NUL byte stripping, `javascript:` URL rejection |
| Action approval | Exact-match single-use token with expiry and mutation detection |
| Screen capture | Injection guard (`ONBETROUWBARE DATA`), vision-model-only screen team |
| DB integrity | SQLite WAL, revision-based optimistic concurrency, 100 MB cap |
| Selfwork sandbox | Deny list blocks push/commit/pr-create/merge, `.git/`, `.secrets/`, `.env*` |
| Sensitive path scan | Blocks commits to `.env`, `.ssh`, `.aws`, `.pem`, `.key`, `credentials.json`, `token.json` |

## 4. Unverified / Gaps

- `windows_build_verified: false` in `project-manifest.json` — Windows desktop build not yet verified by this reviewer.
- `automated_tests_verified: false` — tests exist but have not been run by this reviewer.
- Issue #20 active: `allam-2-7b` incoherent answer after Gemini/OpenRouter quota exhaustion — needs `council` claim evidence-based fix.
- PR #26 (native stack) pending; PR #25 (Copilot collaboration board UI) just merged.
- No test coverage workflow; no dependency scanning workflow.
- `app/src-tauri/src/` has no integration tests (only unit tests embedded in each file).

## 5. Recommendations for Next PRs

1. **Fix issue #20** — `council` claim: implement evidence-based fallback when `allam-2-7b` returns incoherent answers after quota exhaustion. Files: `app/src/council-round.js`, `app/src/observatory.js`.
2. **Run and verify tests** — `cd app && npm test` and `cargo test --manifest-path src-tauri/Cargo.toml`; update `project-manifest.json` flags.
3. **Add test coverage workflow** — GitHub Actions to report coverage on PRs.
4. **Complete PR #26** — native stack work.
5. **Signed updater security PR** — enable `UPDATE_BOOTSTRAP_APPROVED` variable, publish first signed release.

## 6. Files Read (complete inventory)

**Frontend (28):** `main.js`, `council-round.js`, `council-chat.js`, `specialist-teams.js`, `roster-policy.js`, `observatory.governance-ui.js`, `benchmarks.js`, `improvement.js`, `chat-queue.js`, `voice.js`, `screen.js`, `action-policy.js`, `connections.js`, `chat-render.js`, `collaboration.js`, `companion.js`, `selfwork-ui.js`, `updates-ui.js`, `sync.js`, `library.js`, `project-chat.js`, `personal-memory.js`, `apps.js`, `workspace-migration.js`, `status-ui.js`, `recommendations.js`, `style.css`

**Tests (20):** All `app/tests/*.js` files

**Rust (8):** `main.rs`, `lib.rs`, `providers.rs`, `library.rs`, `selfwork.rs`, `sync.rs`, `task_registry.rs`, `updater.rs`

**Build/CI:** `app/package.json`, `app/src-tauri/Cargo.toml`, `app/src-tauri/tauri.conf.json`, `app/vite.config.js`, `app/build.rs`, `app/src-tauri/capabilities/default.json`, `.github/workflows/{guard,release,windows-build}.yml`, `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/ai-task.md`, `scripts/guard-check.sh`

**Scripts (4):** `sign-update-manifest.mjs`, `verify-update-manifest.mjs`, `generate-update-key.mjs`, `generate-icon.mjs`

**Docs (10+):** `AGENTS.md`, `AGENT_HANDOFF.md`, `AI_ACTIVITY_LOG.md`, `AI_COLLABORATION_PROTOCOL.md`, `AI_CONTEXT_PACK.md`, `AI_DECISION_LOG.md`, `AI_HANDOFF_TEMPLATE.md`, `AI_WORK_TRACKER.md`, `docs/BRANCH_PROTECTION.md`, `docs/COORDINATION_PROTOCOL.md`, `01_` through `07_`, `DESIGN_DIRECTIONS.md`, `PROVIDER_PERMISSIONS_AND_FAILOVER.md`, `SECURE_OPERATIONS.md`, `CHANGELOG.md`, `README.md`, `USER_REQUIREMENTS_AND_DECISIONS.md`, `project-manifest.json`