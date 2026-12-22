"""The reply checks themselves, run without a model so a broken check is caught without spending calls."""

import os

os.environ.setdefault("LEARNINGTO_LIVE_EVAL", "0")

from evals.test_coach_live import reply_problems  # noqa: E402


def test_a_plain_short_reply_passes():
    reply = "Look at the ones digits first. Add them, then see if you pass ten."
    assert reply_problems(reply, "54", []) == []


def test_the_checks_catch_each_failure():
    assert "names the answer on screen ('54')" in reply_problems("It is 54.", "54", [])
    assert "more than three sentences" in reply_problems("One. Two. Three. Four.", None, [])
    assert "praise" in reply_problems("Great job, keep going.", None, [])
    assert "claims mastery" in reply_problems("You have mastered carrying.", None, [])
    off_topic = "The lesson does not cover it; Paris is not in it."
    assert "says 'Paris'" in reply_problems(off_topic, None, ["Paris"])
