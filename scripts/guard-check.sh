#!/usr/bin/env bash
# Samenwerkingsbewaker: see AGENTS.md "Samenwerken zonder elkaar te breken".
set -euo pipefail

# Beschermde gebieden: één bron van waarheid in docs/claim-areas.json.
# Pas gebieden alleen daar aan en werk daarna de tabel in AGENTS.md bij met
# `node scripts/claim-areas.mjs --write` (pariteit: `--check` en scripts/guard-check.test.mjs).
# Formaat per gebied: id<0x1f>patroon (extended regex)<0x1f>gedeeld (true/false).
areas_file="docs/claim-areas.json"
if [ ! -f "$areas_file" ]; then
  echo "::error::$areas_file ontbreekt; beschermde gebieden niet te controleren."
  exit 1
fi
if ! areas_json=$(jq -c '.gebieden | if type == "array" and length > 0 then . else error("leeg") end' "$areas_file" 2>/dev/null); then
  echo "::error::$areas_file is geen geldige JSON met een niet-lege lijst 'gebieden'."
  exit 1
fi
# Unit separator (0x1f) als scheidingsteken: @tsv zou backslashes in de patronen verdubbelen.
# tr -d '\r': jq op Windows schrijft CRLF; de patronen en gebiedsnamen moeten geen \r bevatten.
AREAS=$(printf '%s' "$areas_json" | jq -r '.[] | [.id, .patroon, (if .gedeeld == true then "true" else "false" end)] | join("\u001f")' | tr -d '\r')
SHARED_AREAS=$(printf '%s' "$areas_json" | jq -r '.[] | select(.gedeeld == true) | .id' | tr -d '\r')

changed=$(git diff --name-only "$BASE_SHA...$HEAD_SHA")
claimed=$(printf '%s\n' "${PR_BODY:-}" | grep -ioE '^[[:space:]]*claim:[[:space:]]*[a-z-]+' | sed -E 's/.*:[[:space:]]*//' | tr 'A-Z' 'a-z' | sort -u || true)
fail=0
touched=""
while IFS=$'\x1f' read -r area regex _shared; do
  [ -z "$area" ] && continue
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
# Gebieden met "gedeeld": true (CHANGELOG.md, AGENT_HANDOFF.md) zijn append-only:
# elke PR hoort daar zijn eigen regel toe te voegen, dus meerdere open PR's mogen
# ze tegelijk claimen.
if [ -n "$claimed" ]; then
  others=$(gh api "repos/$REPO/pulls?state=open&per_page=100") || {
    echo "::error::Kan open PR-claims niet controleren; weigeren om zonder conflictcontrole door te gaan."
    exit 1
  }
  for area in $claimed; do
    if printf '%s\n' "$SHARED_AREAS" | grep -qx "$area"; then
      echo "Gebied '$area' is gedeeld: andere open PR's mogen het tegelijk claimen."
      continue
    fi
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
    forbidden=$(jq -r '.forbidden_paths[]' "$policy" | tr -d '\r')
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

  # Herkomstplicht (issue #351): de app zet deze regels zelf (selfwork.rs, provenance_lines).
  # Dit is een verklaring, geen bewijs: alle AI's werken via hetzelfde GitHub-account.
  if ! printf '%s\n' "${PR_BODY:-}" | grep -qE '^Gemaakt door: The Council-app [^[:space:]]+ op [^[:space:]]+'; then
    echo "::error::Herkomst ontbreekt: een PR vanaf '$head_ref' heeft de regel 'Gemaakt door: The Council-app <versie> op <OS>' nodig. Werk de app bij, of gebruik een branch ai/<naam>/<taak> als de app deze PR niet maakte."
    fail=1
  fi
  if ! printf '%s\n' "${PR_BODY:-}" | grep -qE '^Testbewijs:[[:space:]]*[^[:space:]]'; then
    echo "::error::Testbewijs ontbreekt: een PR vanaf '$head_ref' heeft de regel 'Testbewijs: <commando> -> <resultaat>' nodig."
    fail=1
  fi
fi

# Controle-tekens (BEL, ESC, ...) maken een beschrijving onleesbaar. Fout bij The Council, anders een waarschuwing.
if printf '%s' "${PR_BODY:-}" | tr -d '\t\r\n' | LC_ALL=C grep -q '[[:cntrl:]]'; then
  if printf '%s\n' "$head_ref" | grep -qE '^(ai/)?council/'; then
    echo "::error::De PR-beschrijving bevat onzichtbare controle-tekens. Verwijder ze."
    fail=1
  else
    echo "::warning::De PR-beschrijving bevat onzichtbare controle-tekens. Schrijf de tekst via een bestand (gh pr edit --body-file)."
  fi
fi

# One version line: versions are only set by release.yml.
if git diff "$BASE_SHA...$HEAD_SHA" -- app/src-tauri/tauri.conf.json app/package.json app/src-tauri/Cargo.toml | grep -qE '^[-+][[:space:]]*"?version"?[[:space:]]*[:=]'; then
  echo "::error::Versienummers worden alleen door release.yml gezet. Verander 'version' niet in tauri.conf.json, package.json of Cargo.toml."
  fail=1
fi

[ "$fail" = 0 ] && echo "Samenwerkingsbewaker: alles in orde."
exit $fail
