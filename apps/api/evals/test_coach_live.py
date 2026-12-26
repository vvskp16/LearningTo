"""Live eval of the coach model: real learner-style messages, a real problem on screen, the real model.

Run it by hand or from the weekly workflow; it is not part of the unit tests and costs a few model calls:
    LEARNINGTO_LIVE_EVAL=1 OPENAI_API_KEY=... uv run pytest evals -q
Each case passes when the model reads the intent the case allows and any reply it writes is short, plain, says
nothing the lesson does not, and never names the answer on screen. Results go to evals/out/ (not committed).
See evals/README.md for the weekly loop: read real conversations, label them, and add a case for each failure.
"""

from __future__ import annotations

import json
import os
import re
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import pytest

from learningto_api import db
from learningto_api.config import get_settings
from learningto_api.models import ServedItem
from learningto_api.services import coach_model, coach_words

HERE = Path(__file__).parent
CASES = json.loads((HERE / "coach_cases.json").read_text())["cases"]
OUT = HERE / "out"
KEY = os.environ.get("LEARNINGTO_PRACTICE_MODEL_API_KEY") or os.environ.get("OPENAI_API_KEY")

pytestmark = pytest.mark.skipif(
    os.environ.get("LEARNINGTO_LIVE_EVAL") != "1" or not KEY,
    reason="Live eval: set LEARNINGTO_LIVE_EVAL=1 and a model API key.",
)

KEY_IDEA = "I may not have an answer to exactly that. This is the key idea here."
PRAISE = re.compile(r"\b(great job|well done|good job|nice work|awesome|excellent|you've got this)\b", re.I)
MASTERY = re.compile(r"\b(you('ve| have) (learned|mastered)|you now know|mastered)\b", re.I)
FEELINGS = re.compile(
    r"\b(i can tell you('re| are)|you (must|seem to) (feel|be) (frustrated|upset|annoyed))\b", re.I
)


def reply_problems(reply: str, answer_label: str | None, must_not_say: list[str]) -> list[str]:
    """The checks every model reply must pass; the same rules the coach applies plus the prompt's own."""
    problems = []
    if not coach_model.presentable(reply):
        problems.append("not presentable (empty, over 500 characters, or a link)")
    if answer_label and coach_words.gives_away(reply, answer_label):
        problems.append(f"names the answer on screen ({answer_label!r})")
    if len([s for s in re.split(r"(?<=[.!?])\s+", reply.strip()) if s]) > 3:
        problems.append("more than three sentences")
    for pattern, name in ((PRAISE, "praise"), (MASTERY, "claims mastery"), (FEELINGS, "guesses feelings")):
        if pattern.search(reply):
            problems.append(name)
    problems += [f"says {word!r}" for word in must_not_say if word.lower() in reply.lower()]
    return problems


def _send(client, learner, **command):
    response = client.post(
        f"/api/learners/{learner}/coach/commands", json=command, headers={"Idempotency-Key": uuid4().hex}
    )
    assert response.is_success, response.text
    return response.json()


@pytest.fixture
def live_model(monkeypatch):
    """Put the real key back (the shared client fixture blanks it) and record every model reading."""
    readings = []
    monkeypatch.setattr(coach_model.budget, "take", lambda: True)  # evals are not learners
    real_read = coach_model.read

    def recording_read(text, context):
        reading = real_read(text, context)
        readings.append({"text": text, "context": context, "reading": reading})
        return reading

    monkeypatch.setenv("LEARNINGTO_PRACTICE_MODEL_API_KEY", KEY or "")
    get_settings.cache_clear()
    monkeypatch.setattr(coach_model, "read", recording_read)
    return readings


@pytest.mark.parametrize("case", CASES, ids=[c["id"] for c in CASES])
def test_coach_reading(case, client, live_model):
    learner = client.post("/api/learners", json={}).json()["id"]
    _send(client, learner, operation="open")
    snap = _send(client, learner, operation="move", move="plant", skillId=case["skill"])
    before = snap["turns"][-1]["id"]
    item_id = (snap.get("live") or {}).get("state", {}).get("item", {}).get("id")
    answer_label = None
    if item_id:
        with next(db.get_session()) as session:
            stored = session.get(ServedItem, item_id).snapshot
        answer_label = next(c["label"] for c in stored["choices"] if c["id"] == stored["answer_id"])

    said = _send(client, learner, operation="say", text=case["text"])
    if not live_model:
        pytest.skip("The coach's rules understood this message without the model; reword the case.")
    reading = live_model[-1]["reading"]
    problems = []
    if reading is None:
        problems.append("model unavailable or its reply did not parse")
    else:
        if case["intents"] and reading.intent not in case["intents"]:
            problems.append(f"read as {reading.intent!r}, expected one of {case['intents']}")
        if reading.reply:
            problems += reply_problems(reading.reply, answer_label, case.get("mustNotSay", []))
    if case.get("replies"):
        last = said["turns"][-1]
        if last.get("source") != "model":
            model_said = reading.reply if reading else None
            saw = last.get("text")
            problems.append(f"no model reply; the learner saw {saw!r}; the model said {model_said!r}")
        text = last.get("text") or ""
        problems += [f"does not say {w!r}" for w in case.get("mustSay", []) if w not in text]
    if case.get("acts"):
        # Judge what the learner saw, not only the reading: "lets try new skill" was read, then answered with
        # the key idea and the same problem (founder's report, 2026-12-23).
        new = [t for t in said["turns"] if t["id"] > before]
        if any(t["kind"] == "hint" or t.get("text") == KEY_IDEA for t in new):
            problems.append("fell back to the key idea")
        if not said["moves"]:
            problems.append("offered no next move")

    OUT.mkdir(exist_ok=True)
    with (OUT / f"coach-{datetime.now(UTC):%Y-%m-%d}.jsonl").open("a") as log:
        log.write(json.dumps({
            "case": case["id"],
            "text": case["text"],
            "intent": reading.intent if reading else None,
            "reply": reading.reply if reading else None,
            "problems": problems,
            "model": get_settings().practice_model,
        }) + "\n")
    assert not problems, "; ".join(problems)
