# LearningTo API

FastAPI service that owns the learning loop: it writes problems, keeps the
answer keys, runs the help ladder, schedules unaided checks with FSRS-5 and
stores each learner's record.

## Run

```bash
uv sync
LEARNINGTO_ALLOW_TIME_TRAVEL=true uv run uvicorn learningto_api.main:app --port 8000
```

Settings come from `LEARNINGTO_*` environment variables (see `learningto_api/config.py`):

| Variable | Default | Meaning |
| --- | --- | --- |
| `LEARNINGTO_DATABASE_URL` | `sqlite:///./learningto.db` | Use `postgresql+psycopg://user:pass@host/db` in production |
| `LEARNINGTO_AUTO_CREATE_SCHEMA` | `true` | Set `false` in production and run `uv run alembic upgrade head` |
| `LEARNINGTO_DESIRED_RETENTION` | `0.9` | A check falls due when predicted recall drops to this |
| `LEARNINGTO_ALLOW_TIME_TRAVEL` | `false` | Demo only: lets a learner skip their clock forward |
| `LEARNINGTO_CORS_ORIGINS` | `["http://localhost:3000"]` | Only needed if the web app calls the API directly |

## Test

```bash
uv run pytest                     # SQLite
LEARNINGTO_TEST_DATABASE_URL=postgresql+psycopg://lt:lt@localhost/learningto_test uv run pytest
uv run ruff check .
```

## How it fits together

| Module | Job |
| --- | --- |
| `content/sheet_music.py` | 12 concepts. Each generator writes a problem from a seed; a verifier re-reads the drawn figure a second way. A problem is served only if both agree. |
| `content/theory.py` | Pitch maths, plus independent "readers" (mnemonics, letter walks) used only for verification. |
| `fsrs.py` | FSRS-5 with default weights. |
| `services/loop.py` | The loop rules: help ladder, first solve starts memory (alone = Good, with help or one slip = Hard), a solve found by ruling out choices (two or more wrong picks) starts nothing, only checks move memory, checks are unaided, use unseen siblings and are a day or more apart. Checks fall due at the start of the learner's own day (their time zone is kept on the learner), never sooner than a day after the last review. |
| `models.py` | Learners, beds (planted skills), served problems, attempts, memories. |
| `main.py` | HTTP routes under `/api`. |

The pilot has no accounts: the browser keeps an unguessable learner id. The web app shows it as a
garden link (`/?garden=<id>`) that opens the same garden on another device.

## Deploy

The pilot runs as two Vercel projects from this repo, with Postgres on Supabase:

| Project | Root directory | Settings |
| --- | --- | --- |
| API | `apps/api` | Framework FastAPI. Vercel finds the app through `[tool.vercel]` in `pyproject.toml`. Env: `LEARNINGTO_DATABASE_URL` (the Supabase session-pooler URI), `LEARNINGTO_AUTO_CREATE_SCHEMA=false`, `LEARNINGTO_ALLOW_TIME_TRAVEL=true` for the demo clock. |
| Web | `apps/web` | Framework Next.js. Env: `LEARNINGTO_API_ORIGIN` = the API project's URL. The browser only calls `/api` on the web app, which forwards to the API. |

Create or update the tables with `alembic upgrade head` (revision `0002` adds the learner's time zone) (or `alembic upgrade head --sql` and run the output), then turn on row-level security for every table, so Supabase's public Data API cannot read them. The API connects as the database owner, which is not affected by row-level security.
