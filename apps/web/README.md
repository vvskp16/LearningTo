# LearningTo web

## At a glance

- **Screens.** The Next.js app shows the skill tree home, the farm orchard, skill beds, practice, and unaided checks.
- **Shared widgets.** Practice and checks render the registered A2UI catalog and send actions over the JSON command route.
- **Verification.** Playwright runs the production web build and FastAPI with a temporary database and a local model double.

Next.js app. Each concept you learn is a plant drawn from SVG shapes; it grows
from unaided recall and shows fading recall as the FSRS curve falls.

| Route | Screen |
| --- | --- |
| `/` | Skill tree: browse areas, subareas, topics and skills; search; recents; due checks; plant a skill; demo clock. `?at=<node>` keeps the selection |
| `/orchard` | Orchard: the farm valley home, kept for comparison with the tree |
| `/skills/[skillId]` | A skill's bed: plants laid out along prerequisites, with a detail panel |
| `/practice/[conceptId]` | Workbench: problem, choices, help ladder, the concept's plant |
| `/check` | Checks: unseen problem, no help, one answer |
| `/garden` | How plants grow: the lifecycle explained, with a sandbox |

The browser only calls `/api/*`, which `next.config.ts` rewrites to the API at
`LEARNINGTO_API_ORIGIN` (default `http://127.0.0.1:8000`).

```bash
npm install
npm run dev        # needs the API running; or use ../../scripts/dev.sh for both
npm test
npm run typecheck
npm run build
```

## Browser integration tests

```bash
(cd ../api && uv sync --locked)
npm ci
npx playwright install chromium
npm run test:e2e
```

The tests build and serve the production web app on port 3300, start FastAPI with a temporary database
on port 3301, and run a local Chat Completions double on port 3302. No external model key is needed.
Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use an installed Chromium. Screenshots and failure traces are
written to `test-results/`.

Both `/practice/[conceptId]` and `/check` use the same registered A2UI catalog for layout, prompts,
figures, and answer choices. Practice also uses `HelpLadder`. `StaffFigure` renders music notation
in the shared exercise layout. The A2UI React SDK validates and renders the surface and emits versioned
actions. The browser sends those actions to FastAPI as JSON and renders the returned A2UI messages.
A retry reuses the original idempotency key so the learning action is applied once.
