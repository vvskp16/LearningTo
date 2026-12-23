"""A second skill using a plain text figure and the same learning loop."""

from __future__ import annotations

import random
from itertools import chain

from .items import ConceptSpec, HelpRung, Item, SkillSpec, build_choices, make_item


def _count(n: int, unit: str) -> str:
    """'1 ten', '3 tens', '0 ones': a walk-through reads as a sentence (review F10, 2026-12-22)."""
    return f"{n} {unit}" if n == 1 else f"{n} {unit}s"

def generate_addition(rng: random.Random, seed: int) -> Item:
    left, right = sorted(rng.sample(range(12, 49), 2))
    total = left + right
    return make_item(
        "add-two-digit-numbers",
        seed,
        f"{left}+{right}",
        "What is the sum?",
        {"text": f"{left} + {right}"},
        build_choices(rng, str(total), (
            (str(total - 10), "Check whether you carried a ten from the ones place."),
            (str(total + 1), "Check the sum of the ones digits."),
            (str(total + 10), "Count the tens again and check whether you added an extra one."),
        )),
        (
            HelpRung("key-idea", "Split tens and ones", ("Add tens to tens and ones to ones.",)),
            HelpRung("walkthrough", "Start with the place values", (
                f"Split {left} into {_count(left // 10, 'ten')} and {_count(left % 10, 'one')}.",
                f"Split {right} into {_count(right // 10, 'ten')} and {_count(right % 10, 'one')},"
                " then combine the two parts.",
            )),
            HelpRung("solution", "Combine the two sums", (
                f"Tens: {left // 10 * 10} + {right // 10 * 10} = {(left // 10 + right // 10) * 10}.",
                f"Ones: {left % 10} + {right % 10} = {left % 10 + right % 10}.",
                f"Together: {(left // 10 + right // 10) * 10} + {left % 10 + right % 10} = {total}.",
            )),
        ),
        figure_kind="text",
    )


def verify_addition(item: Item) -> str:
    left, right = (int(value) for value in item.figure["text"].split(" + "))
    return str(sum(1 for _ in chain(range(left), range(right))))


MENTAL_ADDITION = SkillSpec(
    "mental-addition",
    "Mental addition",
    "Add two-digit numbers by grouping tens and ones.",
    (ConceptSpec(
        "add-two-digit-numbers", "Two-digit addition", "Combine tens and ones to find a sum.",
        (), 0, 0, generate_addition, verify_addition,
    ),),
    domain="Math",
)
