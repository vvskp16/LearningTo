# Coach evals

## At a glance

- **What this checks.** The coach's model reads a learner's message and words the reply to anything that isn't an answer (founder's decision, 2026-12-23: the coach is a chat). These evals check that it reads the intent right and that its words stay short, plain, inside the lesson, and never name the answer on screen.
- **Two loops.** A fixed set of cases runs against the real model every week (`test_coach_live.py`, `.github/workflows/coach-eval.yml`). Real conversations are read and labelled by a person, and every new kind of failure becomes a case.
- **Status, 2026-12-23.** The model key is set in production (Vercel, learningto-api) and as the `OPENAI_API_KEY` repository secret, so the coach now reads typed messages with the model. The first live eval run passed all 15 cases (run 51257948641). Real model-written turns can be read from the first week of use.
- **Why.** Hamel Husain's evals method: cheap assertions on every change, then logged traces, reading the data, binary pass or fail labels and failures turned into tests ([Your AI Product Needs Evals](https://hamel.dev/blog/posts/evals/)). OpenAI's agent guide sets up evals as the baseline before changing models or prompts ([A Practical Guide to Building AI Agents](https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/)).

## Run the cases

```bash
cd apps/api
LEARNINGTO_LIVE_EVAL=1 OPENAI_API_KEY=... uv run pytest evals -rf
```

Each case in [`coach_cases.json`](coach_cases.json) plants a real skill, puts a real problem on screen, sends the learner's message through the API and grades the model's reading. Results go to `evals/out/coach-<date>.jsonl` (not committed). The reply checks themselves are tested without a model in `test_reply_checks.py`. To run weekly in CI, add an `OPENAI_API_KEY` secret to the GitHub repository; each run costs a few dozen short model calls.

A failing case is information, not a broken build: read the reply, decide whether the case or the coach is wrong, and fix that one.

## Read real conversations (weekly, once the model is on)

1. Export the last week's sittings where the model wrote:
   `LEARNINGTO_DATABASE_URL=<production read-only URL> uv run python -m evals.export_conversations --days 7 --limit 50`
2. Read 30 to 50 sittings in `evals/out/conversations-<date>.md`. In `labels-<date>.csv`, mark each pass or fail and write what went wrong in a few words. Judge the learner's experience, not the wording you would have chosen.
3. Group the fails by kind. For each new kind, add a case to `coach_cases.json` and, where a rule can catch it, an assertion in `test_coach_live.py`.
4. Delete the exported files: they hold learners' own words. Learner ids are hashed in the export, but the messages are not.

Before reading production conversations, make sure the privacy notice tells learners that conversations may be read to improve the coach.
