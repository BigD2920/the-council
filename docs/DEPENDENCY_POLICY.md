# Dependency and build reproducibility policy

Status: proposal for review (Issue #93, P1). Does not change any runtime behaviour.

## Why

CI and local builds must install the same dependency versions every time. Without
lockfiles, `npm install` can resolve newer versions inside semver ranges, so a build
can succeed today and fail tomorrow without a code change.

## Current state

- The app dependencies live in `app/package.json`.
- `app/package-lock.json` is not on `main` yet. PR #151 proposes it (lockfile
  version 3). Rule 1 below applies once that PR is merged.
- The workflows currently run `npm install`. Switching them to `npm ci` requires a
  separate PR with `claim: rules` because `.github/workflows/*` is a protected area.
- The Rust side (`app/src-tauri`) has no committed `Cargo.lock` yet. Tauri desktop
  builds may pin it later in a separate PR; verify the Windows and Android builds
  before switching.

## Rules for contributors

1. Do not edit `app/package-lock.json` by hand. Change `package.json`, run
   `cd app && npm install --package-lock-only --ignore-scripts`, and commit both
   files in the same PR.
2. Prefer exact versions (`"1.2.3"`) over ranges (`"^1.2.3"`) for direct
   dependencies when an update is made on purpose.
3. One dependency change per PR. State the reason, the old and new version, and
   the exact test and build results in the PR description.
4. Never add a paid service or a dependency that sends user data to a third party
   without owner approval (`AGENTS.md`, hard rules).
5. Security updates may be prepared as a small PR, but the owner still merges.

## Update cadence

- Review outdated dependencies at least once per release cycle.
- Apply patch and security updates first, with a normal Windows build check.
- Major upgrades need a separate proposal with rollback plan.

## Rollback

Revert the dependency PR with `git revert`. If CI runs `npm ci`, restore the
previous `package.json` and `package-lock.json` together.

## Open items

- Switch workflow installs from `npm install` to `npm ci` (needs `claim: rules`).
- Decide whether to commit `Cargo.lock` for the Tauri app.
- Add an automated dependency update bot only after owner approval.
