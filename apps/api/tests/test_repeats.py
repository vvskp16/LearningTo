"""No line is said twice for one thing the learner did (founder's report, 2026-12-22).

The founder toggled the help setting back and forth and the conversation stacked the same "The next one ..."
lines. This test clicks through the coach at random, the way a person exploring does: reopening the page,
reopening a concept, changing help, pressing whatever buttons are offered, answering right and wrong, and
letting days pass. Reloading, reopening and changing a setting are not new work, so after every step no coach
line, worked example or hint may appear twice since the learner last pressed a button or answered. It is
seeded, so a failure replays exactly.
"""

from __future__ import annotations

import random
import re

from test_coach import raw, send, stored

SEEDS = 120
STEPS = 40


def repeats(snap, after: int = 0) -> list[str]:
    """Coach turns said twice, after `after`, with no answer or learner words between them."""
    found: list[str] = []
    said: set[str] = set()
    for t in snap["turns"]:
        if t["id"] <= after:
            continue
        if t["role"] == "learner" or t["kind"] in ("task", "check"):
            said = set()
            continue
        if t["kind"] not in ("text", "example", "hint"):
            continue
        key = repr(sorted((k, v) for k, v in t.items() if k not in ("id", "at")))
        if key in said:
            found.append(t.get("text") or t["kind"])
        said.add(key)
    return found


MAX_WORDS = 25
MAX_SENTENCES = 2


def too_long(text: str) -> bool:
    """A coach line a learner has to stop and read (UX pass 2026-12-22, T3 in .reviews/ux-pass/plan.json)."""
    sentences = [s for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s]
    return len(text.split()) > MAX_WORDS or len(sentences) > MAX_SENTENCES


def test_random_clicking_never_repeats_a_line(client, clock):
    problems: dict[str, tuple[int, list[str]]] = {}
    wordy: dict[str, int] = {}
    for seed in range(SEEDS):
        rnd = random.Random(seed)
        learner = client.post("/api/learners", json={}).json()["id"]
        send(client, learner, "open")
        skill = rnd.choice(["mental-addition", "read-sheet-music"])
        snap = send(client, learner, "move", move="plant", skillId=skill)
        steps: list[str] = []
        mark = 0
        for _ in range(STEPS):
            op = rnd.choice(["open", "concept", "support", "move", "move", "right", "wrong", "days"])
            if op == "days":
                clock.advance(rnd.choice([1, 3, 14]))
                steps.append(op)
                continue
            if op == "open":
                command = {"operation": "open"}
            elif op == "concept" and snap.get("concept"):
                command = {"operation": "open", "conceptId": snap["concept"]["id"]}
            elif op == "support":
                command = {"operation": "support", "level": rnd.randrange(3)}
            elif op == "move" and snap["moves"]:
                command = rnd.choice(snap["moves"])["command"]
            elif op in ("right", "wrong") and snap.get("live"):
                item = stored(snap["live"]["state"]["item"]["id"])
                fits = [c for c in item["choices"] if (c["id"] == item["answer_id"]) == (op == "right")]
                if not fits:
                    continue
                command = {"operation": "say", "text": fits[0]["label"]}
            else:
                continue
            steps.append(f"{command['operation']}:{command.get('move') or command.get('level', '')}")
            if command["operation"] in ("move", "say"):
                mark = max((t["id"] for t in snap["turns"]), default=0)
            response = raw(client, learner, command)
            assert response.status_code < 500, response.text
            if response.is_success:
                snap = response.json()
                for line in repeats(snap, mark):
                    problems.setdefault(line, (seed, steps[-6:]))
                for t in snap["turns"]:
                    if t["kind"] == "text" and t["role"] == "coach" and too_long(t["text"]):
                        wordy.setdefault(t["text"], seed)
    assert problems == {}, problems
    # Every coach line the sweep reaches is short: at most 25 words and 2 sentences.
    assert wordy == {}, wordy
