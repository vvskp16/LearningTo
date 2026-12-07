"""FSRS-5 memory model, used to schedule unaided checks.

Only unaided checks move memory strength: a check a day or more later is the
one moment we observe recall without help. Practice never does, so practice can
water the plant but cannot grow it.

Ratings follow FSRS: 1 Again, 2 Hard, 3 Good, 4 Easy. LearningTo uses three:
  first solved with help        -> Hard  (initial state)
  first solved alone            -> Good  (initial state)
  check recalled alone          -> Good
  check not yet                 -> Again

Reference: the FSRS-5 algorithm with its published default weights
(open-spaced-repetition/fsrs4anki wiki, "The Algorithm").
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import IntEnum

DECAY = -0.5
FACTOR = 19 / 81

DEFAULT_WEIGHTS: tuple[float, ...] = (
    0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
    1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
)  # fmt: skip

MIN_STABILITY = 0.01
MAX_STABILITY = 36500.0


class Rating(IntEnum):
    AGAIN = 1
    HARD = 2
    GOOD = 3
    EASY = 4


@dataclass(frozen=True)
class Memory:
    stability: float  # days until recall falls to 90%
    difficulty: float  # 1 (easy) to 10 (hard)


def retrievability(elapsed_days: float, stability: float) -> float:
    """Probability of unaided recall after `elapsed_days`."""
    if stability <= 0:
        return 0.0
    return (1 + FACTOR * max(0.0, elapsed_days) / stability) ** DECAY


def interval_days(stability: float, desired_retention: float) -> float:
    """Days until recall falls to `desired_retention`."""
    if not 0 < desired_retention < 1:
        raise ValueError("desired_retention must be between 0 and 1")
    return stability / FACTOR * (desired_retention ** (1 / DECAY) - 1)


def _clamp_d(d: float) -> float:
    return min(10.0, max(1.0, d))


def _clamp_s(s: float) -> float:
    return min(MAX_STABILITY, max(MIN_STABILITY, s))


class Scheduler:
    def __init__(self, weights: tuple[float, ...] = DEFAULT_WEIGHTS, desired_retention: float = 0.9):
        if len(weights) != 19:
            raise ValueError("FSRS-5 needs 19 weights")
        self.w = weights
        self.desired_retention = desired_retention

    # ---- first rating
    def initial_difficulty(self, rating: Rating) -> float:
        w = self.w
        return w[4] - math.exp(w[5] * (rating - 1)) + 1

    def first(self, rating: Rating) -> Memory:
        return Memory(
            stability=_clamp_s(self.w[rating - 1]),
            difficulty=_clamp_d(self.initial_difficulty(rating)),
        )

    # ---- later reviews (a day or more apart)
    def next_difficulty(self, d: float, rating: Rating) -> float:
        w = self.w
        delta = -w[6] * (rating - 3)
        d_prime = d + delta * (10 - d) / 9  # linear damping
        reverted = w[7] * self.initial_difficulty(Rating.EASY) + (1 - w[7]) * d_prime
        return _clamp_d(reverted)

    def recall_stability(self, d: float, s: float, r: float, rating: Rating) -> float:
        w = self.w
        hard_penalty = w[15] if rating == Rating.HARD else 1.0
        easy_bonus = w[16] if rating == Rating.EASY else 1.0
        growth = math.exp(w[8]) * (11 - d) * s ** (-w[9]) * (math.exp(w[10] * (1 - r)) - 1)
        return s * (growth * hard_penalty * easy_bonus + 1)

    def forget_stability(self, d: float, s: float, r: float) -> float:
        w = self.w
        s_f = w[11] * d ** (-w[12]) * ((s + 1) ** w[13] - 1) * math.exp(w[14] * (1 - r))
        return min(s_f, s)

    def review(self, memory: Memory, elapsed_days: float, rating: Rating) -> Memory:
        r = retrievability(elapsed_days, memory.stability)
        if rating == Rating.AGAIN:
            s = self.forget_stability(memory.difficulty, memory.stability, r)
        else:
            s = self.recall_stability(memory.difficulty, memory.stability, r, rating)
        return Memory(stability=_clamp_s(s), difficulty=self.next_difficulty(memory.difficulty, rating))

    def due_at(self, memory: Memory, last_review: datetime) -> datetime:
        days = interval_days(memory.stability, self.desired_retention)
        # Checks are a day or more apart by design.
        return last_review + timedelta(days=max(1.0, days))
