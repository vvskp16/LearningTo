"""Pilot skill: Read sheet music.

Twelve concepts, each with a generator that writes fresh problems from a seed
and a verifier that re-reads the drawn figure a second way. Problems are pure
functions of (concept, seed), so any served problem can be rebuilt exactly.

Each concept asks its capability in several forms (name the note, find the
note with a given name, name two in order...). A check needs a problem the
learner has not seen, so every concept keeps at least items.MIN_SURFACES distinct
surfaces. The first form of each concept keeps its original surface ids,
which stored history refers to; new forms only add ids.
"""

from __future__ import annotations

import random
import re
from collections.abc import Sequence
from typing import Any

from .items import (
    AreaSpec,
    Choice,
    ConceptSpec,
    HelpRung,
    Item,
    SkillSpec,
    build_choices,
    make_item,
    same_note,
)
from .theory import (
    ACC_SYMBOL,
    DURATION_NAME,
    ORDINAL,
    SHARP_ORDER,
    Clef,
    beats,
    format_beats,
    key_signature_positions,
    letter,
    major_key,
    pitch_at,
    readers,
)

# ---------------------------------------------------------------- helpers


def _figure(clef: Clef | None, events: list[dict[str, Any]], **extra: Any) -> dict[str, Any]:
    return {"clef": clef, "key": None, "time": None, "events": events, **extra}


def _note(
    pos: int, dur: str = "w", *, acc: str | None = None, dots: int = 0, tie: bool = False, mark: bool = False
) -> dict[str, Any]:
    return {"type": "note", "pos": pos, "dur": dur, "acc": acc, "dots": dots, "tie": tie, "mark": mark}


def _rest(dur: str) -> dict[str, Any]:
    return {"type": "rest", "dur": dur, "dots": 0}


def _beats_label(value: float) -> str:
    # Singular up to one beat: "½ beat", "1 beat", "1½ beats".
    return f"{format_beats(value)} {'beat' if value <= 1 else 'beats'}"


def _a(word: str, capital: bool = False) -> str:
    """The word with its article: "a half", "an eighth"."""
    article = "an" if word[0] in "aeiou" else "a"
    return f"{article.capitalize() if capital else article} {word}"


def _marked(item: Item) -> list[dict[str, Any]]:
    return [e for e in item.figure["events"] if e["type"] == "note" and e["mark"]]


def _notes(item: Item) -> list[dict[str, Any]]:
    return [e for e in item.figure["events"] if e["type"] == "note"]


CLEF_MNEMONIC = {
    "treble": ("E G B D F", "Every Good Boy Does Fine", "F A C E", "FACE"),
    "bass": ("G B D F A", "Good Boys Do Fine Always", "A C E G", "All Cows Eat Grass"),
}
OTHER_CLEF: dict[Clef, Clef] = {"treble": "bass", "bass": "treble"}
NOTE_SHAPE = {  # filled head, stem, flags
    "w": (False, False, 0),
    "h": (False, True, 0),
    "q": (True, True, 0),
    "8": (True, True, 1),
    "16": (True, True, 2),
}
REST_SHAPE = {"w": "hangs", "h": "sits", "q": "zigzag", "8": "one-flag", "16": "two-flags"}


def _where(pos: int) -> str:
    """Plain description of a staff position, used in walkthroughs."""
    if pos == -1:
        return "just below the bottom line"
    if pos == 9:
        return "just above the top line"
    if 0 <= pos <= 8:
        kind, number = readers.line_or_space(pos).split()
        return f"{'on' if kind == 'line' else 'in'} {kind} {number}, counting from the bottom"
    side = "below" if pos < 0 else "above"
    n = (-pos) // 2 if pos < 0 else (pos - 8) // 2
    if pos % 2 == 0:
        return f"on the {_nth(n)} ledger line {side} the staff"
    return f"just {side} the {_nth(n)} ledger line"


def _nth(n: int) -> str:
    return {1: "first", 2: "second", 3: "third", 4: "fourth"}.get(n, f"{n}th")


def _letter_walk(start_pos: int, end_pos: int, clef: Clef) -> list[str]:
    step = 1 if end_pos >= start_pos else -1
    return [letter(pitch_at(p, clef)) for p in range(start_pos, end_pos + step, step)]


# A form is one kind of question about a concept. Each concept's first form is the original one and keeps
# its surface ids; the others ask the same capability another way, so checks have unseen siblings.
ORDINAL_WORDS = ("First", "Second", "Third", "Fourth")


def _pick(rng: random.Random, forms: Sequence[tuple[str, int]]) -> str:
    return rng.choices([f for f, _ in forms], [w for _, w in forms])[0]


def _which_label(index: int, noun: str) -> str:
    return f"{ORDINAL_WORDS[index]} {noun}"


def _which_choices(answer: int, whys: Sequence[str | None], noun: str) -> tuple[tuple[Choice, ...], str]:
    """Choices that point at the drawn symbols, kept in drawing order so "First" is always first."""
    ids = "abcd"
    choices = tuple(
        Choice(ids[i], _which_label(i, noun), None if i == answer else why) for i, why in enumerate(whys)
    )
    return choices, ids[answer]


def _asked(item: Item, pattern: str) -> re.Match[str] | None:
    """The verifier reads the question the way the learner does: from the prompt."""
    return re.fullmatch(pattern, item.prompt)


def _the_one(matches: list[int], noun: str) -> str:
    if len(matches) != 1:
        return f"{len(matches)} matching {noun}s"
    return _which_label(matches[0], noun)


# ---------------------------------------------------------------- 1. lines and spaces


LINES_SPACES_KEY_IDEA = HelpRung(
    "key-idea",
    "Five lines, four spaces",
    (
        "The staff has five lines with four spaces between them.",
        "Count from the bottom: the lowest line is line 1, the space just above it is space 1.",
    ),
)


def gen_lines_spaces(rng: random.Random, seed: int) -> Item:
    form = _pick(rng, (("place", 2), ("find", 1), ("step", 1)))
    if form == "find":
        return _lines_spaces_find(rng, seed)
    if form == "step":
        return _lines_spaces_step(rng, seed)
    return _lines_spaces_place(rng, seed)


def _lines_spaces_place(rng: random.Random, seed: int) -> Item:
    pos = rng.randint(0, 8)
    clef: Clef = rng.choice(["treble", "bass"])
    label = _line_space_label(pos)
    mirrored = _line_space_label(8 - pos)
    distractors = [
        (mirrored, "That counts from the top. Lines and spaces are numbered from the bottom."),
        *[
            (_line_space_label(p), "One step off. Count every line and every space on the way up.")
            for p in (pos - 1, pos + 1)
            if 0 <= p <= 8
        ],
        *[(_line_space_label(p), None) for p in (pos - 2, pos + 2) if 0 <= p <= 8],
    ]
    walk = [_line_space_label(p) for p in range(0, pos + 1)]
    return make_item(
        "lines-spaces",
        seed,
        f"pos{pos}",
        "Where is the marked note? Count from the bottom.",
        _figure(clef, [_note(pos, mark=True)]),
        build_choices(rng, label, distractors),
        [
            LINES_SPACES_KEY_IDEA,
            HelpRung(
                "walkthrough",
                "Walk up from the bottom",
                (
                    "Put a finger on the bottom line. That is line 1.",
                    f"The note is {pos} step{'s' if pos != 1 else ''} above it. Each line and each space is one step.",
                    "Step up and name each place as you go.",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    "Going up: " + ", ".join(walk) + ".",
                    f"So the note is on {label.lower()}."
                    if label.startswith("Line")
                    else f"So the note is in {label.lower()}.",
                ),
            ),
        ],
    )


def _line_space_label(pos: int) -> str:
    kind = "Line" if pos % 2 == 0 else "Space"
    return f"{kind} {pos // 2 + 1}"


def _on_or_in(pos: int) -> str:
    """ "on line 3" or "in space 2"."""
    label = _line_space_label(pos).lower()
    return f"on {label}" if pos % 2 == 0 else f"in {label}"


def _steps(n: int) -> str:
    return f"{n} step{'s' if n != 1 else ''}"


