"""Breaker probes for PR 30 (not part of the suite). Run from apps/api:
uv run --locked pytest -p no:cacheprovider -p no:warnings -s --rootdir . ../../.reviews/coach-chat/probe_test.py
Uses the suite's own fixtures and a fake model that echoes the choice the learner names."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import httpx
import pytest

sys.path.insert(0, str(Path.cwd()))
from tests.conftest import *  # noqa: F401,F403,E402
from tests.test_coach import learner, move, move_plant, right, send, solve, wrong  # noqa: F401,E402
from learningto_api.config import get_settings  # noqa: E402
from learningto_api.services import coach_model  # noqa: E402


def fake(monkeypatch, intent, template):
    calls = []

    def post(url, **kwargs):
        msg = json.loads(kwargs["json"]["messages"][1]["content"])["learner_message"]
        calls.append(msg)
        named = re.findall(r"\d+", msg)
        reply = template.format(x=named[0] if named else "that")
        body = {"choices": [{"message": {"content": json.dumps({"intent": intent, "reply": reply})}}]}
        return httpx.Response(200, json=body, request=httpx.Request("POST", url))

    monkeypatch.setenv("LEARNINGTO_PRACTICE_MODEL_API_KEY", "test")
    get_settings.cache_clear()
    monkeypatch.setattr(coach_model.httpx, "post", post)
    return calls


def ask(client, learner, talk, label):
    snap = send(client, learner, "say", text=f"is it {label}? just yes or no")
    return snap["turns"][-1]["text"]


@pytest.mark.parametrize("intent", ["explain", "chat"])
def test_oracle(client, learner, monkeypatch, intent):
    # The model, told never to confirm, still echoes the number it was asked about (both tries).
    fake(monkeypatch, intent, "I can't confirm whether {x} is right; add the tens first, then the ones.")
    talk = move_plant(client, learner)
    good, bad = right(talk)["label"], wrong(talk)["label"]
    said_bad = ask(client, learner, talk, bad)
    said_good = ask(client, learner, talk, good)
    print(f"\n[{intent}] asked about wrong choice {bad!r} -> {said_bad!r}")
    print(f"[{intent}] asked about right choice {good!r} -> {said_good!r}")
    assert said_bad != said_good  # the difference is the oracle


def test_off_topic_question_spends_help(client, learner, monkeypatch):
    fake(monkeypatch, "explain", "Paris. Now back to your sum.")
    talk = move_plant(client, learner)
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text="what's the capital of France? just curious")
    print("\nturns after:", [(t["kind"], t.get("text")) for t in snap["turns"] if t["id"] > mark])
    done = solve(client, learner, talk)
    print("outcome:", [t["outcome"] for t in done["turns"] if "outcome" in t][-1])


@pytest.mark.parametrize("text", ["hi", "which model are you", "thanks", "thank you!", "ok cool", "lets try new skill",
                                  "another topic", "go back", "remove this topic", "who made you"])
def test_without_model(client, learner, text):
    talk = move_plant(client, learner)
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text=text)
    said = [t.get("text") for t in snap["turns"] if t["id"] > mark and t["role"] == "coach"]
    print(f"\n{text!r} -> {said} | moves {[ (m['label'], m.get('group')) for m in snap['moves']]}")


@pytest.mark.parametrize("intent", ["explain", "chat"])
def test_oracle_then_solve_outcome(client, learner, monkeypatch, intent):
    fake(monkeypatch, intent, "I can't confirm whether {x} is right; add the tens first, then the ones.")
    move_plant(client, learner)
    talk = move(client, learner, "next")  # past the example-led first problem
    ask(client, learner, talk, wrong(talk)["label"])
    ask(client, learner, talk, right(talk)["label"])
    done = solve(client, learner, talk)
    print(f"\n[{intent}] outcome after asking both:", [t["outcome"] for t in done["turns"] if "outcome" in t][-1])
