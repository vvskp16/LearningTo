"""Named slips: the specific mistakes a wrong choice stands for, so a recall can aim at one.

Each diagnostic wrong choice carries a `why` written for that one problem ("That counts from the top...").
A slip groups the `why`s that come from the same mistake across problems, and words it once for the
learner. A recall nudge names the learner's last slip, and the check it starts prefers a problem that
offers the same trap among its choices (design-system "Recall targets the misconception", 2026-12-22).

Slips are matched from the `why` text, so items served before this module existed are read the same way.
`tests/test_content.py` generates many problems for every concept and fails if a `why` matches no slip:
add a pattern here when a generator gains a new kind of feedback.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from .items import Item

STAFF = ("treble-notes", "bass-notes", "ledger-lines")
LENGTHS = ("note-values", "rests")


@dataclass(frozen=True)
class Slip:
    id: str
    concepts: tuple[str, ...]
    pattern: re.Pattern[str]
    # What the learner did, as the end of "Last time you ...". Plain words, no answer to any problem.
    did: str
    # The rule that corrects it, one sentence.
    rule: str


def _slip(id: str, concepts: tuple[str, ...], pattern: str, did: str, rule: str) -> Slip:
    return Slip(id, concepts, re.compile(pattern), did, rule)


SLIPS: tuple[Slip, ...] = (
    # Lines and spaces
    _slip("count-from-top", ("lines-spaces",), r"(?i)counts? from the top|counted from the top",
          "counted the lines and spaces from the top",
          "Lines and spaces are numbered from the bottom."),
    _slip("skip-a-place", ("lines-spaces",), r"One step off|That note is (on|in) .*from the bottom",
          "skipped a line or space while counting",
          "Each line and each space is one step: count every one."),
    _slip("step-two-places", ("lines-spaces",), r"One step goes from a line to the next space",
          "moved two places for one step",
          "One step goes from a line to the next space, or a space to the next line."),
    _slip("step-wrong-way", ("lines-spaces",), r"That's where this note is|one step the other way",
          "stepped the wrong way, or stayed put",
          "Check which way the question asks you to move before you step."),
    # Naming notes on the staff
    _slip("other-clef", STAFF, r"in (bass|treble) clef\. Check which clef is drawn",
          "read the note as if it were in the other clef",
          "Check which clef is drawn before you name a note."),
    _slip("letter-off", STAFF, r"One letter off|next line or space over|Check the (first|second) note|"
          r"That note is .*Use the clef's lines and spaces",
          "landed a letter or two away from the note",
          "Step one line or space at a time, one letter per step."),
    _slip("lost-off-staff", ("ledger-lines",), r"Off the staff, step from the nearest edge line",
          "lost count off the staff",
          "Off the staff, start from the nearest edge line and step one letter per line and space."),
    _slip("read-right-to-left", STAFF, r"Read left to right",
          "read the two notes in the wrong order",
          "Read left to right: the note drawn first comes first."),
    # Note and rest lengths
    _slip("halving-steps", LENGTHS, r"Each step halves the length",
          "miscounted the halving steps between two lengths",
          "Each step down halves the length: whole, half, quarter, eighth, sixteenth."),
    _slip("difference-not-fit", LENGTHS, r"That's the difference in beats",
          "subtracted the beats instead of asking how many fit",
          "Ask how many of the shorter one fit into the longer one."),
    _slip("note-shape-mixup", ("note-values",), r"Look again at the head, stem and flags|Look again at this one|"
          r"That one is an? \w+ note",
          "mixed up two note shapes",
          "Read the head, the stem and the flags: each one changes the length."),
    _slip("rest-shape-mixup", ("rests",), r"Look again at the shape|Look again at this one|That one is an? \w+ rest",
          "mixed up two rest shapes",
          "A whole rest hangs below a line, a half rest sits on one, a quarter rest zigzags, and flags mark eighths and sixteenths."),
    # Accidentals
    _slip("note-before-sign", ("accidentals",), r"Read the note's line or space first",
          "named the wrong note under the sign",
          "Name the note from its line or space first, then add the sign."),
    _slip("sign-shape", ("accidentals",), r"Check the sign's shape",
          "mixed up sharp, flat and natural",
          "♯ raises, ♭ lowers and ♮ cancels: read the sign's shape."),
    _slip("sign-left-out", ("accidentals",), r"The sign before the note is part of its name",
          "left the sign out of the note's name",
          "The sign before a note is part of its name."),
    # Intervals
    _slip("miscount-steps", ("intervals",), r"Count every line and every space once",
          "miscounted the lines and spaces between the notes",
          "Count every line and every space once, from one note to the other."),
    _slip("left-out-bottom-note", ("intervals",), r"Count the bottom note as",
          "left out the bottom note when counting",
          "Count both notes: the bottom note is number 1."),
    # Dotted notes and ties
    _slip("dot-doubles", ("dotted-notes",), r"not double|not the whole note again",
          "doubled the note for its dot",
          "A dot adds half the note's value, not the whole note again."),
    _slip("dot-forgotten", ("dotted-notes", "ties"), r"Don't forget the dot|dot too|Count the dot on the first note",
          "left a dot out of the count",
          "Every dot adds half of its own note's value."),
    _slip("dot-fixed-amount", ("dotted-notes",), r"not a beat|not a quarter|Each dot adds half of its own",
          "added a fixed amount for the dot",
          "A dot adds half of that note's own value, so its size depends on the note."),
    _slip("dot-wrong-base", ("dotted-notes",), r"Start from the note itself, without its dot",
          "started from the wrong note length",
          "Name the note without its dot first, then add half of it."),
    _slip("tie-two-sounds", ("ties",), r"A tie joins the notes",
          "counted tied notes as separate sounds",
          "A tie joins two notes into one held sound: add their lengths."),
    # Key signatures
    _slip("miscount-signs", ("key-signatures",), r"Count the signs again",
          "miscounted the sharps or flats",
          "Count the signs one by one before you name the key."),
    _slip("other-key-signature", ("key-signatures",), r"That signature belongs to",
          "picked the signature of a different key",
          "Say the sharps or flats in order and stop at the key you want."),
    _slip("sharps-flats-mixup", ("key-signatures",), r"Same number of signs, but these are",
          "mixed up sharps and flats",
          "Check the signs' shape, ♯ or ♭, before you count them."),
    _slip("key-is-last-sharp", ("key-signatures",), r"That's the last sharp itself",
          "named the key after the last sharp",
          "With sharps, the key is a half step above the last sharp."),
    _slip("key-is-last-flat", ("key-signatures",), r"That's the last flat",
          "named the key after the last flat",
          "With flats, the key is the second-to-last flat."),
    # Time signatures
    _slip("bar-overfilled", ("time-signatures",), r"That makes the bar too long",
          "overfilled the bar",
          "The time signature's top number says how many beats fit in a bar: no more."),
    _slip("bar-short", ("time-signatures",), r"still be short of beats",
          "left the bar short of beats",
          "Add up every note and rest until the bar holds exactly the beats it should."),
    # Mental addition
    _slip("ones-sum", ("add-two-digit-numbers",), r"Check the sum of the ones digits",
          "added the ones digits wrong",
          "Add the ones first and check that sum before you move to the tens."),
    _slip("extra-ten", ("add-two-digit-numbers",), r"added an extra one",
          "carried a ten that wasn't there",
          "Carry a ten only when the ones add up to 10 or more."),
    _slip("missed-carry", ("add-two-digit-numbers",), r"Check whether you carried a ten",
          "forgot to carry a ten from the ones",
          "When the ones add up to 10 or more, carry one ten into the tens."),
)

BY_ID: dict[str, Slip] = {s.id: s for s in SLIPS}


def slip_for(concept_id: str, why: str | None) -> Slip | None:
    """The named slip a wrong choice's feedback stands for, or None for a plain filler choice."""
    if not why:
        return None
    return next((s for s in SLIPS if concept_id in s.concepts and s.pattern.search(why)), None)


def offers(item: Item, slip_id: str) -> bool:
    """Whether this problem has a wrong choice that sets the same trap."""
    return any(
        c.id != item.answer_id and (s := slip_for(item.concept_id, c.why)) is not None and s.id == slip_id
        for c in item.choices
    )