def _lines_spaces_find(rng: random.Random, seed: int) -> Item:
    """The reverse question: given a line or space, find the note on it."""
    pos = rng.randint(0, 8)
    clef: Clef = rng.choice(["treble", "bass"])
    near = list(dict.fromkeys(p for p in (pos - 1, pos + 1, 8 - pos) if 0 <= p <= 8 and p != pos))
    rng.shuffle(near)
    others = near[:3]
    far = [p for p in range(9) if p != pos and p not in others]
    rng.shuffle(far)
    spots = [pos, *others, *far[: 3 - len(others)]]
    rng.shuffle(spots)
    answer = spots.index(pos)
    whys = [
        None
        if p == pos
        else f"Counted from the top, that note is {_on_or_in(8 - p)}. Count from the bottom."
        if p == 8 - pos
        else f"That note is {_on_or_in(p)}. Count every line and every space from the bottom."
        for p in spots
    ]
    target = _on_or_in(pos)
    walk = [_line_space_label(p) for p in range(0, pos + 1)]
    return make_item(
        "lines-spaces",
        seed,
        f"find:pos{pos}",
        f"Which note is {target}?",
        _figure(clef, [_note(p) for p in spots]),
        _which_choices(answer, whys, "note"),
        [
            LINES_SPACES_KEY_IDEA,
            HelpRung(
                "walkthrough",
                "Walk up to the spot",
                (
                    "Put a finger on the bottom line. That is line 1.",
                    f"{_line_space_label(pos)} is {_steps(pos)} above it. Each line and each space is one step.",
                    "Step up to it, then see which note sits there.",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    "Going up: " + ", ".join(walk) + ".",
                    f"The {ORDINAL_WORDS[answer].lower()} note is {target}.",
                ),
            ),
        ],
    )


def _lines_spaces_step(rng: random.Random, seed: int) -> Item:
    """Name the line or space one step above or below the marked note."""
    up = rng.random() < 0.5
    pos = rng.randint(0, 7) if up else rng.randint(1, 8)
    clef: Clef = rng.choice(["treble", "bass"])
    move = 1 if up else -1
    dest = pos + move
    way, side = ("up", "above") if up else ("down", "below")
    label = _line_space_label(dest)
    distractors: list[tuple[str, str | None]] = [
        (_line_space_label(pos), f"That's where the marked note is. Move one step {way}.")
    ]
    if 0 <= pos + 2 * move <= 8:
        distractors.append(
            (_line_space_label(pos + 2 * move), "One step goes from a line to the next space, or a space to the next line.")
        )
    if 0 <= pos - move <= 8:
        distractors.append((_line_space_label(pos - move), f"That's one step the other way. Move {way}."))
    distractors += [(_line_space_label(p), None) for p in range(9) if p != dest]
    return make_item(
        "lines-spaces",
        seed,
        f"{way}:pos{pos}",
        f"Which line or space is one step {side} the marked note?",
        _figure(clef, [_note(pos, mark=True)]),
        build_choices(rng, label, distractors),
        [
            LINES_SPACES_KEY_IDEA,
            HelpRung(
                "walkthrough",
                "Find the note, then step",
                (
                    f"First find the marked note: it is {_where(pos)}.",
                    "Lines and spaces take turns: line, space, line, space.",
                    f"Move one step {way} from there.",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"The marked note is {_on_or_in(pos)}.",
                    f"One step {way} is {label.lower()}.",
                ),
            ),
        ],
    )


def verify_lines_spaces(item: Item) -> str:
    if item.surface.startswith("find:"):
        asked = _asked(item, r"Which note is (?:on|in) (line|space) (\d)\?")
        if not asked:
            return "unreadable prompt"
        want = f"{asked[1]} {asked[2]}"
        notes = _notes(item)
        return _the_one([i for i, n in enumerate(notes) if readers.line_or_space(n["pos"]) == want], "note")
    pos = _marked(item)[0]["pos"]
    asked = _asked(item, r"Which line or space is one step (above|below) the marked note\?")
    if asked:
        pos += 1 if asked[1] == "above" else -1
    if not 0 <= pos <= 8:
        return "off the staff"
    return readers.line_or_space(pos).capitalize()


# ---------------------------------------------------------------- 2–3. naming notes in a clef


def _naming_item(
    concept: str, clef: Clef, pos: int, rng: random.Random, seed: int, key_idea: HelpRung
) -> Item:
    d = pitch_at(pos, clef)
    answer = letter(d)
    other = letter(pitch_at(pos, OTHER_CLEF[clef]))
    distractors = [
        (other, f"That's what this spot is called in {OTHER_CLEF[clef]} clef. Check which clef is drawn."),
        (letter(d + 1), "One letter off. Step one line or space at a time."),
        (letter(d - 1), "One letter off. Step one line or space at a time."),
        (letter(d + 2), "That's the next line or space over."),
        (letter(d - 2), "That's the next line or space over."),
    ]
    lines, _, spaces, _ = CLEF_MNEMONIC[clef]
    if 0 <= pos <= 8:
        table = lines if pos % 2 == 0 else spaces
        kind = "line" if pos % 2 == 0 else "space"
        walk = [
            f"The note is {_where(pos)}.",
            f"In {clef} clef the {kind}s from the bottom are {table}.",
            f"Count along to {kind} {pos // 2 + 1}.",
        ]
    else:
        anchor = 0 if pos < 0 else 8
        edge = "bottom" if anchor == 0 else "top"
        walk = [
            f"The note is {_where(pos)}.",
            f"Start from the {edge} line, which is {letter(pitch_at(anchor, clef))}.",
            f"Step {'down' if pos < 0 else 'up'} one letter for each line and space until you reach it.",
        ]
    if 0 <= pos <= 8:
        solution = [f"{walk[1]} So {kind} {pos // 2 + 1} is {answer}.", f"The note is {answer}."]
    else:
        path = _letter_walk(0 if pos < 0 else 8, pos, clef)
        solution = [f"From the edge line: {', '.join(path)}.", f"The note is {answer}."]
    return make_item(
        concept,
        seed,
        f"{clef}:{pos}",
        "Name the marked note.",
        _figure(clef, [_note(pos, mark=True)]),
        build_choices(rng, answer, distractors),
        [
            key_idea,
            HelpRung("walkthrough", "Find it step by step", tuple(walk)),
            HelpRung("solution", "Worked answer", tuple(solution)),
        ],
    )


def _clef_key_idea(clef: Clef) -> HelpRung:
    lines, lines_m, spaces, spaces_m = CLEF_MNEMONIC[clef]
    return HelpRung(
        "key-idea",
        f"Reading {clef} clef",
        (
            f"Lines, bottom to top: {lines} ({lines_m}).",
            f"Spaces, bottom to top: {spaces} ({spaces_m}).",
            "Letters run A to G, then start again at A.",
        ),
    )


NAMING_FORMS = (("name", 2), ("find", 1), ("pair", 1))
STAFF_SPOTS = tuple(range(-1, 10))
LEDGER_SPOTS = (-2, -3, -4, -5, -6, 10, 11, 12, 13, 14)


def _naming(
    concept: str, clef: Clef, spots: Sequence[int], rng: random.Random, seed: int, key_idea: HelpRung, how: str
) -> Item:
    """Name one note (the original form), find the note with a given name, or name two notes in order."""
    form = _pick(rng, NAMING_FORMS)
    if form == "find":
        return _naming_find(concept, clef, spots, rng, seed, key_idea, how)
    if form == "pair":
        return _naming_pair(concept, clef, spots, rng, seed, key_idea, how)
    return _naming_item(concept, clef, rng.choice(spots), rng, seed, key_idea)


