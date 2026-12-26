# LearningTo API

## At a glance

- **Learning rules.** FastAPI owns verified items, answer keys, help, attempt records, and FSRS-5 scheduling.
- **Protocols.** Routine Workbench commands return A2UI surfaces in JSON. Streaming clients can send AG-UI requests and receive A2UI messages as events.
- **Retries and model use.** Command receipts replay completed responses. Sending a finished item's resolving answer again, under any key, replays its original decision; a different answer gets `409 already-resolved`. A re-sent wrong answer is not a second wrong try. With an OpenAI key, GPT-6 Luna at high reasoning ranks verified practice variants. A verified fallback covers missing credentials or provider failure.
- **Recall nudges.** `POST /api/learners/{id}/concepts/{concept}/nudge` with `action` pause, remove or resume answers a nudge; Recall is a check. Remove answers `409 confirm-remove` with a warning until it is sent with `confirm: true` while the concept has held fewer than two checks. Each concept in a plot carries `paused_until`, `removed`, `remove_needs_confirm` and `slip`, the learner's last named mistake (`content/slips.py`), which the next check aims at.
- **Learner maps.** `PUT /api/learners/{id}/skills/{skill}/map` with `block` and `links` keeps the links the learner built for one block of a skill's map; plots return them as `my_links`, shaped like `edges`. They change no evidence.
- **Coach.** `POST /api/learners/{id}/coach/commands` runs the Learn conversation: pacing rules, free-text reading and the open problem. It needs no model.
- **Operations.** Run tests on SQLite or Postgres and apply migrations through `0006` before serving this version.
- **Evidence gap.** A check counts only a day or more after the last relevant exposure: a practice answer, a hint or a check's revealed answer. Each check attempt records its `gap_days`. FSRS still schedules from the last review.
- **Fresh checks.** A check searches up to 400 verified items for a problem the learner has not seen. When the bank is exhausted it still runs and moves the schedule, but is marked `fresh: false` (founder default D1); the web earns no milestone from it. Every concept has at least 20 distinct problems (tested), so a bank is not used up after a few practices.
- **Voided checks.** Practice or help on a concept closes its open check ungraded (`outcome: "void"`, no attempt, no FSRS change). Answering it returns `409 check-void`; the next check uses a new problem.
- **Evidence audit.** `GET /api/learners/{id}/evidence` is a read-only record of every closed check and each concept's counts, for the pilot analysis. Its `counts_for_stage` mirrors the web's qualifying-pass rule in `apps/web/lib/plant/lifecycle.ts`; change both together.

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
| `LEARNINGTO_PRACTICE_MODEL` | `gpt-6-luna` | Model used to rank verified practice variants when credentials are available. Set to an empty value to disable ranking. |
| `LEARNINGTO_PRACTICE_MODEL_REASONING_EFFORT` | `high` for GPT-6 Luna | Override with a value supported by the selected model. The request omits this parameter by default for other models. |
| `OPENAI_API_KEY` | unset | Existing server-side OpenAI credential. Used only with the official OpenAI API base URL. |
| `LEARNINGTO_MODEL_DAILY_CAP` | `500` | The most paid model calls the whole app makes in one UTC day. Past it, or if calls can't be counted, the app uses its own words and practice order. `0` turns the model off. |
| `LEARNINGTO_PRACTICE_MODEL_API_KEY` | unset | Optional provider-specific credential. Takes precedence over `OPENAI_API_KEY`. |
| `LEARNINGTO_PRACTICE_MODEL_BASE_URL` | `https://api.openai.com/v1/` | Base URL for a Chat Completions API that supports structured outputs |

