# LearningTo

## At a glance

- **Start here.** The [Project Index](docs/README.md) links to the product decisions, research, roadmap, design samples, implementation, and reusable skills.
- **Learning loop.** Practise an observable capability, return for an unaided check, and see the evidence for progress in the orchard.
- **Working demo.** Sheet music and mental addition share the same exercise widgets, and the browser suite tests both apps with a local model double.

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
| Web | [`apps/web`](apps/web/README.md) | Next.js + Tailwind. Skill tree home, orchard, skill beds, practice workbench, checks, plants drawn from shapes |

**Read sheet music** and **Mental addition** share the same practice and recall-check Workbench.
The browser renders a fixed A2UI 1.0 widget catalog from ordinary JSON responses. The server computes and
independently verifies answer keys. An optional model ranks verified practice variants. The pilot uses
browser-held learner IDs and has no account system.

The [browser integration suite](apps/web/README.md#browser-integration-tests) runs both apps with a
mocked model endpoint and covers the full workflow from planting a skill to recording a recall check.

## Background

Design system: TestAutopsy's Workbench (tokens, fonts and rules), unchanged.