def _naming_find(
    concept: str, clef: Clef, spots: Sequence[int], rng: random.Random, seed: int, key_idea: HelpRung, how: str
) -> Item:
    pos = rng.choice(spots)
    target = letter(pitch_at(pos, clef))
    other = OTHER_CLEF[clef]
    # Only one drawn note may carry the asked name.
    pool = [p for p in spots if letter(pitch_at(p, clef)) != target]
    misread = [p for p in pool if letter(pitch_at(p, other)) == target]
    near = [p for p in pool if abs(p - pos) <= 2 and p not in misread]
    rng.shuffle(misread)
    rng.shuffle(near)
    picked = list(dict.fromkeys([*misread[:1], *near]))[:3]
    rest = [p for p in pool if p not in picked]
    rng.shuffle(rest)
    spots_drawn = [pos, *picked, *rest[: 3 - len(picked)]]
    rng.shuffle(spots_drawn)
    answer = spots_drawn.index(pos)
    whys = [
        None
        if p == pos
        else f"That note would be {target} in {other} clef. Check which clef is drawn."
        if letter(pitch_at(p, other)) == target
        else f"That note is {letter(pitch_at(p, clef))}. {how}"
        for p in spots_drawn
    ]
    names = [letter(pitch_at(p, clef)) for p in spots_drawn]
    return make_item(
        concept,
        seed,
        f"find:{clef}:{pos}",
        f"Which note is {target}?",
        _figure(clef, [_note(p) for p in spots_drawn]),
        _which_choices(answer, whys, "note"),
        [
            key_idea,
            HelpRung(
                "walkthrough",
                "Name each note in turn",
                (
                    f"This is {clef} clef.",
                    f"Name the notes one at a time, left to right. {how}",
                    f"Stop at the one named {target}.",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"Left to right: {', '.join(names)}.",
                    f"{target} is the {ORDINAL_WORDS[answer].lower()} note.",
                ),
            ),
        ],
    )


