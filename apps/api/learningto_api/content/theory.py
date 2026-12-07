"""Music theory used by the sheet-music generators.

Every generator computes its answer one way and a verifier recomputes it a
different way (see `readers`). An item is served only if both agree, so a
problem never reaches a learner with a wrong answer key.

Pitch is a diatonic step number: d = octave * 7 + letter index (C = 0).
  E4 = 30 is the treble clef's bottom line; G2 = 18 is the bass clef's.
A staff position counts steps up from the bottom line: 0 = bottom line,
1 = first space, 8 = top line. Below 0 and above 8 need ledger lines.
"""

from __future__ import annotations

from typing import Literal

Clef = Literal["treble", "bass"]
Accidental = Literal["sharp", "flat", "natural"]

LETTERS = "CDEFGAB"
BOTTOM_LINE: dict[Clef, int] = {"treble": 30, "bass": 18}  # E4, G2
NATURAL_PC = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
ACC_SYMBOL: dict[Accidental, str] = {"sharp": "♯", "flat": "♭", "natural": "♮"}
ACC_SHIFT: dict[Accidental, int] = {"sharp": 1, "flat": -1, "natural": 0}

SHARP_ORDER = "FCGDAEB"
FLAT_ORDER = "BEADGCF"
# Staff positions of key-signature accidentals in treble clef; bass is two lower.
SHARP_POS_TREBLE = (8, 5, 9, 6, 3, 7, 4)
FLAT_POS_TREBLE = (4, 7, 3, 6, 2, 5, 1)
MAJOR_BY_SHARPS = ("C", "G", "D", "A", "E", "B", "F♯", "C♯")
MAJOR_BY_FLATS = ("C", "F", "B♭", "E♭", "A♭", "D♭", "G♭", "C♭")

ORDINAL = {1: "unison", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th", 6: "6th", 7: "7th", 8: "octave"}


def letter(d: int) -> str:
    return LETTERS[d % 7]


def pitch_name(d: int) -> str:
    return f"{letter(d)}{d // 7}"


def staff_pos(d: int, clef: Clef) -> int:
    return d - BOTTOM_LINE[clef]


def pitch_at(pos: int, clef: Clef) -> int:
    return BOTTOM_LINE[clef] + pos


def ledger_count(pos: int) -> int:
    """Ledger lines a note needs: lines below the staff are -2, -4…; above 10, 12…"""
    if pos <= -2:
        return (-pos) // 2
    if pos >= 10:
        return (pos - 8) // 2
    return 0


def key_signature_positions(count: int, kind: Literal["sharp", "flat"], clef: Clef) -> list[int]:
    base = SHARP_POS_TREBLE if kind == "sharp" else FLAT_POS_TREBLE
    shift = 0 if clef == "treble" else -2
    return [p + shift for p in base[:count]]


def major_key(count: int, kind: Literal["sharp", "flat"]) -> str:
    return (MAJOR_BY_SHARPS if kind == "sharp" else MAJOR_BY_FLATS)[count]


# ---- Note and rest values, in quarter-note beats
DURATION_BEATS = {"w": 4.0, "h": 2.0, "q": 1.0, "8": 0.5, "16": 0.25}
DURATION_NAME = {"w": "whole", "h": "half", "q": "quarter", "8": "eighth", "16": "sixteenth"}


def beats(dur: str, dots: int = 0) -> float:
    base = DURATION_BEATS[dur]
    total, add = base, base
    for _ in range(dots):
        add /= 2
        total += add
    return total


def format_beats(value: float) -> str:
    whole = int(value)
    frac = value - whole
    fractions = {0.0: "", 0.25: "¼", 0.5: "½", 0.75: "¾"}
    if round(frac, 4) not in fractions:
        return f"{value:g}"
    frac_text = fractions[round(frac, 4)]
    if whole == 0:
        return frac_text or "0"
    return f"{whole}{frac_text}"


class readers:
    """Second, independent ways to read the same notation, used only to verify."""

    LINES = {"treble": "EGBDF", "bass": "GBDFA"}
    SPACES = {"treble": "FACE", "bass": "ACEG"}

    @staticmethod
    def letter_on_staff(pos: int, clef: Clef) -> str:
        """Read a letter from the mnemonics, stepping off the staff when needed."""
        if 0 <= pos <= 8:
            table = readers.LINES[clef] if pos % 2 == 0 else readers.SPACES[clef]
            return table[pos // 2]
        anchor = 0 if pos < 0 else 8
        name = readers.letter_on_staff(anchor, clef)
        step = -1 if pos < 0 else 1
        for _ in range(abs(pos - anchor)):
            name = readers.step_letter(name, step)
        return name

    @staticmethod
    def step_letter(name: str, step: int) -> str:
        order = "ABCDEFG"
        return order[(order.index(name) + step) % 7]

    @staticmethod
    def line_or_space(pos: int) -> str:
        """Walk up from the bottom line, alternating line, space, line…"""
        kind, number = "line", 1
        for _ in range(pos):
            if kind == "line":
                kind = "space"
            else:
                kind, number = "line", number + 1
        return f"{kind} {number}"

    @staticmethod
    def interval_number(low_pos: int, high_pos: int, clef: Clef) -> int:
        """Count letter names from the lower note to the upper one, both included."""
        name = readers.letter_on_staff(low_pos, clef)
        target = readers.letter_on_staff(high_pos, clef)
        count, pos = 1, low_pos
        while pos < high_pos:
            name = readers.step_letter(name, 1)
            pos += 1
            count += 1
        if name != target:
            raise ValueError("letter walk did not land on the upper note")
        return count

    @staticmethod
    def major_key_from_signature(count: int, kind: Literal["sharp", "flat"]) -> str:
        """Last sharp up a half step; or the second-to-last flat (one flat is F)."""
        if count == 0:
            return "C"
        if kind == "flat":
            if count == 1:
                return "F"
            return FLAT_ORDER[count - 2] + "♭"
        last = SHARP_ORDER[count - 1]
        pc = (NATURAL_PC[last] + 1 + 1) % 12  # the sharp, then a half step up
        tonic_letter = readers.step_letter(last, 1)
        shift = (pc - NATURAL_PC[tonic_letter]) % 12
        return tonic_letter + {0: "", 1: "♯"}[shift]

    @staticmethod
    def beats_from_shape(filled: bool, stem: bool, flags: int, dots: int = 0) -> float:
        """Each feature halves the value: stem, filled head, then each flag."""
        halvings = int(stem) + int(filled) + flags
        base = 4 / (2**halvings)
        return base * (2 - 0.5**dots)

    REST_SHAPES = {"hangs": 4.0, "sits": 2.0, "zigzag": 1.0, "one-flag": 0.5, "two-flags": 0.25}
