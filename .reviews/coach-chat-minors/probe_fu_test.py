"""Breaker probes, re-run on 5b90126 (follow-up). Originally for 5812848 (not part of the suite). Run from apps/api:
uv run --locked pytest -p no:cacheprovider -p no:warnings -s -q --rootdir . ../../.reviews/coach-chat-minors/probe_test.py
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
    for _ in range(12):
        item = stored(talk["live"]["state"]["item"]["id"])
        labels = [c["label"] for c in item["choices"]]
        if labels and labels[0].startswith("First "):
            return talk, item, labels
        solve(client, learner, talk)
        talk = move(client, learner, "next")
    raise AssertionError("no ordinal problem found")


def test_ordinal_pick_phrasings(client, learner, monkeypatch):
    """N8 follow-up: phrasings that pick an ordinal choice, the model sticking to them on the rewrite."""
    talk, item, labels = ordinal_problem(client, learner)
    right = next(c["label"] for c in item["choices"] if c["id"] == item["answer_id"])
    word = right.split()[0].lower()
    for template in ["The {w} one is right.", "It's the {w} one because it sits on a line.",
                     "The {w} option looks right.", "{W} one.", "It's the {w} one.", "Go with the {w}.",
                     # follow-up: wider phrasings
                     "The {w} is right.", "It's the {w} because it sits on a line.", "It is the {w}.",
                     "I'd say the {w}.", "{W}.", "The {w} looks right to me."]:
        reply = template.format(w=word, W=word.capitalize())
        calls = double(monkeypatch, lambda payload, reply=reply: ("explain", reply))
        mark = talk["turns"][-1]["id"]
        talk = send(client, learner, "say", text="which one do you think?")
        print(f"\n[pick] labels {labels} right={right!r} model says {reply!r} -> model calls {len(calls)}; learner sees {coach_since(talk, mark)}")


def test_ordinal_harmless_replies(client, learner, monkeypatch):
    """Ordinary method replies on an ordinal problem: shown, one model call?"""
    talk, item, labels = ordinal_problem(client, learner)
    for reply in ["First, find a line you know, then count up.", "Which note is first? Count from the left.",
                  "Count which line is first, then go up.", "The first step is to name the bottom line.",
                  "Start from the bottom line, the first.", "Lines are counted from the bottom: the first, then the second."]:
        calls = double(monkeypatch, lambda payload, reply=reply: ("explain", reply))
        mark = talk["turns"][-1]["id"]
        talk = send(client, learner, "say", text="how do I read this?")
        print(f"\n[harmless] model says {reply!r} -> model calls {len(calls)}; learner sees {coach_since(talk, mark)[-1]}")


def test_no_model_declines_and_near_words(client, learner):
    talk = move_plant(client, learner)
    for text in ["no", "nope", "no thanks", "no idea", "no, why?", "not yet", "keep looking", "no no", "nah thanks",
                 "what are you exactly?", "what are you exactly adding here?", "who are you anyway", "what are you?? lol"]:
        mark = talk["turns"][-1]["id"]
        talk = send(client, learner, "say", text=text)
        print(f"\n[no model] {text!r} -> {coach_since(talk, mark)} | moves {[m['label'] for m in talk['moves']]}")


def test_no_after_an_offer(client, learner):
    talk = move_plant(client, learner)
    mark = talk["turns"][-1]["id"]
    talk = send(client, learner, "say", text="lets try new skill")
    print(f"\n[offer] lets try new skill -> {coach_since(talk, mark)} | moves {[(m['label'], m['group']) for m in talk['moves']]}")
    mark = talk["turns"][-1]["id"]
    talk = send(client, learner, "say", text="no")
    print(f"\n[offer] no -> {coach_since(talk, mark)} | moves {[(m['label'], m['group']) for m in talk['moves']]}")


def test_misses_put_an_unasked_place_first(client, learner):
    """N11 spec: places 'are offered only when the learner asked to go somewhere'. After misses?"""
    talk = move_plant(client, learner)
    for i in range(8):
        places = [m["label"] for m in talk["moves"] if m["group"] == "place"]
        print(f"\n[misses] step {i} moves {[(m['label'], m['group']) for m in talk['moves']]}")
        if places:
            break
        if talk.get("live"):
            talk = send(client, learner, "say", text=wrong(talk)["label"])
        else:
            talk = move(client, learner, "next")


def test_a_shaky_prerequisite_puts_go_back_before_help(client, learner):
    """N11 spec says places are offered only when asked for; _practice_moves adds 'Go back to …' unasked."""
    send(client, learner, "open")
    move(client, learner, "plant", skillId="read-sheet-music")
    talk = move(client, learner, "go", conceptId="treble-notes")
    print(f"\n[prereq] on {talk['concept']['title'] if talk.get('concept') else None}: moves {[(m['label'], m['group']) for m in talk['moves']]}")
    if talk.get("live"):
        talk = send(client, learner, "say", text=wrong(talk)["label"])
        print(f"\n[prereq] after one miss: moves {[(m['label'], m['group']) for m in talk['moves']]}")
