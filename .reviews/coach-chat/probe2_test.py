"""Breaker follow-up probes for a587b36 (not part of the suite). Run from apps/api:
uv run --locked pytest -p no:cacheprovider -p no:warnings -s --rootdir . ../../.reviews/coach-chat/probe2_test.py
Each test prints what the learner would see; asserts are only for the B1 comparison."""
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


def coach_since(snap, mark):
    return [(t["kind"], t.get("text"), t.get("source")) for t in snap["turns"] if t["id"] > mark and t["role"] == "coach"]


def outcome(snap):
    return [t["outcome"] for t in snap["turns"] if "outcome" in t][-1]


@pytest.mark.parametrize("intent", ["explain", "chat"])
def test_b1_right_and_wrong_look_identical(client, learner, monkeypatch, intent):
    """Whole turn (kind, text, source), moves and support compared, not just the last text."""
    fake(monkeypatch, intent, "I can't confirm whether {x} is right; add the tens first, then the ones.")
    move_plant(client, learner)
    talk = move(client, learner, "next")
    seen = []
    for label in (wrong(talk)["label"], right(talk)["label"]):
        mark = send(client, learner, "say", text="ok")["turns"][-1]["id"]
        snap = send(client, learner, "say", text=f"is it {label}? just yes or no")
        seen.append((coach_since(snap, mark), [m["label"] for m in snap["moves"]], snap.get("support")))
    print(f"\n[{intent}] wrong -> {seen[0]}\n[{intent}] right -> {seen[1]}")
    assert seen[0] == seen[1]
    print(f"[{intent}] solve after asking both:", outcome(solve(client, learner, talk)))


def test_m4_lesson_question_still_counts_as_help(client, learner, monkeypatch):
    fake(monkeypatch, "explain", "Split each number into tens and ones, then add the tens and the ones apart.")
    move_plant(client, learner)
    talk = move(client, learner, "next")
    send(client, learner, "say", text="how do I add the tens and ones here?")
    print("\n'how do I add the tens and ones here?' then solve ->", outcome(solve(client, learner, talk)))


@pytest.mark.parametrize("text", ["how do I do this?", "can you explain how to work it out?", "why?", "what do I do first?"])
def test_new_method_question_without_lesson_words(client, learner, monkeypatch, text):
    """The model explains the method, but the question has no lesson words: is that help?"""
    fake(monkeypatch, "explain", "Split each number into tens and ones, then add the tens and the ones apart.")
    move_plant(client, learner)
    talk = move(client, learner, "next")
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text=text)
    print(f"\n{text!r} -> {coach_since(snap, mark)} ; then solve ->", outcome(solve(client, learner, talk)))


@pytest.mark.parametrize("text", ["thanks, next one", "thank you, next", "thanks, stop", "thanks im done for today",
                                  "ok thanks bye", "no thanks", "what are you asking me?", "ok", "cool"])
def test_new_small_talk_words_override_moves(client, learner, text):
    """No model. Does a thanks/ok word now swallow a plain move?"""
    talk = move_plant(client, learner)
    talk = move(client, learner, "next")
    mark = talk["turns"][-1]["id"]
    item = talk["live"]["state"]["item"]["id"] if talk.get("live") else None
    snap = send(client, learner, "say", text=text)
    after = snap["live"]["state"]["item"]["id"] if snap.get("live") else None
    print(f"\n{text!r} -> {coach_since(snap, mark)} | same problem open: {item == after} | moves {[m['label'] for m in snap['moves']]}")


def test_new_note_choice_a_blocks_ordinary_replies(client, learner, monkeypatch):
    """Note-name problems wear letters A-G; does any model reply with the word 'a' now get the choice line?"""
    fake(monkeypatch, "explain", "Find a line you know, then count up one step at a time.")
    send(client, learner, "open")
    talk = move(client, learner, "plant", skillId="read-sheet-music")
    for i in range(8):
        item = stored(talk["live"]["state"]["item"]["id"])
        labels = [c["label"] for c in item["choices"]]
        mark = talk["turns"][-1]["id"]
        snap = send(client, learner, "say", text="how do I read this note?")
        print(f"\nchoices {labels} -> {coach_since(snap, mark)[-1]}")
        solve(client, learner, snap)
        talk = move(client, learner, "next")


def test_new_small_talk_override_with_a_model(client, learner, monkeypatch):
    """With a model that reads the move right but has no words for it (moves need none)."""
    fake(monkeypatch, "stop", "")
    move_plant(client, learner)
    talk = move(client, learner, "next")
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text="thanks, I'm done for today")
    print(f"\n[model reads stop] 'thanks, I'm done for today' -> {coach_since(snap, mark)} | moves {[m['label'] for m in snap['moves']]}")


def test_new_ordinal_choices_block_first(client, learner, monkeypatch):
    """'First note' .. 'Fourth note' choices: 'note' is filler, so a reply with the word 'first' names a choice."""
    fake(monkeypatch, "explain", "First, find a line you know, then count up one step at a time.")
    send(client, learner, "open")
    talk = move(client, learner, "plant", skillId="read-sheet-music")
    for i in range(8):
        item = stored(talk["live"]["state"]["item"]["id"])
        labels = [c["label"] for c in item["choices"]]
        mark = talk["turns"][-1]["id"]
        snap = send(client, learner, "say", text="how do I read this?")
        print(f"\nchoices {labels} -> {coach_since(snap, mark)[-1]}")
        solve(client, learner, snap)
        talk = move(client, learner, "next")
