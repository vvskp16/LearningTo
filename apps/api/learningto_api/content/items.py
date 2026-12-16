"""Shapes shared by every skill's content: items, choices, help rungs, concepts."""

from __future__ import annotations

import random
from collections.abc import Callable, Sequence
from dataclasses import asdict, dataclass, field
from typing import Any, Literal

# A check needs a problem the learner has not seen (vision requirement 2). Every concept's
# generator must reach at least this many distinct surfaces, so a bank is not used up after
# a few practices. tests/test_content.py enforces it.
MIN_SURFACES = 20

RungKind = Literal["key-idea", "walkthrough", "solution"]
RUNG_ORDER: tuple[RungKind, ...] = ("key-idea", "walkthrough", "solution")


@dataclass(frozen=True)
class Choice:
    id: str
    label: str
    # Shown only if this wrong choice is picked: names the likely slip, never the answer.
    why: str | None = None


@dataclass(frozen=True)
class HelpRung:
    kind: RungKind
    title: str
    steps: tuple[str, ...]


@dataclass(frozen=True)
class Item:
    concept_id: str
    seed: int
    # Two items with the same surface test the same fact; a check needs a new one.
    surface: str
    prompt: str
    figure: dict[str, Any]
    choices: tuple[Choice, ...]
    answer_id: str
    help: tuple[HelpRung, ...]
    figure_kind: Literal["staff", "text"] = "staff"

    @property
    def answer(self) -> Choice:
        return next(c for c in self.choices if c.id == self.answer_id)

    def accepts(self, choice_id: str) -> bool:
        """The key, or a choice that names the same answer (items saved before duplicates were removed)."""
        if choice_id == self.answer_id:
            return True
        chosen = next((c for c in self.choices if c.id == choice_id), None)
        return chosen is not None and same_note(chosen.label) == same_note(self.answer.label)

    def public(self) -> dict[str, Any]:
        """What the learner's screen may see before answering: no key, no help, no reasons."""
        return {
            "concept_id": self.concept_id,
            "prompt": self.prompt,
            "figure": self.figure,
            "figure_kind": self.figure_kind,
            "choices": [{"id": c.id, "label": c.label} for c in self.choices],
        }

    def snapshot(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_snapshot(cls, snapshot: dict[str, Any]) -> Item:
        return cls(**snapshot | {
            "choices": tuple(Choice(**choice) for choice in snapshot["choices"]),
            "help": tuple(
                HelpRung(rung["kind"], rung["title"], tuple(rung["steps"])) for rung in snapshot["help"]
            ),
        })


Generator = Callable[[random.Random, int], Item]
Verifier = Callable[[Item], str]


@dataclass(frozen=True)
class ConceptSpec:
    id: str
    title: str
    summary: str
    prerequisites: tuple[str, ...]
    # Where the plant sits in the skill's bed: column (0 = roots of the map) and row.
    col: int
    row: int
    generate: Generator
    # Recomputes the answer label from the figure by a different route.
    verify: Verifier


@dataclass(frozen=True)
class AreaSpec:
    """A part of a skill's bed: concepts that belong together, shown as one topic on the skill tree."""

    id: str
    title: str
    summary: str
    concepts: tuple[str, ...]


@dataclass(frozen=True)
class SkillSpec:
    id: str
    title: str
    summary: str
    concepts: tuple[ConceptSpec, ...]
    # Every concept sits in exactly one area. With none given, the skill is one area.
    areas: tuple[AreaSpec, ...] = ()
    available: bool = True
    # The broad field this skill belongs to on the home skill tree, such as Music or Math.
    domain: str = "Other"
    by_id: dict[str, ConceptSpec] = field(init=False, repr=False, compare=False)

    def __post_init__(self) -> None:
        object.__setattr__(self, "by_id", {c.id: c for c in self.concepts})
        for c in self.concepts:
            for p in c.prerequisites:
                if p not in self.by_id:
                    raise ValueError(f"{c.id} needs unknown prerequisite {p}")
        if not self.areas:
            object.__setattr__(
                self,
                "areas",
                (AreaSpec(self.id, self.title, self.summary, tuple(c.id for c in self.concepts)),),
            )
        placed = [cid for a in self.areas for cid in a.concepts]
        if sorted(placed) != sorted(self.by_id):
            raise ValueError(f"{self.id}: every concept must sit in exactly one area")

    @property
    def named_areas(self) -> tuple[AreaSpec, ...]:
        """The areas the author named; empty when the whole skill is one implicit area."""
        implicit = len(self.areas) == 1 and self.areas[0].id == self.id
        return () if implicit else self.areas


def same_note(label: str) -> str:
    """Spellings that name one answer compare equal: a natural sign adds nothing to a letter (G♮ = G)."""
    return label.replace("♮", "")


class UnverifiedItem(Exception):
    """The generator's answer and the verifier's answer disagree."""


def build_choices(
    rng: random.Random,
    correct: str,
    distractors: Sequence[tuple[str, str | None]],
    count: int = 4,
) -> tuple[tuple[Choice, ...], str]:
    seen = {correct}
    picked: list[tuple[str, str | None]] = []
    # Distractors that name a likely slip come first; plain fillers only top up.
    diagnostic = [d for d in distractors if d[1]]
    fillers = [d for d in distractors if not d[1]]
    rng.shuffle(diagnostic)
    rng.shuffle(fillers)
    pool = [*diagnostic, *fillers]
    for label, why in pool:
        if label not in seen:
            seen.add(label)
            picked.append((label, why))
        if len(picked) == count - 1:
            break
    options = [(correct, None), *picked]
    rng.shuffle(options)
    ids = "abcdefgh"
    choices = tuple(Choice(id=ids[i], label=label, why=why) for i, (label, why) in enumerate(options))
    answer_id = next(c.id for c in choices if c.label == correct)
    return choices, answer_id


def make_item(
    spec_id: str,
    seed: int,
    surface: str,
    prompt: str,
    figure: dict[str, Any],
    choices: tuple[tuple[Choice, ...], str],
    help: Sequence[HelpRung],
    *,
    figure_kind: Literal["staff", "text"] = "staff",
) -> Item:
    options, answer_id = choices
    return Item(
        concept_id=spec_id,
        seed=seed,
        surface=surface,
        prompt=prompt,
        figure=figure,
        choices=options,
        answer_id=answer_id,
        help=tuple(help),
        figure_kind=figure_kind,
    )


def generate_verified(spec: ConceptSpec, seed: int) -> Item:
    item = spec.generate(random.Random(seed), seed)
    expected = spec.verify(item)
    if expected != item.answer.label:
        raise UnverifiedItem(
            f"{spec.id} seed {seed}: key says {item.answer.label!r}, check says {expected!r}"
        )
    return item
