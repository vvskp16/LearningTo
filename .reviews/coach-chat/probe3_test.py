"""Breaker second follow-up probes for 1f20696 (not part of the suite). Run from apps/api:
uv run --locked pytest -p no:cacheprovider -p no:warnings -s --rootdir . ../../.reviews/coach-chat/probe3_test.py
The model double reads as the new prompt asks: "aside" for a question off the topic, "explain" for a question
about the lesson or the problem, "chat" for small talk. Each test prints what the learner would see."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import httpx
import pytest

sys.path.insert(0, str(Path.cwd()))
from tests.conftest import *  # noqa: F401,F403,E402
from tests.test_coach import learner, move, move_plant, right, send, solve, stored, wrong  # noqa: F401,E402
from learningto_api.config import get_settings  # noqa: E402
from learningto_api.services import coach_model, coach_words  # noqa: E402

OFF_TOPIC = ("capital", "weather", "world cup", "president", "movie", "joke")
METHOD = "Split each number into tens and ones, then add the tens and the ones apart."


def double(monkeypatch, reply_for=None):
    """Reads like the new SYSTEM prompt: off-topic -> aside, small talk -> chat, other questions -> explain."""
    calls = []

    def post(url, **kwargs):
        msg = json.loads(kwargs["json"]["messages"][-1]["content"]) if kwargs["json"]["messages"][-1]["role"] == "user" and kwargs["json"]["messages"][-1]["content"].startswith("{") else None
        text = (msg or json.loads(kwargs["json"]["messages"][1]["content"]))["learner_message"]
        calls.append((text, len(kwargs["json"]["messages"])))
        m = text.casefold()
        if reply_for:
            intent, reply = reply_for(m)
        elif any(w in m for w in OFF_TOPIC):
            intent, reply = "aside", "Paris. Now, back to your problem."
        elif m.startswith(("hi", "hello", "thanks", "thank")):
            intent, reply = "chat", "Hi! Want to try this one?"
        else:
            intent, reply = "explain", METHOD
        body = {"choices": [{"message": {"content": json.dumps({"intent": intent, "reply": reply})}}]}
        return httpx.Response(200, json=body, request=httpx.Request("POST", url))

    monkeypatch.setenv("LEARNINGTO_PRACTICE_MODEL_API_KEY", "test")
    get_settings.cache_clear()
    monkeypatch.setattr(coach_model.httpx, "post", post)
    return calls


def coach_since(snap, mark):
    return [(t["kind"], t.get("text"), t.get("source")) for t in snap["turns"] if t["id"] > mark and t["role"] == "coach"]


def outcome(snap):
    return [t["outcome"] for t in snap["turns"] if "outcome" in t][-1]


@pytest.mark.parametrize("text", ["how do I do this?", "can you explain how to work it out?", "why?",
                                  "what do I do first?", "how do I add the tens and ones here?"])
def test_n1_method_question_counts_as_help(client, learner, monkeypatch, text):
    double(monkeypatch)
    move_plant(client, learner)
    talk = move(client, learner, "next")
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text=text)
    got = outcome(solve(client, learner, talk))
    print(f"\n[N1] {text!r} -> {coach_since(snap, mark)} ; solve -> {got}")
    assert got == "with-help"


@pytest.mark.parametrize("text", ["what's the capital of France? just curious", "what's the weather like today?",
                                  "who won the world cup in 2022?", "tell me a joke"])
def test_m4_off_topic_aside_is_shown_and_not_help(client, learner, monkeypatch, text):
    double(monkeypatch)
    move_plant(client, learner)
    talk = move(client, learner, "next")
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text=text)
    said = coach_since(snap, mark)
    got = outcome(solve(client, learner, talk))
    print(f"\n[M4] {text!r} -> {said} ; moves {[m['label'] for m in snap['moves']]} ; solve -> {got}")
    assert got == "alone" and said[-1][2] == "model"


def test_aside_without_a_reply_and_with_a_choice_named(client, learner, monkeypatch):
    """Aside with no words -> authored line; aside naming a choice -> the same line for right and wrong (B1)."""
    state = {"reply": ""}
    double(monkeypatch, lambda m: ("aside", state["reply"]))
    move_plant(client, learner)
    talk = move(client, learner, "next")
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text="what's the capital of France?")
    print(f"\n[aside, empty reply] -> {coach_since(snap, mark)}")
    seen = []
    for label in (wrong(talk)["label"], right(talk)["label"]):
        state["reply"] = f"Paris, like {label}. Back to it."
        mark = send(client, learner, "say", text="ok")["turns"][-1]["id"]
        snap = send(client, learner, "say", text=f"capital of France, is it {label}?")
        seen.append((coach_since(snap, mark), [m["label"] for m in snap["moves"]]))
    print(f"[aside naming wrong] -> {seen[0]}\n[aside naming right] -> {seen[1]}")
    assert seen[0] == seen[1]
    print("[aside] solve ->", outcome(solve(client, learner, talk)))


@pytest.mark.parametrize("text", ["thanks, next one", "thank you, next", "thanks, skip this one", "thanks, stop",
                                  "thanks, I'm done", "ok thanks bye", "no thanks", "what are you asking me?",
                                  "thanks", "thank you!", "ok cool", "who are you?", "what are you exactly?",
                                  "which model are you"])
def test_n2_no_model_small_talk_and_moves(client, learner, text):
    move_plant(client, learner)
    talk = move(client, learner, "next")
    mark = talk["turns"][-1]["id"]
    item = talk["live"]["state"]["item"]["id"]
    snap = send(client, learner, "say", text=text)
    after = snap["live"]["state"]["item"]["id"] if snap.get("live") else None
    state = "stopped" if after is None else ("same problem" if after == item else "new problem")
    print(f"\n[N2] {text!r} -> {[s[1] for s in coach_since(snap, mark)]} | {state}")


def test_n2_with_a_model_reading_stop(client, learner, monkeypatch):
    double(monkeypatch, lambda m: ("stop", ""))
    move_plant(client, learner)
    talk = move(client, learner, "next")
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text="thanks, I'm done for today")
    print(f"\n[N2 model stop] -> {[s[1] for s in coach_since(snap, mark)]} | live {snap.get('live') is not None}"
          f" | moves {[m['label'] for m in snap['moves']]}")


def test_n4_first_on_ordinal_problems(client, learner, monkeypatch):
    calls = double(monkeypatch, lambda m: ("explain", "First, find a line you know, then count up one step at a time."))
    send(client, learner, "open")
    talk = move(client, learner, "plant", skillId="read-sheet-music")
    for _ in range(8):
        item = stored(talk["live"]["state"]["item"]["id"])
        labels = [c["label"] for c in item["choices"]]
        mark = talk["turns"][-1]["id"]
        before = len(calls)
        snap = send(client, learner, "say", text="how do I read this?")
        asks = len(calls) - before
        print(f"\n[N4] choices {labels} -> {coach_since(snap, mark)[-1]} | model calls {asks}")
        solve(client, learner, snap)
        talk = move(client, learner, "next")


def test_names_choice_edges():
    cases = [("First, find a line you know.", "First note"), ("The first note is on the bottom line.", "First note"),
             ("Count from the first line.", "First note"), ("Start at the first, then count.", "First"),
             ("It's 54.", "54"), ("One step at a time.", "One"), ("Try the second space.", "Second space"),
             ("A line you know first.", "A")]
    for reply, label in cases:
        print(f"\n[names_choice] {reply!r} vs {label!r} -> {coach_words.names_choice(reply, label)}"
              f" (gives_away {coach_words.gives_away(reply, label)})")
