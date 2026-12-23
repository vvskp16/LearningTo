#!/usr/bin/env bash
# Serve the app for UI review with seeded learners on a throwaway database.
#   API  http://127.0.0.1:3311  (tests/review_server.py: temporary SQLite, seeded "new", "growing", "day30", "lapsed";
#        a stand-in for Supabase Auth and Google sign-in on 3312)
#   Web  http://localhost:3100  (next dev, or a production build with --prod)
# Learner ids go to .ui-shots/learners.json for `node scripts/ui-shot.mjs --seed=<name>`.
# Your own data in apps/api/learningto.db is never read or written. Stop with Ctrl-C (or kill the job).
# Stop scripts/dev.sh first: two Next.js servers cannot share apps/web/.next.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"

(cd "$root/apps/api" && uv sync --quiet)
(cd "$root/apps/web" && [ -d node_modules ] || npm install --silent)

(cd "$root/apps/api" && exec uv run python tests/review_server.py --port 3311 --ids "$root/.ui-shots/learners.json") &
api_pid=$!
trap 'kill $api_pid 2>/dev/null' EXIT

export LEARNINGTO_API_ORIGIN=http://127.0.0.1:3311 NEXT_TELEMETRY_DISABLED=1
cd "$root/apps/web"
if [ "${1:-}" = "--prod" ]; then
  npx next build && npx next start -p 3100
else
  npx next dev -p 3100
fi
