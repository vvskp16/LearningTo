# LearningTo web

Next.js app. Each concept you learn is a plant drawn from SVG shapes; it grows
from unaided recall and shows fading recall as the FSRS curve falls.

| Route | Screen |
| --- | --- |
| `/` | Orchard: every planted skill, what needs a check, plant a skill, demo clock |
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