Supply the existing `OPENAI_API_KEY` in the API server's secret settings to enable the default
model. The same key can be supplied through `LEARNINGTO_PRACTICE_MODEL_API_KEY` if the API
already uses that setting. The model only ranks verified practice candidates. [GPT-6 Luna model reference](https://developers.openai.com/api/docs/models/gpt-6-luna)

## Test

```bash
uv run pytest                     # SQLite
LEARNINGTO_TEST_DATABASE_URL=postgresql+psycopg://lt:lt@localhost/learningto_test uv run pytest
uv run ruff check .
```

## How it fits together

| Module | Job |
| --- | --- |
| `content/sheet_music.py` | 12 concepts. Each generator writes a problem from a seed; a verifier re-reads the drawn figure (and, for reverse questions, the prompt) a second way. A problem is served only if both agree. Each concept asks its capability in several forms (name the note, find the note with a given name, name two in order, how many of one value make another, key to signature), so every concept has at least `MIN_SURFACES` (20, in `content/items.py`) distinct surfaces; the smallest bank is 25. Original surface ids keep their meaning; new forms only add ids. |
| `content/theory.py` | Pitch maths, plus independent "readers" (mnemonics, letter walks) used only for verification. |
| `fsrs.py` | FSRS-5 with default weights. |
| `services/loop.py` | The loop rules: help ladder, first solve starts memory (alone = Good, with help or one slip = Hard), a solve found by ruling out choices (two or more distinct wrong picks) starts nothing, only checks move memory, checks are unaided, use unseen siblings and come a day or more after the last relevant exposure (practice answer, hint or revealed answer). Each exposure also keeps the concept off the due list for a day and voids a check opened before it. Each check attempt records its actual gap and whether its problem was fresh. Help on a finished problem records nothing. Checks fall due at the start of the learner's own day (their time zone is kept on the learner), never sooner than a day after the last review. Grading accepts equivalent spellings of the key (G and G♮). |
| `services/evidence.py` | Builds the read-only evidence audit. It writes nothing and records no exposure. |
| `services/workbench.py` | Validates Workbench commands and constructs A2UI 1.0 surfaces from verified problems. |
| `services/coach.py` | The Learn conversation: opens a sitting, serves problems at a help level, adapts it, folds the talk away for checks. Uses `loop.py` for every learning fact. |
| `services/coach_words.py` | Reads typed answers and requests without a model, and catches replies that give the answer away. |
| `services/coach_model.py` | Optional model that sorts free text and words a short explanation. It never sees an answer key; bad or missing output falls back to authored text. |
| `services/practice_planner.py` | Sends up to three verified candidates to the optional model. A rank is applied only if the variant still passes the learning loop's recent-item rule. Timeout, invalid output and provider failure fall back to the deterministic item bank. |
| `models.py` | Learners, beds (planted skills), served problems, attempts, memories. |
| `main.py` | HTTP routes under `/api`. |

The pilot has no accounts: the browser keeps an unguessable learner id. The web app shows it as a
garden link (`/?garden=<id>`) that opens the same garden on another device.

## Coach protocol

`POST /api/learners/{learner_id}/coach/commands` takes one command with an `Idempotency-Key` header and
returns the whole sitting: concept, help level and reason, turns, the live problem and the next moves.
Repeating a key replays its response.

| `operation` | Does |
| --- | --- |
| `open` | Resumes the sitting, or starts one. `conceptId` moves to that concept |
| `say` | Free text: an answer, a question or a request |
| `support` | Sets the help `level`: 0 shown, 1 started, 2 alone |
| `move` | Runs one of the moves the last response offered |
| `action` | An A2UI answer from the live problem |

During a check `turns` is empty, and practice moves return `409 check-open`. Sittings live in
`coach_sessions` and `coach_turns` (migration `0006`) and resume for six hours.

## Workbench protocol

The web app sends JSON to `POST /api/learners/{learner_id}/workbench/commands` with an `Idempotency-Key`
header. The body specifies `operation` as `practice`, `check`, or `action`. Practice takes a `conceptId`.
A check can take one or select the next due concept. An action carries the A2UI 1.0 `version` and
`action` envelope emitted by an answer or help widget. Successful responses contain `state` and A2UI
`messages`. The server commits the response and learning changes in one transaction. The same key and
command replay a completed response after a lost connection.

`state.item` and `state.result` keep to the web's strict schema. Check items and check results add
`fresh` (a boolean, omitted when unknown) and `gap_days` (days from the last exposure to when the check
was served). Practice states carry neither. Learning-rule refusals keep their codes: `too-soon`,
`check-no-help`, `check-void` and `already-resolved`.

Retries follow requirement 3, "a retry replays its original decision". Each resolved item keeps the
result it returned. Sending the same answer again, with the same or a new key, over REST or the
Workbench, returns that result and records nothing, even after the schedule has moved on. A different
answer to a finished item is not a retry: the first committed response stands and the server returns
`409 already-resolved`. Items resolved before revision `0005` kept no decision, so any answer to them
returns `409`. The legacy REST help route, `POST /api/learners/{id}/items/{item}/help`, now requires
`{"opened": n}`, the rung count the screen showed, like the Workbench action. A double click opens one
rung.

Streaming clients can use `POST /api/learners/{learner_id}/workbench` with an AG-UI `RunAgentInput`.
Use the learner ID as `threadId` and send the command in `forwardedProps`. The SSE response starts with
`RUN_STARTED`, carries A2UI messages in `CUSTOM` events named `a2ui`, and publishes a `STATE_SNAPSHOT`
before `RUN_FINISHED`. Failed runs end with `RUN_ERROR`. Both routes share the learning rules, learner
lock, and replay records. The AG-UI `runId` corresponds to the HTTP idempotency key.

The model receives the concept title and public problem figures, and can only select an index. Answer
keys, learning records, help progression and check scheduling stay on the server. Deploy migration
`0003` before directing Workbench traffic to the API.

## Evidence audit

`GET /api/learners/{learner_id}/evidence` answers roadmap stage 4: "An evidence record can be audited
from what the learner saw, did, and was shown." It is read-only. It records no attempt or exposure,
moves no schedule and leaves an open check open. A malformed learner id returns `422`. An unknown id
returns `404 {"detail": "No such learner."}`, like the other learner routes. Responses are `no-store`.

| Field | Contents |
| --- | --- |
| `generated_at` | The learner's clock when the record was read (the demo clock when time travel is on). |
| `checks` | One record per resolved or voided check, in serving order. Open checks are left out. |
| `concepts` | One record per concept the learner has been served, in catalog order. |

Each check record has `item_id`, `concept_id`, `skill_id`, `surface`, `seed`, `served_at`,
`answered_at`, `resolved_at`, `last_exposure_before`, `gap_days`, `fresh`, `outcome`, `choice`,
`skipped`, `correct`, `help_used` and `counts_for_stage`.

- `outcome` uses the model's words: `alone` (passed), `not-yet` (missed or skipped) and `void`
  (closed ungraded by a later exposure). `skipped` is true when the answer was "I don't know yet"
  (`choice: "dont-know"`).
- `last_exposure_before` is the exposure the gap was measured from: `served_at` minus the recorded
  `gap_days`. It is null for a voided check and for an attempt without a recorded gap.
- `gap_days` is the recorded gap. Without one, the time since the concept's previous attempt stands
  in, as on the web.
- `counts_for_stage` is true only for `outcome: "alone"`, `fresh` not `false` and `gap_days` of 1 or
  more. This mirrors the qualifying-pass rule in `apps/web/lib/plant/lifecycle.ts`. Change both together.

Each concept record has `practice_items` (practice problems served), `practice_attempts` (practice
answers, wrong tries included), `help_opens` (help rungs opened), `checks_served` (open and voided
checks included), `checks_passed`, `checks_qualifying`, `first_solve_at` and `last_exposure_at`.

## Deploy

The pilot runs as two Vercel projects from this repo, with Postgres on Supabase:

| Project | Root directory | Settings |
| --- | --- | --- |
| API | `apps/api` | Framework FastAPI. Vercel finds the app through `[tool.vercel]` in `pyproject.toml`. Env: `LEARNINGTO_DATABASE_URL` (the Supabase session-pooler URI), `LEARNINGTO_AUTO_CREATE_SCHEMA=false`, `LEARNINGTO_ALLOW_TIME_TRAVEL=true` for the demo clock. |
| Web | `apps/web` | Framework Next.js. Env: `LEARNINGTO_API_ORIGIN` = the API project's URL. The browser only calls `/api` on the web app, which forwards to the API. |

Each app's `vercel.json` keeps previews to what changed, because the free plan allows 100 deployments a day and every push
deploys both projects. A preview builds only when the push changed files under that app's folder (its Ignored Build Step;
production on `main` always builds), and the CI screens branches `ui-shots/*` never deploy. Batch commits before pushing.

Create or update the tables with `alembic upgrade head` (or `alembic upgrade head --sql` and run the output).
Revision `0002` adds the learner's time zone, `0003` adds Workbench command receipts and `0004` adds
each memory's last relevant exposure (backfilled from its last review or latest attempt) and each check's gap.
`0005` adds each served item's `fresh` flag and kept `decision`. It merges the empty key-signature
surfaces `sharp0` and `flat0` into `none0`, then backfills `fresh` for existing checks: a check is fresh
unless an earlier item for the same learner and concept had its surface. Downgrading drops both
columns and leaves `none0` in place. `0006` adds the two Learn chat tables, with row-level security on.
Run it before the API that uses it goes live, or Learn fails. `0011` adds `claim_keys` and `model_calls`; until it is applied, saving to an account fails and the paid model is off, while everything else works. Web previews call the live API, so a
preview can't show API changes that aren't on `main` yet. Enable row-level
security for every table to keep Supabase's public Data API from reading them. The API connects as the
database owner, which is not affected by row-level security.
