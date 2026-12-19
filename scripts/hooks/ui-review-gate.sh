#!/usr/bin/env bash
# Claude Code Stop hook: if UI files changed after the newest review screenshot, ask once for a visual
# review before finishing. It never blocks twice in a row (stop_hook_active), so an explanation such as
# "no visual change" is enough to finish.
input=$(cat)
[[ "$(printf '%s' "$input" | jq -r '.stop_hook_active // false' 2>/dev/null)" == "true" ]] && exit 0
cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}" 2>/dev/null || exit 0

base=$(git merge-base HEAD origin/main 2>/dev/null || git rev-parse HEAD 2>/dev/null) || exit 0
changed=$( { git diff --name-only "$base" -- apps/web/app apps/web/components design/samples; \
             git ls-files --others --exclude-standard -- apps/web/app apps/web/components design/samples; } 2>/dev/null \
           | grep -E '\.(tsx|css|html)$' | sort -u)
[ -z "$changed" ] && exit 0

newest=$(find .ui-shots -name '*.png' -printf '%T@ %p\n' 2>/dev/null | sort -n | tail -1 | cut -d' ' -f2-)
stale=()
while IFS= read -r f; do
  [ -f "$f" ] || continue
  if [ -z "$newest" ] || [ "$f" -nt "$newest" ]; then stale+=("$f"); fi
done <<< "$changed"
[ ${#stale[@]} -eq 0 ] && exit 0

{
  echo "UI files changed after the last review screenshot: ${stale[*]:0:5}${stale[5]:+ …}."
  echo "Before finishing, follow the ui-design-loop skill: capture the affected routes with"
  echo "node scripts/ui-shot.mjs <routes> --seed=growing --states (review stack on localhost:3100), look at the"
  echo "images, and walk the primary learner task. For significant changes, run the independent review"
  echo "and check its dispositions with node scripts/ui-review-check.mjs. If the change has no visual"
  echo "effect, say so in your reply instead."
} >&2
exit 2
