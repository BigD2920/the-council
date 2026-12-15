#!/usr/bin/env bash
# Samenwerkingsbewaker: see AGENTS.md "Samenwerken zonder elkaar te breken".
set -euo pipefail

# area|path regex (extended). Keep in sync with the table in AGENTS.md.
AREAS='updater|^(app/src-tauri/src/updater\.rs|\.github/workflows/release\.yml|app/src/updates-ui\.js|app/scripts/.*(sign|key).*)$
sync|^(app/src-tauri/src/sync\.rs|app/src/sync\.js)$
selfwork|^(app/src-tauri/src/selfwork\.rs|app/src/selfwork-ui\.js)$
providers|^(app/src-tauri/src/providers\.rs|app/src/connections\.js)$
council|^app/src/(council-round|council-chat|specialist-teams|observatory|recommendations)\.js$
library|^(app/src-tauri/src/library\.rs|app/src/library\.js)$
collaboration|^(app/src/(collaboration\.js|main\.js|style\.css)|app/src-tauri/src/(collaboration|lib)\.rs|app/tests/coordination-policy\.test\.js|scripts/(agent-coordination|coordination-policy)\.mjs|\.github/workflows/agent-coordination\.yml|docs/COORDINATION_PROTOCOL\.md)$
rules|^(AGENTS\.md|AI_COLLABORATION_PROTOCOL\.md|AGENT_HANDOFF\.md|CHANGELOG\.md|\.github/workflows/(guard|windows-build)\.yml|scripts/guard-check\.sh)$'

changed=$(git diff --name-only "$BASE_SHA...$HEAD_SHA")
claimed=$(printf '%s\n' "${PR_BODY:-}" | grep -ioE '^[[:space:]]*claim:[[:space:]]*[a-z-]+' | sed -E 's/.*:[[:space:]]*//' | tr 'A-Z' 'a-z' | sort -u || true)
fail=0
touched=""
while IFS='|' read -r area regex; do
  if printf '%s\n' "$changed" | grep -qE "$regex"; then
    touched="$touched $area"
    if ! printf '%s\n' "$claimed" | grep -qx "$area"; then
      echo "::error::Deze PR wijzigt het gebied '$area' maar claimt het niet. Zet een regel 'claim: $area' in de PR-beschrijving."
      fail=1
    fi
  fi
done <<< "$AREAS"
echo "Gewijzigde gebieden:${touched:- geen}"
echo "Geclaimd: $(echo $claimed)"

# No other open PR may claim the same area.
if [ -n "$claimed" ]; then
  others=$(gh api "repos/$REPO/pulls?state=open&per_page=100" --jq ".[] | select(.number != $PR_NUMBER) | \"#\(.number) \(.body // \"\" | gsub(\"\\r\"; \"\"))\"" || true)
  for area in $claimed; do
    clash=$(printf '%s\n' "$others" | awk -v a="$area" 'BEGIN{IGNORECASE=1} /^#[0-9]+ /{pr=$1} tolower($0) ~ "claim:[[:space:]]*"a"([^a-z-]|$)" {print pr}' | sort -u | tr '\n' ' ')
    if [ -n "$clash" ]; then
      echo "::error::Het gebied '$area' is al geclaimd door open PR $clash. Wacht tot die gemerged of gesloten is."
      fail=1
    fi
  done
fi

# One version line: versions are only set by release.yml.
if git diff "$BASE_SHA...$HEAD_SHA" -- app/src-tauri/tauri.conf.json app/package.json app/src-tauri/Cargo.toml | grep -qE '^[-+][[:space:]]*"?version"?[[:space:]]*[:=]'; then
  echo "::error::Versienummers worden alleen door release.yml gezet. Verander 'version' niet in tauri.conf.json, package.json of Cargo.toml."
  fail=1
fi

[ "$fail" = 0 ] && echo "Samenwerkingsbewaker: alles in orde."
exit $fail
