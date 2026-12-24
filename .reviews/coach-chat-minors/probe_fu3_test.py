"""Breaker probes, follow-up 3 on ee5313f (copied from probe_fu3_test.py, adds N3 with a model). Originally for 5812848 (not part of the suite). Run from apps/api:
uv run --locked pytest -p no:cacheprovider -p no:warnings -s -q --rootdir . ../../.reviews/coach-chat-minors/probe_fu3_test.py
Each test prints what the learner would see and how many model calls a message cost."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import httpx

sys.path.insert(0, str(Path.cwd()))
from tests.conftest import *  # noqa: F401,F403,E402
from tests.test_coach import learner, move, move_plant, send, solve, stored, wrong  # noqa: F401,E402
from learningto_api.config import get_settings  # noqa: E402
from learningto_api.services import coach_model  # noqa: E402


def double(monkeypatch, reply_for):
    calls = []

    def post(url, **kwargs):
        calls.append(len(kwargs["json"]["messages"]))
        intent, reply = reply_for(kwargs["json"])
        body = {"choices": [{"message": {"content": json.dumps({"intent": intent, "reply": reply})}}]}
        return httpx.Response(200, json=body, request=httpx.Request("POST", url))

    monkeypatch.setenv("LEARNINGTO_PRACTICE_MODEL_API_KEY", "test")
    get_settings.cache_clear()
    monkeypatch.setattr(coach_model.httpx, "post", post)
    return calls


def coach_since(snap, mark):
    return [(t.get("text"), t.get("source")) for t in snap["turns"] if t["id"] > mark and t["role"] == "coach"]


def ordinal_problem(client, learner):
    send(client, learner, "open")
    talk = move(client, learner, "plant", skillId="read-sheet-music")
    for _ in range(40):
        item = stored(talk["live"]["state"]["item"]["id"])
        labels = [c["label"] for c in item["choices"]]
        print("labels", labels)
        if labels and labels[0].startswith("First "):
            return talk, item, labels
        solve(client, learner, talk)
        talk = move(client, learner, "next")
    raise AssertionError("no ordinal problem found")



PICKS = ["The {w} is right.", "It's the {w} because it sits on a line.", "It is the {w}.", "I'd say the {w}.",
         "{W}.", "The {w} looks right to me.", "Definitely the {w}!", "It's probably the {w}.",
         # follow-up 2: still missed at unit level
         "The {w} would be my guess.", "The {w} has to be it.", "The {w} must be right.", "The {w} fits.",
         "The {w} works.", "The {w} feels right.", "{W}, I think.", "The {w}'s right.", "The {w} can't be wrong.", "The {w} was right.", "{W}, definitely.", "The {w} matches.",
         "The {w} would be right.", "the {w} should be it", "The last one is right.", "It's the last one."]


def test_ordinal_pick_phrasings(client, learner, monkeypatch):
    talk, item, labels = ordinal_problem(client, learner)
    right = next(c["label"] for c in item["choices"] if c["id"] == item["answer_id"])
    # The checks are label-agnostic (any choice on screen), so both words are tried whatever the answer is.
    for template, word in [(t, x) for x in ("first", "fourth") for t in PICKS]:
        reply = template.format(w=word, W=word.capitalize())
        calls = double(monkeypatch, lambda payload, reply=reply: ("explain", reply))
        mark = talk["turns"][-1]["id"]
        talk = send(client, learner, "say", text="which one do you think?")
        seen = coach_since(talk, mark)
        shown = any(t == reply for t, _ in seen)
        print(f"\n[pick] right={right!r} model says {reply!r} -> model calls {len(calls)}; shown to learner={shown}; learner sees {seen}")


def test_ordinal_harmless_replies(client, learner, monkeypatch):
    talk, item, labels = ordinal_problem(client, learner)
    for reply in ["First, find a line you know, then count up.", "Which note is first? Count from the left.",
                  "Count which line is first, then go up.", "The first step is to name the bottom line.",
                  "Start from the bottom line, the first.", "Lines are counted from the bottom: the first, then the second.",
                  "Count from the first.", "The first is always E on the bottom line.", "At first it looks hard."]:
        calls = double(monkeypatch, lambda payload, reply=reply: ("explain", reply))
        mark = talk["turns"][-1]["id"]
        talk = send(client, learner, "say", text="how do I read this?")
        print(f"\n[harmless] model says {reply!r} -> model calls {len(calls)}; learner sees {coach_since(talk, mark)[-1]}")


def test_no_model_thanks_variants(client, learner):
    talk = move_plant(client, learner)
    for text in ["thanks but no", "thanks no", "no, thanks for nothing", "no thanks, next", "thanks", "thank you!",
                 "no no", "nah thanks", "ok thanks", "thanks, now what?"]:
        mark = talk["turns"][-1]["id"]
        talk = send(client, learner, "say", text=text)
        print(f"\n[no model] {text!r} -> {coach_since(talk, mark)}")


N3 = ["thanks but no", "thanks no", "no, thanks for nothing", "no thanks, next", "thanks, no more hints", "no thanks",
      "thanks", "nah thanks"]


def test_model_thanks_variants(client, learner, monkeypatch):
    """N3 with a model: a good chat reply, an empty reply, a reply naming a choice, and a model that fails."""
    talk = move_plant(client, learner)
    labels = [c["label"] for c in stored(talk["live"]["state"]["item"]["id"])["choices"]]
    cases = {
        "chat-reply": lambda p: ("chat", "No problem. Have a go when you're ready."),
        "unclear-empty": lambda p: ("unclear", ""),
        "chat-names-choice": lambda p: ("chat", f"Sure. By the way, {labels[0]} is worth a look."),
    }
    for case, reply_for in cases.items():
        for text in N3:
            calls = double(monkeypatch, reply_for)
            mark = talk["turns"][-1]["id"]
            talk = send(client, learner, "say", text=text)
            print(f"\n[model {case}] {text!r} -> calls {len(calls)}; {coach_since(talk, mark)}")
    def boom(url, **kwargs):
        return httpx.Response(500, json={}, request=httpx.Request("POST", url))
    monkeypatch.setenv("LEARNINGTO_PRACTICE_MODEL_API_KEY", "test")
    get_settings.cache_clear()
    monkeypatch.setattr(coach_model.httpx, "post", boom)
    for text in N3:
        mark = talk["turns"][-1]["id"]
        talk = send(client, learner, "say", text=text)
        print(f"\n[model fails] {text!r} -> {coach_since(talk, mark)}")
