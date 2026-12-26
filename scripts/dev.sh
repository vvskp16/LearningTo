#!/usr/bin/env bash
# Run the API (port 8000) and the web app (port 3000) together.
# Uses SQLite at apps/api/learningto.db unless LEARNINGTO_DATABASE_URL is set.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"

(cd "$root/apps/api" && uv sync --quiet)
(cd "$root/apps/web" && [ -d node_modules ] || npm install --silent)

(cd "$root/apps/api" && exec uv run uvicorn learningto_api.main:app --port 8000) &
api_pid=$!
trap 'kill $api_pid 2>/dev/null' EXIT

cd "$root/apps/web" && npx next dev -p 3000
