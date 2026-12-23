import sys
from pathlib import Path
import pytest
sys.path.insert(0, str(Path.cwd()))
from tests.conftest import *  # noqa
from tests.test_coach import learner, move, move_plant, send  # noqa

@pytest.mark.parametrize("text", ["thanks, next one", "thank you, next", "thanks, stop", "thanks, I'm done",
                                  "ok thanks bye", "no thanks", "what are you asking me?", "thanks, skip this one"])
def test_t(client, learner, text):
    move_plant(client, learner)
    talk = move(client, learner, "next")
    mark = talk["turns"][-1]["id"]
    item = talk["live"]["state"]["item"]["id"]
    snap = send(client, learner, "say", text=text)
    after = snap["live"]["state"]["item"]["id"] if snap.get("live") else None
    said = [t.get("text") for t in snap["turns"] if t["id"] > mark and t["role"] == "coach"]
    print(f"\n{text!r} -> {said} | same problem open: {item == after}")