def _naming_pair(
    concept: str, clef: Clef, spots: Sequence[int], rng: random.Random, seed: int, key_idea: HelpRung, how: str
) -> Item:
    first, second = rng.sample(list(spots), 2)
    d1, d2 = pitch_at(first, clef), pitch_at(second, clef)
    a, b = letter(d1), letter(d2)
    other = OTHER_CLEF[clef]
    oa, ob = letter(pitch_at(first, other)), letter(pitch_at(second, other))
    answer = f"{a} then {b}"
    distractors: list[tuple[str, str | None]] = [
        (f"{oa} then {ob}", f"That's how these spots read in {other} clef. Check which clef is drawn."),
        (f"{b} then {a}", "Read left to right: the note drawn first comes first."),
        *[(f"{letter(d1 + s)} then {b}", "Check the first note. Step one line or space at a time.") for s in (1, -1)],
        *[(f"{a} then {letter(d2 + s)}", "Check the second note. Step one line or space at a time.") for s in (1, -1)],
    ]
    return make_item(
        concept,
        seed,
        f"pair:{clef}:{first}:{second}",
        "Name these two notes, left to right.",
        _figure(clef, [_note(first, mark=True), _note(second, mark=True)]),
        build_choices(rng, answer, distractors),
        [
            key_idea,
            HelpRung(
                "walkthrough",
                "One note at a time",
                (
                    f"The first note is {_where(first)}.",
                    f"The second note is {_where(second)}.",
                    f"Name each one in {clef} clef. {how}",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (f"The first note is {a}.", f"The second note is {b}.", f"So it's {answer}."),
            ),
        ],
    )


STAFF_HOW = "Use the clef's lines and spaces."
LEDGER_HOW = "Off the staff, step from the nearest edge line, one letter per line and space."


def gen_treble(rng: random.Random, seed: int) -> Item:
    return _naming("treble-notes", "treble", STAFF_SPOTS, rng, seed, _clef_key_idea("treble"), STAFF_HOW)


def gen_bass(rng: random.Random, seed: int) -> Item:
    return _naming("bass-notes", "bass", STAFF_SPOTS, rng, seed, _clef_key_idea("bass"), STAFF_HOW)


def verify_naming(item: Item) -> str:
    clef = item.figure["clef"]
    notes = _notes(item)
    if item.surface.startswith("find:"):
        asked = _asked(item, r"Which note is ([A-G])\?")
        if not asked:
            return "unreadable prompt"
        names = [readers.letter_on_staff(n["pos"], clef) for n in notes]
        return _the_one([i for i, name in enumerate(names) if name == asked[1]], "note")
    if item.surface.startswith("pair:"):
        first, second = (readers.letter_on_staff(n["pos"], clef) for n in _marked(item))
        return f"{first} then {second}"
    return readers.letter_on_staff(_marked(item)[0]["pos"], clef)


# ---------------------------------------------------------------- 4. ledger lines


def gen_ledger(rng: random.Random, seed: int) -> Item:
    clef: Clef = rng.choice(["treble", "bass"])
    key_idea = HelpRung(
        "key-idea",
        "Ledger lines extend the staff",
        (
            "Short ledger lines carry the staff up or down past its edges.",
            "Keep counting the same way: line, space, line, one letter per step.",
            "Middle C sits on the first ledger line below treble clef, and the first above bass clef.",
        ),
    )
    return _naming("ledger-lines", clef, LEDGER_SPOTS, rng, seed, key_idea, LEDGER_HOW)


# ---------------------------------------------------------------- 5. accidentals


def gen_accidentals(rng: random.Random, seed: int) -> Item:
    clef: Clef = "treble"
    pos = rng.randint(0, 8)
    acc = rng.choice(["sharp", "flat", "natural"])
    name = letter(pitch_at(pos, clef))
    answer = name + ACC_SYMBOL[acc]
    opposite = {"sharp": "flat", "flat": "sharp", "natural": "sharp"}[acc]
    candidates = [
        (
            name + ACC_SYMBOL[opposite],
            "Check the sign's shape: ♯ is sharp (raises), ♭ is flat (lowers), ♮ is natural.",
        ),
        (name, "The sign before the note is part of its name."),
        (
            letter(pitch_at(pos + 1, clef)) + ACC_SYMBOL[acc],
            "Read the note's line or space first, then add the sign.",
        ),
        (
            letter(pitch_at(pos - 1, clef)) + ACC_SYMBOL[acc],
            "Read the note's line or space first, then add the sign.",
        ),
        (name + ACC_SYMBOL[{"sharp": "natural", "flat": "natural", "natural": "flat"}[acc]], None),
    ]
    # A plain letter and the same letter with ♮ name one note: never offer both, and never offer
    # the plain letter beside a natural answer.
    taken = {same_note(answer)}
    distractors = []
    for label, why in candidates:
        if same_note(label) not in taken:
            taken.add(same_note(label))
            distractors.append((label, why))
    sign_words = {
        "sharp": "♯ sharp: one half step higher",
        "flat": "♭ flat: one half step lower",
        "natural": "♮ natural: the plain note, cancelling any sharp or flat",
    }
    return make_item(
        "accidentals",
        seed,
        f"{pos}:{acc}",
        "Name this note, sign included.",
        _figure(clef, [_note(pos, acc=acc, mark=True)]),
        build_choices(rng, answer, distractors),
        [
            HelpRung(
                "key-idea",
                "The sign comes first",
                (
                    "A sign just before a note changes it: ♯ raises, ♭ lowers, ♮ cancels.",
                    "Name the note from its line or space, then add the sign.",
                ),
            ),
            HelpRung(
                "walkthrough",
                "Two parts to the name",
                (
                    f"First the note: it is {_where(pos)} in treble clef (lines E G B D F, spaces F A C E).",
                    "Then the sign in front of it. Which of ♯, ♭ or ♮ is it?",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"The note is {name}. The sign is {sign_words[acc]}.",
                    f"So it's {answer}.",
                ),
            ),
        ],
    )


def verify_accidentals(item: Item) -> str:
    note = _marked(item)[0]
    symbols = {"sharp": "♯", "flat": "♭", "natural": "♮"}
    return readers.letter_on_staff(note["pos"], item.figure["clef"]) + symbols[note["acc"]]


# ---------------------------------------------------------------- 6. key signatures


def gen_key_signatures(rng: random.Random, seed: int) -> Item:
    if _pick(rng, (("read", 2), ("write", 1))) == "write":
        return _key_signature_write(rng, seed)
    return _key_signature_read(rng, seed)


def _key_signature_read(rng: random.Random, seed: int) -> Item:
    """The original form: name the major key from a drawn signature."""
    kind = rng.choice(["sharp", "flat"])
    count = rng.choice([1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 0])
    clef: Clef = rng.choice(["treble", "bass"])
    answer = f"{major_key(count, kind)} major"
    other_kind = "flat" if kind == "sharp" else "sharp"
    order = "F C G D A E B" if kind == "sharp" else "B E A D G C F"
    distractors: list[tuple[str, str | None]] = []
    if kind == "sharp" and count:
        last = "FCGDAEB"[count - 1] + "♯"
        distractors.append((f"{last} major", "That's the last sharp itself. Go a half step above it."))
    if kind == "flat" and count >= 2:
        last = "BEADGCF"[count - 1] + "♭"
        distractors.append((f"{last} major", "That's the last flat. The key is the one before it."))
    distractors += [
        (
            f"{major_key(count, other_kind)} major",
            f"Same number of signs, but these are {kind}s. Check the shape: ♯ or ♭.",
        ),
        *[
            (f"{major_key(n, kind)} major", "Count the signs again, one by one.")
            for n in (count - 1, count + 1)
            if 0 <= n <= 7
        ],
        *[(f"{major_key(n, k)} major", None) for n in range(1, 6) for k in ("sharp", "flat")],
    ]
    if kind == "sharp":
        walk = (
            f"Sharps always appear in this order: {order}.",
            "Find the last sharp in the signature.",
            "The key is one half step above that last sharp.",
        )
        if count == 0:
            solution = ("There are no sharps or flats.", "That is C major.")
        else:
            last_sharp = "FCGDAEB"[count - 1]
            solution = (
                f"There {'is' if count == 1 else 'are'} {count} sharp{'s' if count != 1 else ''}: "
                f"{', '.join(c + '♯' for c in 'FCGDAEB'[:count])}.",
                f"The last is {last_sharp}♯. A half step above it is {major_key(count, kind)}.",
                f"So it's {answer}.",
            )
    else:
        walk = (
            f"Flats always appear in this order: {order}.",
            "Count the flats in the signature.",
            "With two or more, find the second-to-last one: that's the key. With just one,"
            " there is no second-to-last, so use the special case from the key idea.",
        )
        if count == 0:
            solution = ("There are no sharps or flats.", "That is C major.")
        elif count == 1:
            solution = ("There is one flat, B♭.", "One flat is always F major.")
        else:
            flats = [c + "♭" for c in "BEADGCF"[:count]]
            solution = (
                f"There are {count} flats: {', '.join(flats)}.",
                f"The second-to-last is {flats[-2]}.",
                f"So it's {answer}.",
            )
    if count == 0:
        walk = (
            "Look just after the clef for any ♯ or ♭ signs.",
            "There are none here. That's a special case: see the key idea.",
        )
    figure = _figure(clef, [])
    figure["key"] = {"kind": kind, "count": count, "positions": key_signature_positions(count, kind, clef)}
    return make_item(
        "key-signatures",
        seed,
        # No signs draws the same empty staff whichever kind was rolled: one surface, not two.
        f"{kind}{count}" if count else "none0",
        "Which major key has this key signature?",
        figure,
        build_choices(rng, answer, distractors),
        [
            HelpRung(
                "key-idea",
                "Reading a key signature",
                (
                    "Sharps: the key is a half step above the last sharp.",
                    "Flats: the key is the second-to-last flat. One flat is F major.",
                    "No sharps or flats is C major.",
                ),
            ),
            HelpRung("walkthrough", "Find the right sign", walk),
            HelpRung("solution", "Worked answer", solution),
        ],
    )


def _signature_label(count: int, kind: str) -> str:
    if count == 0:
        return "No sharps or flats"
    return f"{count} {kind}{'s' if count != 1 else ''}"


def _key_signature_write(rng: random.Random, seed: int) -> Item:
    """The reverse question: given a major key, choose its signature."""
    kind = rng.choice(["sharp", "flat"])
    count = rng.choice([1, 1, 2, 2, 3, 3, 4, 4, 5, 6, 7, 0])
    key = major_key(count, kind)
    other = "flat" if kind == "sharp" else "sharp"

    def belongs(n: int, k: str) -> tuple[str, str]:
        return _signature_label(n, k), f"That signature belongs to {major_key(n, k)} major."

    distractors: list[tuple[str, str | None]] = [
        belongs(count, other),
        *[belongs(n, kind) for n in (count - 1, count + 1) if 0 <= n <= 7],
        *[(_signature_label(n, k), None) for n in range(8) for k in ("sharp", "flat")],
    ]
    if count == 0:
        solution: tuple[str, ...] = ("C major has no sharps or flats.", "So it has none.")
    elif kind == "sharp":
        sharps = [c + "♯" for c in SHARP_ORDER[:count]]
        solution = (
            f"Sharps in order: {', '.join(sharps)}.",
            f"{key} is a half step above {sharps[-1]}, so the signature stops there.",
            f"So it has {_signature_label(count, kind)}.",
        )
    elif count == 1:
        solution = ("F major is the special case: one flat, B♭.", "So it has 1 flat.")
    else:
        flats = [c + "♭" for c in "BEADGCF"[:count]]
        solution = (
            f"Flats in order: {', '.join(flats)}.",
            f"{key} is the second-to-last flat, so the signature stops one flat later, at {flats[-1]}.",
            f"So it has {_signature_label(count, kind)}.",
        )
    return make_item(
        "key-signatures",
        seed,
        f"sig:{kind}{count}" if count else "sig:none0",
        "Which key signature does this major key have?",
        {"text": f"{key} major"},
        build_choices(rng, _signature_label(count, kind), distractors),
        [
            HelpRung(
                "key-idea",
                "Work backwards from the key",
                (
                    "Sharp keys: the last sharp is a half step below the key's name.",
                    "Flat keys: the key's name is the second-to-last flat. F major has one flat.",
                    "C major has no sharps or flats.",
                ),
            ),
            HelpRung(
                "walkthrough",
                "Sharps, flats or neither",
                (
                    "F and the keys with ♭ in their name use flats. C uses neither. The others use sharps.",
                    "Say the signs in order (sharps F C G D A E B, flats B E A D G C F).",
                    "Stop at the sign that leads to this key, and count how many you said.",
                ),
            ),
            HelpRung("solution", "Worked answer", solution),
        ],
        figure_kind="text",
    )


def verify_key_signatures(item: Item) -> str:
    if item.figure_kind == "text":
        asked = re.fullmatch(r"(.+) major", item.figure["text"])
        if not asked:
            return "unreadable key"
        labels = {
            _signature_label(n, k)
            for n in range(8)
            for k in ("sharp", "flat")
            if readers.major_key_from_signature(n, k) == asked[1]
        }
        return labels.pop() if len(labels) == 1 else f"{len(labels)} signatures"
    key = item.figure["key"]
    order = "FCGDAEB" if key["kind"] == "sharp" else "BEADGCF"
    drawn = "".join(readers.letter_on_staff(p, item.figure["clef"]) for p in key["positions"])
    if drawn != order[: key["count"]]:
        return f"signs drawn on {drawn}"
    return readers.major_key_from_signature(key["count"], key["kind"]) + " major"


# ---------------------------------------------------------------- 7–8. note and rest values

VALUE_KEY_IDEA = (
    "In 4/4 time a quarter note gets one beat.",
    "Each step halves the length: whole 4, half 2, quarter 1, eighth ½, sixteenth ¼.",
)
ALL_DURS = ("w", "h", "q", "8", "16")


def _value_distractors(dur: str, noun: str) -> list[tuple[str, str | None]]:
    value = beats(dur)
    out: list[tuple[str, str | None]] = []
    for other in ALL_DURS:
        v = beats(other)
        if v == value:
            continue
        hint = (
            f"That's {_a(DURATION_NAME[other])} {noun}. Look again at the {'head, stem and flags' if noun == 'note' else 'shape'}."
            if abs(ALL_DURS.index(other) - ALL_DURS.index(dur)) == 1
            else None
        )
        out.append((_beats_label(v), hint))
    out.sort(key=lambda o: o[1] is None)
    return out


def _note_value(rng: random.Random, seed: int) -> Item:
    """The original form: how many beats one note lasts."""
    dur = rng.choice(ALL_DURS)
    pos = rng.choice([2, 3, 4, 5, 6])
    filled, stem, flags = NOTE_SHAPE[dur]
    head = "filled" if filled else "hollow"
    stem_text = "a stem" if stem else "no stem"
    flag_text = {0: "no flags", 1: "one flag", 2: "two flags"}[flags]
    value = beats(dur)
    return make_item(
        "note-values",
        seed,
        f"note:{dur}",
        "In 4/4 time, how many beats does this note last?",
        _figure("treble", [_note(pos, dur, mark=True)], time=None),
        build_choices(rng, _beats_label(value), _value_distractors(dur, "note")),
        [
            HelpRung("key-idea", "Each shape halves the last", VALUE_KEY_IDEA),
            HelpRung(
                "walkthrough",
                "Read the shape",
                (
                    "Look at three things: is the head hollow or filled? Is there a stem? How many flags?",
                    f"This note has a {head} head, {stem_text} and {flag_text}.",
                    "Match that to whole, half, quarter, eighth or sixteenth.",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"A {head} head with {stem_text} and {flag_text} is {_a(DURATION_NAME[dur])} note.",
                    f"{_a(DURATION_NAME[dur], capital=True)} note lasts {_beats_label(value)}.",
                ),
            ),
        ],
    )




def gen_rest_length(rng: random.Random, seed: int) -> Item:
    """The original form: how many beats one rest is silent. Five problems in all."""
    dur = rng.choice(ALL_DURS)
    value = beats(dur)
    looks = REST_LOOKS
    return make_item(
        "rests",
        seed,
        f"rest:{dur}",
        "In 4/4 time, how many beats is this rest silent?",
        _figure("treble", [_rest(dur)]),
        build_choices(rng, _beats_label(value), _value_distractors(dur, "rest")),
        [
            REST_KEY_IDEA,
            HelpRung(
                "walkthrough",
                "Read the shape",
                (
                    f"This rest is {looks[dur]}.",
                    "Which note value has the same length?",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"{looks[dur].capitalize()} is {_a(DURATION_NAME[dur])} rest.",
                    f"It is silent for {_beats_label(value)}.",
                ),
            ),
        ],
    )




REST_LOOKS = {
    "w": "a small block hanging below the fourth line",
    "h": "a small block sitting on the middle line",
    "q": "a zigzag",
    "8": "a slash with one flag",
    "16": "a slash with two flags",
}
NOTE_LOOKS = {
    "w": "a hollow head and no stem",
    "h": "a hollow head and a stem",
    "q": "a filled head and a stem",
    "8": "a filled head, a stem and one flag",
    "16": "a filled head, a stem and two flags",
}
REST_KEY_IDEA = HelpRung(
    "key-idea",
    "Rests match notes",
    (
        "Each note has a rest of the same length: silence instead of sound.",
        "Whole rest hangs below a line (4 beats); half rest sits on one (2); quarter is a zigzag (1);"
        " eighth has one flag (½); sixteenth has two (¼).",
    ),
)
NOTE_KEY_IDEA = HelpRung("key-idea", "Each shape halves the last", VALUE_KEY_IDEA)
VALUE_FORMS = (("value", 2), ("name", 1), ("ratio", 1), ("find", 1))
# The verifier's own table from beats to a name, read off the shape rather than the drawn duration code.
NAME_BY_BEATS = {4.0: "whole", 2.0: "half", 1.0: "quarter", 0.5: "eighth", 0.25: "sixteenth"}


def gen_note_values(rng: random.Random, seed: int) -> Item:
    form = _pick(rng, VALUE_FORMS)
    if form == "value":
        return _note_value(rng, seed)
    return VALUE_FORM_MAKERS[form]("note", rng, seed)


def gen_rests(rng: random.Random, seed: int) -> Item:
    form = _pick(rng, VALUE_FORMS)
    if form == "value":
        return gen_rest_length(rng, seed)
    return VALUE_FORM_MAKERS[form]("rest", rng, seed)


def _symbol(noun: str, dur: str, rng: random.Random, *, mark: bool = False) -> dict[str, Any]:
    return _note(rng.choice([2, 3, 4, 5, 6]), dur, mark=mark) if noun == "note" else _rest(dur)


def _looks(noun: str, dur: str) -> str:
    return (NOTE_LOOKS if noun == "note" else REST_LOOKS)[dur]


def _concept_of(noun: str) -> str:
    return "note-values" if noun == "note" else "rests"


def _key_idea_of(noun: str) -> HelpRung:
    return NOTE_KEY_IDEA if noun == "note" else REST_KEY_IDEA


def _read_value(event: dict[str, Any]) -> float:
    """Beats read from the drawn shape: notes by head, stem and flags; rests by their look."""
    if event["type"] == "rest":
        return readers.REST_SHAPES[REST_SHAPE[event["dur"]]]
    filled, stem, flags = NOTE_SHAPE[event["dur"]]
    return readers.beats_from_shape(filled, stem, flags, event["dots"])


def _symbols(item: Item) -> list[dict[str, Any]]:
    return [e for e in item.figure["events"] if e["type"] in ("note", "rest")]


def _value_name(noun: str, rng: random.Random, seed: int) -> Item:
    """Name the note or rest: "Half note"."""
    dur = rng.choice(ALL_DURS)
    answer = f"{DURATION_NAME[dur].capitalize()} {noun}"
    distractors = [
        (
            f"{DURATION_NAME[other].capitalize()} {noun}",
            f"{_a(DURATION_NAME[other], capital=True)} {noun} has {_looks(noun, other)}. Look again at this one."
            if noun == "note"
            else f"{_a(DURATION_NAME[other], capital=True)} rest is {_looks(noun, other)}. Look again at this one.",
        )
        for other in ALL_DURS
        if other != dur
    ]
    if noun == "note":
        walk = (
            "Look at three things: is the head hollow or filled? Is there a stem? How many flags?",
            f"This note has {_looks(noun, dur)}.",
            "Match that to whole, half, quarter, eighth or sixteenth.",
        )
    else:
        walk = (f"This rest is {_looks(noun, dur)}.", "Which length of rest has that shape?")
    return make_item(
        _concept_of(noun),
        seed,
        f"name:{dur}",
        f"What is this {noun} called?",
        _figure("treble", [_symbol(noun, dur, rng, mark=True)]),
        build_choices(rng, answer, distractors),
        [
            _key_idea_of(noun),
            HelpRung("walkthrough", "Read the shape", walk),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"This {noun} {'has' if noun == 'note' else 'is'} {_looks(noun, dur)}.",
                    f"That shape is {_a(DURATION_NAME[dur])} {noun}.",
                ),
            ),
        ],
    )


