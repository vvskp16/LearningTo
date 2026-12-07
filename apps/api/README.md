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
| `services/loop.py` | The loop rules: help ladder, first solve starts memory (alone = Good, with help = Hard), only checks move memory, checks are unaided, use unseen siblings and are a day or more apart. |
| `models.py` | Learners, beds (planted skills), served problems, attempts, memories. |
| `main.py` | HTTP routes under `/api`. |

The pilot has no accounts: the browser keeps an unguessable learner id.
