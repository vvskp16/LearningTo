"""Pilot skill: Read sheet music.

Twelve concepts, each with a generator that writes fresh problems from a seed
and a verifier that re-reads the drawn figure a second way. Problems are pure
functions of (concept, seed), so any served problem can be rebuilt exactly.
"""

from __future__ import annotations

import random
from typing import Any

from .items import AreaSpec, ConceptSpec, HelpRung, Item, SkillSpec, build_choices, make_item, same_note
from .theory import (
    ACC_SYMBOL,
    DURATION_NAME,
    ORDINAL,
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


# ---------------------------------------------------------------- 1. lines and spaces


def gen_lines_spaces(rng: random.Random, seed: int) -> Item:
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
            HelpRung(
                "key-idea",
                "Five lines, four spaces",
                (
                    "The staff has five lines with four spaces between them.",
                    "Count from the bottom: the lowest line is line 1, the space just above it is space 1.",
                ),
            ),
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


def verify_lines_spaces(item: Item) -> str:
    return readers.line_or_space(_marked(item)[0]["pos"]).capitalize()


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


def gen_treble(rng: random.Random, seed: int) -> Item:
    return _naming_item("treble-notes", "treble", rng.randint(-1, 9), rng, seed, _clef_key_idea("treble"))


def gen_bass(rng: random.Random, seed: int) -> Item:
    return _naming_item("bass-notes", "bass", rng.randint(-1, 9), rng, seed, _clef_key_idea("bass"))


def verify_naming(item: Item) -> str:
    return readers.letter_on_staff(_marked(item)[0]["pos"], item.figure["clef"])


# ---------------------------------------------------------------- 4. ledger lines


def gen_ledger(rng: random.Random, seed: int) -> Item:
    clef: Clef = rng.choice(["treble", "bass"])
    pos = rng.choice([-2, -3, -4, -5, -6, 10, 11, 12, 13, 14])
    key_idea = HelpRung(
        "key-idea",
        "Ledger lines extend the staff",
        (
            "Short ledger lines carry the staff up or down past its edges.",
            "Keep counting the same way: line, space, line, one letter per step.",
            "Middle C sits on the first ledger line below treble clef, and the first above bass clef.",
        ),
    )
    item = _naming_item("ledger-lines", clef, pos, rng, seed, key_idea)
    return item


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


def verify_key_signatures(item: Item) -> str:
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


def gen_note_values(rng: random.Random, seed: int) -> Item:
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


def verify_note_values(item: Item) -> str:
    note = _notes(item)[0]
    filled, stem, flags = NOTE_SHAPE[note["dur"]]
    return _beats_label(readers.beats_from_shape(filled, stem, flags, note["dots"]))


def gen_rests(rng: random.Random, seed: int) -> Item:
    dur = rng.choice(ALL_DURS)
    value = beats(dur)
    looks = {
        "w": "a small block hanging below the fourth line",
        "h": "a small block sitting on the middle line",
        "q": "a zigzag",
        "8": "a slash with one flag",
        "16": "a slash with two flags",
    }
    return make_item(
        "rests",
        seed,
        f"rest:{dur}",
        "In 4/4 time, how many beats is this rest silent?",
        _figure("treble", [_rest(dur)]),
        build_choices(rng, _beats_label(value), _value_distractors(dur, "rest")),
        [
            HelpRung(
                "key-idea",
                "Rests match notes",
                (
                    "Each note has a rest of the same length: silence instead of sound.",
                    "Whole rest hangs below a line (4 beats); half rest sits on one (2); quarter is a zigzag (1);"
                    " eighth has one flag (½); sixteenth has two (¼).",
                ),
            ),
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


def verify_rests(item: Item) -> str:
    rest = next(e for e in item.figure["events"] if e["type"] == "rest")
    return _beats_label(readers.REST_SHAPES[REST_SHAPE[rest["dur"]]])


# ---------------------------------------------------------------- 9. dotted notes


def gen_dotted(rng: random.Random, seed: int) -> Item:
    dur = rng.choice(["h", "q", "8"])
    pair = rng.random() < 0.5
    base = beats(dur)
    dotted = beats(dur, 1)
    events = [_note(rng.choice([3, 4, 5]), dur, dots=1, mark=True)]
    if pair:
        follow = rng.choice(["q", "8", "h"])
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
            HelpRung(
                "key-idea",
                "A dot adds half",
                (
                    "A dot after a note makes it half as long again.",
                    "Dotted half = 2 + 1 = 3 beats. Dotted quarter = 1 + ½ = 1½.",
                ),
            ),
            HelpRung("walkthrough", "Value, then half again", walk),
            HelpRung("solution", "Worked answer", steps),
        ],
    )


def verify_beats_total(item: Item) -> str:
    total = 0.0
    for note in _notes(item):
        filled, stem, flags = NOTE_SHAPE[note["dur"]]
        total += readers.beats_from_shape(filled, stem, flags, note["dots"])
    return _beats_label(total)


# ---------------------------------------------------------------- 10. ties


def gen_ties(rng: random.Random, seed: int) -> Item:
    first = rng.choice(["w", "h", "q", "8"])
    second = rng.choice(["h", "q", "8"])
    pos = rng.choice([2, 3, 4, 5, 6])
    a, b = beats(first), beats(second)
    total = a + b
    distractors = [
        (_beats_label(a), "A tie joins the notes: you hold the sound through both."),
        (_beats_label(b), "A tie joins the notes: you hold the sound through both."),
        (_beats_label(total + 1), None),
        (_beats_label(total * 2), None),
        (_beats_label(max(0.25, total - 0.5)), None),
        (_beats_label(total + 0.5), None),
        (_beats_label(total + 2), None),
    ]
    return make_item(
        "ties",
        seed,
        f"tie:{first}+{second}",
        "These notes are tied. How many beats do you hold the sound?",
        _figure("treble", [_note(pos, first, tie=True, mark=True), _note(pos, second, mark=True)]),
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
                    f"The first note is {_a(DURATION_NAME[first])} note. How many beats?",
                    f"The second is {_a(DURATION_NAME[second])} note. How many beats?",
                    "Add the two together.",
                ),
            ),
            HelpRung(
                "solution",
                "Worked answer",
                (
                    f"{DURATION_NAME[first].capitalize()} ({format_beats(a)}) + {DURATION_NAME[second]} ({format_beats(b)}).",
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
                    f"A {answer} lasts {format_beats(missing)}, so it fills the bar.",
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
            verify_beats_total,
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
