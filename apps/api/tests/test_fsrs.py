import math
from datetime import UTC, datetime

import pytest

from learningto_api.fsrs import Memory, Rating, Scheduler, interval_days, retrievability


def test_recall_is_90_percent_after_one_stability():
    assert retrievability(10, 10) == pytest.approx(0.9)
    assert retrievability(0, 3) == 1.0
    assert interval_days(10, 0.9) == pytest.approx(10)


def test_first_ratings_use_default_weights():
    s = Scheduler()
    assert s.first(Rating.GOOD).stability == pytest.approx(3.173)
    assert s.first(Rating.HARD).stability == pytest.approx(1.18385)
    assert 1 <= s.first(Rating.AGAIN).difficulty <= 10
    assert s.first(Rating.EASY).difficulty < s.first(Rating.HARD).difficulty


def test_success_grows_stability_and_more_when_harder_won():
    s = Scheduler()
    m = s.first(Rating.GOOD)
    on_time = s.review(m, m.stability, Rating.GOOD)
    late = s.review(m, m.stability * 3, Rating.GOOD)
    assert on_time.stability > m.stability
    assert late.stability > on_time.stability  # recalling at lower R teaches more


def test_lapse_never_raises_stability():
    s = Scheduler()
    m = Memory(stability=40, difficulty=5)
    after = s.review(m, 60, Rating.AGAIN)
    assert after.stability <= m.stability
    assert after.difficulty > m.difficulty


def test_due_is_at_least_a_day():
    s = Scheduler()
    t = datetime(2026, 1, 1, tzinfo=UTC)
    assert (s.due_at(Memory(0.2, 5), t) - t).days == 1


def test_recall_stability_formula_matches_reference_values():
    # Recomputed by hand from the FSRS-5 formula with default weights.
    s = Scheduler()
    w = s.w
    d, st, r = 5.0, 10.0, 0.9
    expected = st * (math.exp(w[8]) * (11 - d) * st ** -w[9] * (math.exp(w[10] * (1 - r)) - 1) + 1)
    assert s.recall_stability(d, st, r, Rating.GOOD) == pytest.approx(expected)
