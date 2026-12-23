"""Follow-up probe (5b90126), F6: thanks() now excludes only declines(), not any "no". Run from apps/api like probe_test.py."""
from __future__ import annotations
import sys
from pathlib import Path
sys.path.insert(0, str(Path.cwd()))
from tests.conftest import *  # noqa: F401,F403,E402
from tests.test_coach import learner, move_plant, send  # noqa: F401,E402


def test_thanks_with_a_no(client, learner):
    talk = move_plant(client, learner)
    for text in ["thanks but no", "thanks no", "no, thanks for nothing", "thanks, no more hints", "no thanks, next"]:
        mark = talk["turns"][-1]["id"]
        talk = send(client, learner, "say", text=text)
        said = [t.get("text") for t in talk["turns"] if t["id"] > mark and t["role"] == "coach"]
        print(f"\n[thanks+no] {text!r} -> {said} | live={bool(talk.get('live'))}")
