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
collaboration|^(app/src/(collaboration\.js|main\.js|style\.css)|app/src-tauri/src/(task_registry|lib)\.rs|app/tests/task-registry-ui\.test\.js|docs/COORDINATION_PROTOCOL\.md)$
council-self|^docs/(COUNCIL_SELF_WORK\.md|council-selfwork-policy\.json)$
rules|^(AGENTS\.md|LEES_DIT_EERST\.md|AI_COLLABORATION_PROTOCOL\.md|AGENT_HANDOFF\.md|CHANGELOG\.md|\.github/workflows/(guard|windows-build|automerge)\.yml|scripts/guard-check\.sh)$'

changed=$(git diff --name-only "$BASE_SHA...$HEAD_SHA")
# Normaliseer: strip onzichtbare/zero-width tekens en forceer lowercase voor claim-parse.
normalized_body=$(printf '%s\n' "${PR_BODY:-}" | tr -d $'\u200b\u200c\u200d\ufeff' | sed 's/[[:cntrl:]]//g')
known_areas="updater sync selfwork providers council library collaboration council-self rules"
claimed=$(printf '%s\n' "$normalized_body" | grep -ioE '^[[:space:]]*claim:[[:space:]]*[a-z-]+' | sed -E 's/.*:[[:space:]]*//' | tr 'A-Z' 'a-z' | sort -u || true)
fail=0
# Elke claim moet een bekend gebied zijn; onbekende claims worden afgewezen.
unknown=""
for area in $claimed; do
  case " $known_areas " in
    *" $area "*) ;;
    *) unknown="$unknown $area" ;;
  esac
done
if [ -n "$unknown" ]; then
  echo "::error::Onbekend claim-gebied:$unknown. Bekende gebieden: $known_areas"
  fail=1
fi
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

# Independent PRs may not claim the same area. A directly-dependent PR may
# share the claim of its open parent (the current PR's base branch).
if [ -n "$claimed" ]; then
  others=$(gh api "repos/$REPO/pulls?state=open&per_page=100") || {
    echo "::error::Kan open PR-claims niet controleren; weigeren om zonder conflictcontrole door te gaan."
    exit 1
  }
  for area in $claimed; do
    clash=$(printf '%s' "$others" | jq -r \
      --argjson pr "$PR_NUMBER" \
      --arg area "$area" \
      --arg base "${PR_BASE_REF:-}" \
      --arg repo "$REPO" \
      '[.[] | select(.number != $pr)
        | select(.head.ref != $base or .head.repo.full_name != $repo)
        | select((.body // "") | test("(?im)^[[:space:]]*claim:[[:space:]]*" + $area + "([[:space:]]|$)"))
        | "#\(.number)"] | join(" ")')
    if [ -n "$clash" ]; then
      echo "::error::Het gebied '$area' is al geclaimd door open PR $clash. Wacht tot die gemerged of gesloten is."
      fail=1
    fi
  done
fi

# Roadmap R2 (docs/specs/PRO_ROADMAP.md, docs/COUNCIL_SELF_WORK.md §3):
# The Council werkt via een branch ai/council/<taak> (en tijdelijk de oude naam
# council/<taak>). Zo'n PR mag NOOIT een verboden pad raken: de lijst staat in
# docs/council-selfwork-policy.json en wordt hier uit dat bestand gelezen.
head_ref="${PR_HEAD_REF:-}"
if printf '%s\n' "$head_ref" | grep -qE '^(ai/)?council/'; then
  policy="docs/council-selfwork-policy.json"
  if [ ! -f "$policy" ]; then
    echo "::error::The Council-PR (branch '$head_ref') maar $policy ontbreekt; verboden paden niet te controleren."
    fail=1
  else
    forbidden=$(jq -r '.forbidden_paths[]' "$policy")
    while IFS= read -r path; do
      [ -z "$path" ] && continue
      blocked=""
      while IFS= read -r fp; do
        [ -z "$fp" ] && continue
        case "$fp" in
          */) case "$path" in "$fp"*) blocked="1" ;; esac ;;
          *) if [ "$path" = "$fp" ]; then blocked="1"; fi ;;
        esac
        if [ -n "$blocked" ]; then break; fi
      done <<< "$forbidden"
      if [ -n "$blocked" ]; then
        echo "::error::The Council (branch '$head_ref') wijzigt het verboden pad '$path'. Zie docs/COUNCIL_SELF_WORK.md §3; een mens of andere AI doet dit werk via de gewone route."
        fail=1
      fi
    done <<< "$changed"
  fi
fi

# One version line: versions are only set by release.yml.
if git diff "$BASE_SHA...$HEAD_SHA" -- app/src-tauri/tauri.conf.json app/package.json app/src-tauri/Cargo.toml | grep -qE '^[-+][[:space:]]*"?version"?[[:space:]]*[:=]'; then
  echo "::error::Versienummers worden alleen door release.yml gezet. Verander 'version' niet in tauri.conf.json, package.json of Cargo.toml."
  fail=1
fi

[ "$fail" = 0 ] && echo "Samenwerkingsbewaker: alles in orde."
exit $fail