def _value_ratio(noun: str, rng: random.Random, seed: int) -> Item:
    """How many of the shorter symbol last as long as the longer one."""
    long, short = sorted(rng.sample(ALL_DURS, 2), key=beats, reverse=True)
    bl, bs = beats(long), beats(short)
    n = int(bl / bs)
    events = [_symbol(noun, long, rng, mark=True), _symbol(noun, short, rng, mark=True)]
    rng.shuffle(events)
    steps_why = "Each step halves the length. Count the steps between the two shapes again."
    distractors: list[tuple[str, str | None]] = [(str(n * 2), steps_why), (str(n // 2), steps_why)]
    if (bl - bs).is_integer() and bl - bs != n:
        distractors.append((str(int(bl - bs)), "That's the difference in beats. Ask how many of the shorter one fit."))
    distractors += [(str(k), None) for k in (2, 3, 4, 6, 8, 16, 32) if k != n]
    return make_item(
        _concept_of(noun),
        seed,
        f"ratio:{long}/{short}",
        f"How many of the shorter {noun} add up to the longer {noun}?",
        _figure("treble", events),
        build_choices(rng, str(n), distractors),
        [
            _key_idea_of(noun),
            HelpRung(
                "walkthrough",
                "Name both, then compare",
                (
                    f"Name each {noun} from its shape.",
                    "How many beats does each one last?",
                    "Divide the longer value by the shorter one.",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"The longer is {_a(DURATION_NAME[long])} {noun}: {_beats_label(bl)}.",
                    f"The shorter is {_a(DURATION_NAME[short])} {noun}: {_beats_label(bs)}.",
                    f"{format_beats(bl)} ÷ {format_beats(bs)} = {n}.",
                ),
            ),
        ],
    )


def _value_find(noun: str, rng: random.Random, seed: int) -> Item:
    """The reverse question: given a length, find the note or rest that lasts it."""
    durs = rng.sample(ALL_DURS, 4)
    dur = rng.choice(durs)
    value = beats(dur)
    answer = durs.index(dur)
    verb = "lasts" if noun == "note" else "is silent for"
    whys = [
        None if d == dur else f"That one is {_a(DURATION_NAME[d])} {noun}: {_beats_label(beats(d))}."
        for d in durs
    ]
    return make_item(
        _concept_of(noun),
        seed,
        f"find:{dur}",
        f"In 4/4 time, which {noun} {verb} {_beats_label(value)}?",
        _figure("treble", [_symbol(noun, d, rng) for d in durs]),
        _which_choices(answer, whys, noun),
        [
            _key_idea_of(noun),
            HelpRung(
                "walkthrough",
                "Length first, then shape",
                (
                    f"Which {noun} value lasts {_beats_label(value)}?",
                    f"Then look for that shape among the four {noun}s.",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"{_a(DURATION_NAME[dur], capital=True)} {noun} lasts {_beats_label(value)}"
                    f" and has {_looks(noun, dur)}."
                    if noun == "note"
                    else f"{_a(DURATION_NAME[dur], capital=True)} rest lasts {_beats_label(value)}"
                    f" and is {_looks(noun, dur)}.",
                    f"That's the {ORDINAL_WORDS[answer].lower()} {noun}.",
                ),
            ),
        ],
    )


VALUE_FORM_MAKERS = {"name": _value_name, "ratio": _value_ratio, "find": _value_find}


def _verify_value(item: Item, noun: str) -> str:
    symbols = _symbols(item)
    values = [_read_value(e) for e in symbols]
    if item.surface.startswith("name:"):
        return f"{NAME_BY_BEATS[values[0]].capitalize()} {noun}"
    if item.surface.startswith("ratio:"):
        ratio = max(values) / min(values)
        return str(int(ratio)) if ratio.is_integer() else f"{ratio:g}"
    if item.surface.startswith("find:"):
        asked = _asked(item, rf"In 4/4 time, which {noun} (?:lasts|is silent for) (.+)\?")
        if not asked:
            return "unreadable prompt"
        return _the_one([i for i, v in enumerate(values) if _beats_label(v) == asked[1]], noun)
    return _beats_label(values[0])


def verify_note_values(item: Item) -> str:
    return _verify_value(item, "note")


def verify_rests(item: Item) -> str:
    return _verify_value(item, "rest")


# ---------------------------------------------------------------- 9. dotted notes


DOTTED_KEY_IDEA = HelpRung(
    "key-idea",
    "A dot adds half",
    (
        "A dot after a note makes it half as long again.",
        "Dotted half = 2 + 1 = 3 beats. Dotted quarter = 1 + ½ = 1½.",
    ),
)
NEXT_SHORTER = {"w": "h", "h": "q", "q": "8", "8": "16"}


def gen_dotted(rng: random.Random, seed: int) -> Item:
    form = _pick(rng, (("value", 3), ("ratio", 1), ("split", 1), ("both", 1)))
    if form == "ratio":
        return _dotted_ratio(rng, seed)
    if form == "split":
        return _dotted_split(rng, seed)
    if form == "both":
        return _dotted_both(rng, seed)
    return _dotted_value(rng, seed)


def _dotted_value(rng: random.Random, seed: int) -> Item:
    """The original form: one dotted note, or a dotted note and a plain one."""
    dur = rng.choice(["h", "q", "8"])
    pair = rng.random() < 0.5
    base = beats(dur)
    dotted = beats(dur, 1)
    events = [_note(rng.choice([3, 4, 5]), dur, dots=1, mark=True)]
    if pair:
        follow = rng.choice(["q", "8", "h", "16"])
        events.append(_note(rng.choice([3, 4, 5]), follow))
        total = dotted + beats(follow)
        surface = f"dot:{dur}+{follow}"
        prompt = "How many beats do these two notes last together?"
        distractors = [
            (_beats_label(base + beats(follow)), "Don't forget the dot: it adds half the note's value."),
            (_beats_label(base * 2 + beats(follow)), "A dot adds half, not double."),
            (_beats_label(total + 0.5), None),
            (_beats_label(total + 1), None),
            (_beats_label(max(0.25, total - 1)), None),
        ]
        steps = (
            f"The first is a dotted {DURATION_NAME[dur]}: {format_beats(base)} + {format_beats(base / 2)} = "
            f"{format_beats(dotted)}.",
            f"The second is {_a(DURATION_NAME[follow])}: {format_beats(beats(follow))}.",
            f"Together: {_beats_label(total)}.",
        )
        walk = (
            f"Start with the dotted note. Without the dot it's {_a(DURATION_NAME[dur])} note.",
            "Add half of that for the dot.",
            "Then add the second note's value.",
        )
    else:
        total = dotted
        surface = f"dot:{dur}"
        prompt = "How many beats does this dotted note last?"
        distractors = [
            (_beats_label(base), "Don't forget the dot: it adds half the note's value."),
            (_beats_label(base * 2), "A dot adds half, not double."),
            (_beats_label(base + 1), "The dot adds half of this note's own value, not a beat."),
            (_beats_label(total + 0.5), None),
            (_beats_label(total + 2), None),
            (_beats_label(total + 1), None),
        ]
        steps = (
            f"Without the dot it's {_a(DURATION_NAME[dur])} note: {_beats_label(base)}.",
            f"The dot adds half of that: {format_beats(base / 2)}.",
            f"{format_beats(base)} + {format_beats(base / 2)} = {_beats_label(total)}.",
        )
        walk = (
            f"Without the dot, this is {_a(DURATION_NAME[dur])} note. How long is that?",
            "The dot adds half of that again.",
        )
    return make_item(
        "dotted-notes",
        seed,
        surface,
        prompt,
        _figure("treble", events),
        build_choices(rng, _beats_label(total), distractors),
        [
            DOTTED_KEY_IDEA,
            HelpRung("walkthrough", "Value, then half again", walk),
            HelpRung("solution", "Worked answer", steps),
        ],
    )


def _dotted_ratio(rng: random.Random, seed: int) -> Item:
    """How many of a plain shorter note last as long as a dotted note."""
    dur, unit = rng.choice([("h", "q"), ("h", "8"), ("h", "16"), ("q", "8"), ("q", "16"), ("8", "16")])
    base, dotted, size = beats(dur), beats(dur, 1), beats(unit)
    n = int(dotted / size)
    distractors: list[tuple[str, str | None]] = [
        (str(int(base / size)), "Don't forget the dot: it adds half the note's value."),
        (str(int(2 * base / size)), "A dot adds half, not double."),
        *[(str(k), None) for k in (n - 1, n + 1, n * 2) if k > 1],
    ]
    name, unit_name = DURATION_NAME[dur], DURATION_NAME[unit]
    return make_item(
        "dotted-notes",
        seed,
        f"dotratio:{dur}/{unit}",
        "How many of the plain note last as long as the dotted note?",
        _figure("treble", [_note(rng.choice([3, 4, 5]), dur, dots=1, mark=True), _note(rng.choice([3, 4, 5]), unit)]),
        build_choices(rng, str(n), distractors),
        [
            DOTTED_KEY_IDEA,
            HelpRung(
                "walkthrough",
                "Value, then half again",
                (
                    f"Without its dot, the first note is {_a(name)} note. Add half of that again for the dot.",
                    "Then work out how long the plain note is.",
                    "How many of the plain note fit into the dotted one?",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"Dotted {name}: {format_beats(base)} + {format_beats(base / 2)} = {_beats_label(dotted)}.",
                    f"The plain note is {_a(unit_name)} note: {_beats_label(size)}.",
                    f"{format_beats(dotted)} ÷ {format_beats(size)} = {n}.",
                ),
            ),
        ],
    )


def _two_notes_label(longer: str, shorter: str) -> str:
    """ "A half and a quarter": the longer value always first, so no choice repeats another reversed."""
    return f"{_a(DURATION_NAME[longer], capital=True)} and {_a(DURATION_NAME[shorter])}"


def _dotted_split(rng: random.Random, seed: int) -> Item:
    """Which two plain notes together last as long as a dotted note."""
    dur = rng.choice(["h", "q", "8"])
    total = beats(dur, 1)
    answer = _two_notes_label(dur, NEXT_SHORTER[dur])
    diagnostic: list[tuple[str, str | None]] = [
        (_two_notes_label(dur, dur), "A dot adds half the note's value, not the whole note again."),
    ]
    if NEXT_SHORTER.get(NEXT_SHORTER[dur]):
        diagnostic.append(
            (_two_notes_label(dur, NEXT_SHORTER[NEXT_SHORTER[dur]]), "The dot adds half the note's value, not a quarter.")
        )
        diagnostic.append(
            (
                _two_notes_label(NEXT_SHORTER[dur], NEXT_SHORTER[NEXT_SHORTER[dur]]),
                "Start from the note itself, without its dot. Check its head and stem.",
            )
        )
    # Every other pair is a filler, but never one that adds up to the same length.
    fillers: list[tuple[str, str | None]] = [
        (_two_notes_label(x, y), None)
        for i, x in enumerate(ALL_DURS)
        for y in ALL_DURS[i:]
        if beats(x) + beats(y) != total
    ]
    name = DURATION_NAME[dur]
    return make_item(
        "dotted-notes",
        seed,
        f"split:{dur}",
        "Which two notes together last as long as this dotted note?",
        _figure("treble", [_note(rng.choice([3, 4, 5]), dur, dots=1, mark=True)]),
        build_choices(rng, answer, [*diagnostic, *fillers]),
        [
            DOTTED_KEY_IDEA,
            HelpRung(
                "walkthrough",
                "The note, then its dot",
                (
                    f"Without the dot, this is {_a(name)} note.",
                    "The dot adds half of that. Which note lasts half as long?",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"{_a(name, capital=True)} note lasts {_beats_label(beats(dur))}.",
                    f"The dot adds {format_beats(beats(dur) / 2)}, the length of {_a(DURATION_NAME[NEXT_SHORTER[dur]])} note.",
                    f"So it's {answer[0].lower()}{answer[1:]}.",
                ),
            ),
        ],
    )


def _dotted_both(rng: random.Random, seed: int) -> Item:
    """Two dotted notes added together."""
    first, second = sorted(rng.choices(["h", "q", "8"], k=2), key=beats, reverse=True)
    a, b = beats(first, 1), beats(second, 1)
    total = a + b
    plain = beats(first) + beats(second)
    distractors: list[tuple[str, str | None]] = [
        (_beats_label(plain), "Each dot adds half of its own note's value."),
        (_beats_label(beats(first, 1) + beats(second)), "Both notes are dotted. Count the second dot too."),
        (_beats_label(beats(first) + beats(second, 1)), "Both notes are dotted. Count the first dot too."),
        (_beats_label(2 * plain), "A dot adds half, not double."),
        *[(_beats_label(total + d), None) for d in (0.5, 1, -0.5)],
    ]
    n1, n2 = DURATION_NAME[first], DURATION_NAME[second]
    return make_item(
        "dotted-notes",
        seed,
        f"dots:{first}+{second}",
        "How many beats do these two notes last together?",
        _figure(
            "treble",
            [_note(rng.choice([3, 4, 5]), first, dots=1, mark=True), _note(rng.choice([3, 4, 5]), second, dots=1, mark=True)],
        ),
        build_choices(rng, _beats_label(total), distractors),
        [
            DOTTED_KEY_IDEA,
            HelpRung(
                "walkthrough",
                "One dotted note at a time",
                (
                    f"The first is a dotted {n1}, the second a dotted {n2}.",
                    "Work out each one on its own: its value plus half again.",
                    "Then add the two.",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"Dotted {n1}: {format_beats(beats(first))} + {format_beats(beats(first) / 2)} = {format_beats(a)}.",
                    f"Dotted {n2}: {format_beats(beats(second))} + {format_beats(beats(second) / 2)} = {format_beats(b)}.",
                    f"Together: {_beats_label(total)}.",
                ),
            ),
        ],
    )


def _note_beats(note: dict[str, Any]) -> float:
    filled, stem, flags = NOTE_SHAPE[note["dur"]]
    return readers.beats_from_shape(filled, stem, flags, note["dots"])


def verify_beats_total(item: Item) -> str:
    return _beats_label(sum(_note_beats(note) for note in _notes(item)))


def verify_dotted(item: Item) -> str:
    notes = _notes(item)
    if item.surface.startswith("dotratio:"):
        dotted = next(n for n in notes if n["dots"])
        plain = next(n for n in notes if not n["dots"])
        ratio = _note_beats(dotted) / _note_beats(plain)
        return str(int(ratio)) if ratio.is_integer() else f"{ratio:g}"
    if item.surface.startswith("split:"):
        note = notes[0]
        whole = _note_beats(note)
        without_dot = _note_beats(note | {"dots": 0})
        longer, shorter = NAME_BY_BEATS[without_dot], NAME_BY_BEATS.get(whole - without_dot, "?")
        return f"{_a(longer, capital=True)} and {_a(shorter)}"
    return verify_beats_total(item)


# ---------------------------------------------------------------- 10. ties


def gen_ties(rng: random.Random, seed: int) -> Item:
    # Plain pairs from every value, or a dotted note tied to a plain one (dotted notes come first in the bed).
    dotted = _pick(rng, (("plain", 4), ("dotted", 1))) == "dotted"
    if dotted:
        first, second = rng.choice(["h", "q", "8"]), rng.choice(["h", "q", "8"])
    else:
        first, second = rng.choice(ALL_DURS), rng.choice(ALL_DURS)
    dots = int(dotted)
    pos = rng.choice([2, 3, 4, 5, 6])
    a, b = beats(first, dots), beats(second)
    total = a + b
    distractors = [
        (_beats_label(a), "A tie joins the notes: you hold the sound through both."),
        (_beats_label(b), "A tie joins the notes: you hold the sound through both."),
        *([(_beats_label(beats(first) + b), "Count the dot on the first note: it adds half its value.")] if dotted else []),
        (_beats_label(total + 1), None),
        (_beats_label(total * 2), None),
        (_beats_label(max(0.25, total - 0.5)), None),
        (_beats_label(total + 0.5), None),
        (_beats_label(total + 2), None),
    ]
    first_name = f"dotted {DURATION_NAME[first]}" if dotted else DURATION_NAME[first]
    return make_item(
        "ties",
        seed,
        # Plain pairs keep their original ids; a dotted first note is marked with a dot.
        f"tie:{first}{'.' if dotted else ''}+{second}",
        "These notes are tied. How many beats do you hold the sound?",
        _figure("treble", [_note(pos, first, dots=dots, tie=True, mark=True), _note(pos, second, mark=True)]),
        build_choices(rng, _beats_label(total), distractors),
        [
            HelpRung(
                "key-idea",
                "A tie adds the notes",
                (
                    "A curved line joining two notes of the same pitch is a tie.",
                    "Play the first note and keep holding it through the second: add their values.",
                ),
            ),
            HelpRung(
                "walkthrough",
                "Name each note, then add",
                (
                    f"The first note is {_a(first_name)} note. How many beats?",
                    f"The second is {_a(DURATION_NAME[second])} note. How many beats?",
                    "Add the two together.",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"{first_name.capitalize()} ({format_beats(a)}) + {DURATION_NAME[second]} ({format_beats(b)}).",
                    f"Hold for {_beats_label(total)}.",
                ),
            ),
        ],
    )


# ---------------------------------------------------------------- 11. time signatures

FILL_NAMES = {
    0.5: "eighth note",
    1.0: "quarter note",
    1.5: "dotted quarter note",
    2.0: "half note",
    3.0: "dotted half note",
    4.0: "whole note",
}
FILL_NOTE = {0.5: ("8", 0), 1.0: ("q", 0), 1.5: ("q", 1), 2.0: ("h", 0), 3.0: ("h", 1), 4.0: ("w", 0)}


def gen_time_signatures(rng: random.Random, seed: int) -> Item:
    top = rng.choice([2, 3, 4])
    missing = rng.choice([v for v in (0.5, 1.0, 1.5, 2.0, 3.0) if v <= top - 0.5])
    remaining = top - missing
    durs: list[str] = []
    while remaining > 0:
        options = [d for d in ("h", "q", "8") if beats(d) <= remaining]
        weights = [1 if d == "8" else 3 for d in options]
        d = rng.choices(options, weights)[0]
        durs.append(d)
        remaining -= beats(d)
    rng.shuffle(durs)
    gap_at = rng.randint(0, len(durs))
    events: list[dict[str, Any]] = [_note(rng.choice([2, 3, 4, 5, 6]), d) for d in durs]
    events.insert(gap_at, {"type": "gap"})
    figure = _figure("treble", events)
    figure["time"] = [top, 4]
    answer = FILL_NAMES[missing]
    distractors = []
    for value, name in FILL_NAMES.items():
        if value == missing:
            continue
        why = (
            f"That makes the bar too long: {top}/4 holds {top} beats."
            if value > missing
            else "The bar would still be short of beats."
        )
        distractors.append((name, why))
    distractors.sort(key=lambda o: abs(next(v for v, n in FILL_NAMES.items() if n == o[0]) - missing))
    have = [format_beats(beats(d)) for d in durs]
    return make_item(
        "time-signatures",
        seed,
        f"{top}/4:{'-'.join(sorted(durs))}",
        "Which one note fills the gap so the bar is complete?",
        figure,
        build_choices(rng, answer, distractors),
        [
            HelpRung(
                "key-idea",
                "The top number counts beats",
                (
                    "The top number says how many beats fill each bar.",
                    "A 4 on the bottom means a quarter note gets one beat.",
                ),
            ),
            HelpRung(
                "walkthrough",
                "Add up what's there",
                (
                    f"This bar must hold {top} beats.",
                    f"The notes already there are worth {' + '.join(have)}.",
                    "How many beats are missing? Which note lasts that long?",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"{' + '.join(have)} = {format_beats(top - missing)}.",
                    f"{top} − {format_beats(top - missing)} = {_beats_label(missing)}.",
                    f"{_a(answer, capital=True)} lasts {format_beats(missing)}, so it fills the bar.",
                ),
            ),
        ],
    )


def verify_time_signatures(item: Item) -> str:
    top = item.figure["time"][0]
    have = 0.0
    for note in _notes(item):
        filled, stem, flags = NOTE_SHAPE[note["dur"]]
        have += readers.beats_from_shape(filled, stem, flags, note["dots"])
    missing = top - have
    for name, (dur, dots) in ((n, FILL_NOTE[v]) for v, n in FILL_NAMES.items()):
        filled, stem, flags = NOTE_SHAPE[dur]
        if readers.beats_from_shape(filled, stem, flags, dots) == missing:
            return name
    return f"no note fills {missing}"


# ---------------------------------------------------------------- 12. intervals


def gen_intervals(rng: random.Random, seed: int) -> Item:
    clef: Clef = "treble"
    size = rng.randint(2, 8)
    low = rng.randint(-1, 9 - (size - 1))
    high = low + size - 1
    answer = ORDINAL[size]
    distractors = [
        *(
            [(ORDINAL[size - 1], "Count the bottom note as 1, not 0: both notes are included.")]
            if size > 2
            else []
        ),
        *[
            (ORDINAL[n], "Count every line and every space once.")
            for n in (size + 1, size - 2, size + 2)
            if 2 <= n <= 8
        ],
        *[(ORDINAL[n], None) for n in range(2, 9)],
    ]
    names = _letter_walk(low, high, clef)
    return make_item(
        "intervals",
        seed,
        f"{low}:{size}",
        "What's the interval between these two notes?",
        _figure(clef, [_note(low, mark=True), _note(high, mark=True)]),
        build_choices(rng, answer, distractors),
        [
            HelpRung(
                "key-idea",
                "Count letters, both ends included",
                (
                    "An interval's number counts letter names from the lower note to the upper one.",
                    "The lower note counts as 1. C up to E is C, D, E: a 3rd.",
                ),
            ),
            HelpRung(
                "walkthrough",
                "Count up from the lower note",
                (
                    f"The lower note is {names[0]}. Call it 1.",
                    "Step up one line or space at a time, counting each, until you reach the upper note.",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    " ".join(f"{n}({i + 1})" for i, n in enumerate(names)) + ".",
                    f"{size} letters: a {answer}." if size < 8 else "8 letters: an octave.",
                ),
            ),
        ],
    )


def verify_intervals(item: Item) -> str:
    a, b = sorted(n["pos"] for n in _marked(item))
    return ORDINAL[readers.interval_number(a, b, item.figure["clef"])]


# ---------------------------------------------------------------- the skill

SHEET_MUSIC = SkillSpec(
    id="read-sheet-music",
    title="Read sheet music",
    summary="Name notes on the staff, read rhythms and key signatures.",
    domain="Music",
    areas=(
        AreaSpec(
            "staff",
            "The staff",
            "Where notes sit: lines, spaces, both clefs and beyond the staff.",
            ("lines-spaces", "treble-notes", "bass-notes", "ledger-lines"),
        ),
        AreaSpec(
            "pitch",
            "Sharps and keys",
            "Signs that bend a note, the distance between notes, and keys.",
            ("accidentals", "intervals", "key-signatures"),
        ),
        AreaSpec(
            "rhythm",
            "Rhythm",
            "How long notes and silences last, and how they fill a bar.",
            ("note-values", "rests", "dotted-notes", "time-signatures", "ties"),
        ),
    ),
    concepts=(
        ConceptSpec(
            "lines-spaces",
            "Lines and spaces",
            "Find any spot on the five-line staff.",
            (),
            0,
            2,
            gen_lines_spaces,
            verify_lines_spaces,
        ),
        ConceptSpec(
            "treble-notes",
            "Treble clef notes",
            "Name notes on the treble staff.",
            ("lines-spaces",),
            1,
            0,
            gen_treble,
            verify_naming,
        ),
        ConceptSpec(
            "bass-notes",
            "Bass clef notes",
            "Name notes on the bass staff.",
            ("lines-spaces",),
            1,
            1,
            gen_bass,
            verify_naming,
        ),
        ConceptSpec(
            "note-values",
            "Note values",
            "How long whole, half, quarter and eighth notes last.",
            ("lines-spaces",),
            1,
            3,
            gen_note_values,
            verify_note_values,
        ),
        ConceptSpec(
            "ledger-lines",
            "Ledger lines",
            "Read notes above and below the staff.",
            ("treble-notes", "bass-notes"),
            2,
            1,
            gen_ledger,
            verify_naming,
        ),
        ConceptSpec(
            "accidentals",
            "Sharps, flats, naturals",
            "Name notes with a sign in front.",
            ("treble-notes",),
            2,
            2,
            gen_accidentals,
            verify_accidentals,
        ),
        ConceptSpec(
            "intervals",
            "Intervals",
            "Count the distance between two notes.",
            ("treble-notes",),
            2,
            0,
            gen_intervals,
            verify_intervals,
        ),
        ConceptSpec(
            "rests", "Rests", "Read silences of each length.", ("note-values",), 2, 3, gen_rests, verify_rests
        ),
        ConceptSpec(
            "dotted-notes",
            "Dotted notes",
            "A dot adds half the note's value.",
            ("note-values",),
            2,
            4,
            gen_dotted,
            verify_dotted,
        ),
        ConceptSpec(
            "key-signatures",
            "Key signatures",
            "Name the major key from its sharps or flats.",
            ("accidentals",),
            3,
            2,
            gen_key_signatures,
            verify_key_signatures,
        ),
        ConceptSpec(
            "time-signatures",
            "Time signatures",
            "Fill a bar with exactly the right beats.",
            ("rests", "dotted-notes"),
            3,
            3,
            gen_time_signatures,
            verify_time_signatures,
        ),
        ConceptSpec(
            "ties",
            "Ties",
            "Hold one sound across two notes.",
            ("dotted-notes",),
            3,
            4,
            gen_ties,
            verify_beats_total,
        ),
    ),
)
