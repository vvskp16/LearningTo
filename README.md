# LearningTo

A calm place to learn any skill, where an idea counts as learned only when you can recall it on
your own, a day or more later. Each idea is a plant in your field; it grows from unaided recall,
never from time spent.

## Run it

```bash
./scripts/dev.sh        # API on :8000, web on :3000, SQLite, demo clock on
```

Needs Python 3.12+ with [uv](https://docs.astral.sh/uv/) and Node 20+. Open http://localhost:3000,
plant "Read sheet music", solve a few problems, then use the demo clock to skip ahead and take checks.

| Part | Where | What it is |
| --- | --- | --- |
| API | [`apps/api`](apps/api/README.md) | FastAPI + SQLAlchemy (SQLite or Postgres). Verified problem generators, help ladder, FSRS-5 checks |
| Web | [`apps/web`](apps/web/README.md) | Next.js + Tailwind. Orchard, skill beds, practice workbench, checks, plants drawn from shapes |

The pilot skill is **Read sheet music**: 12 concepts, every answer key computed twice by
independent code before it is shown. There are no accounts yet, and no AI-written problems yet:
the generator interface is where they will plug in, behind the same two-way verification.

## Background

- [Principles (draft to confirm)](docs/PRINCIPLES.md)
- [Science behind it](docs/science/README.md), starting with the
  [founding review](docs/science/2026-12-founding-review.md)
- [Deterministic ground for open learning](docs/strategy/2026-12-deterministic-ground.md):
  what stays fixed for everyone, what is generated once and frozen, what is generated live
- [Visual sample: the field](design/samples/field.html) (open in a browser)
- `.claude/skills/science-grounding`: the skill that checks a design decision against research
  and writes a graded dossier to `docs/science/`

Design system: TestAutopsy's Workbench (tokens, fonts and rules), unchanged.
