"""Every generator's answer key must survive an independent second reading."""

import random
import re

import pytest

from learningto_api.content.catalog import SKILLS
from learningto_api.content.items import MIN_SURFACES, generate_verified
from learningto_api.content.theory import DURATION_BEATS, DURATION_NAME, readers

CONCEPTS = [c for s in SKILLS.values() for c in s.concepts]


@pytest.mark.parametrize("spec", CONCEPTS, ids=lambda c: c.id)
def test_two_thousand_items_verify(spec):
    surfaces = set()
    for seed in range(2000):
        item = generate_verified(spec, seed)
        labels = [c.label for c in item.choices]
        assert len(labels) == 4 and len(set(labels)) == 4
        assert item.answer.why is None
        assert [r.kind for r in item.help] == ["key-idea", "walkthrough", "solution"]
        # The key idea states the general rule; the walkthrough is specific to this
        # problem and must stop short of the answer.
        early = " ".join(item.help[1].steps)
        if len(item.answer.label) > 3:
            assert item.answer.label not in early, (spec.id, seed, item.answer.label)
        surfaces.add(item.surface)
    # A check needs a problem the learner has not seen; a tiny bank is used up after a few practices.
    assert len(surfaces) >= MIN_SURFACES, f"{spec.id}: {len(surfaces)} surfaces, checks need unseen siblings"


@pytest.mark.parametrize("spec", CONCEPTS, ids=lambda c: c.id)
def test_items_are_pure_functions_of_seed(spec):
    seed = random.Random(1).randrange(2**31)
    assert generate_verified(spec, seed) == generate_verified(spec, seed)


def test_public_view_hides_the_key():
    spec = SKILLS["read-sheet-music"].by_id["treble-notes"]
    public = generate_verified(spec, 3).public()
    assert "answer_id" not in public and "help" not in public
    assert all(set(c) == {"id", "label"} for c in public["choices"])


@pytest.mark.parametrize(
    ("pos", "clef", "name"),
    [
        (0, "treble", "E"),
        (8, "treble", "F"),
        (-2, "treble", "C"),
        (-1, "treble", "D"),
        (0, "bass", "G"),
        (10, "bass", "C"),
        (10, "treble", "A"),
        (12, "treble", "C"),
        (-4, "bass", "C"),
    ],
)
def test_reader_knows_landmarks(pos, clef, name):
    assert readers.letter_on_staff(pos, clef) == name


@pytest.mark.parametrize(
    ("count", "kind", "key"),
    [
        (0, "sharp", "C"),
        (1, "sharp", "G"),
        (4, "sharp", "E"),
        (6, "sharp", "F♯"),
        (7, "sharp", "C♯"),
        (1, "flat", "F"),
        (2, "flat", "B♭"),
        (3, "flat", "E♭"),
        (6, "flat", "G♭"),
        (7, "flat", "C♭"),
    ],
)
def test_reader_knows_key_signatures(count, kind, key):
    assert readers.major_key_from_signature(count, kind) == key


def test_prerequisites_form_a_dag():
    for skill in SKILLS.values():
        seen: set[str] = set()
        for c in sorted(skill.concepts, key=lambda c: c.col):
            assert all(p in seen for p in c.prerequisites), c.id
            seen.add(c.id)


def test_a_skill_without_areas_is_one_area():
    from learningto_api.content.items import SkillSpec

    spec = SKILLS["read-sheet-music"]
    bare = SkillSpec("x", "X", "One area.", spec.concepts)
    assert [a.id for a in bare.areas] == ["x"]
    assert set(bare.areas[0].concepts) == {c.id for c in spec.concepts}


def test_areas_must_hold_every_concept_once():
    from learningto_api.content.items import AreaSpec, SkillSpec

    spec = SKILLS["read-sheet-music"]
    with pytest.raises(ValueError, match="exactly one area"):
        SkillSpec("x", "X", "Gap.", spec.concepts, areas=(AreaSpec("a", "A", "", (spec.concepts[0].id,)),))


def test_no_choice_set_offers_two_spellings_of_one_answer():
    from learningto_api.content.items import same_note

    for spec in CONCEPTS:
        for seed in range(2000):
            item = generate_verified(spec, seed)
            names = [same_note(c.label) for c in item.choices]
            assert len(set(names)) == len(names), (spec.id, seed, [c.label for c in item.choices])


def test_a_natural_is_never_offered_beside_its_plain_letter():
    spec = SKILLS["read-sheet-music"].by_id["accidentals"]
    naturals = 0
    for seed in range(500):
        item = generate_verified(spec, seed)
        if item.answer.label.endswith("♮"):
            naturals += 1
            assert item.answer.label[:-1] not in {c.label for c in item.choices}
    assert naturals > 50


def test_an_empty_key_signature_is_one_surface():
    spec = SKILLS["read-sheet-music"].by_id["key-signatures"]
    items = [generate_verified(spec, s) for s in range(2000)]
    empty = {i.surface for i in items if i.figure_kind == "staff" and i.figure["key"]["count"] == 0}
    assert empty == {"none0"}


def test_less_than_a_beat_reads_singular():
    labels = {
        c.label
        for cid in ("note-values", "rests")
        for seed in range(300)
        for c in generate_verified(SKILLS["read-sheet-music"].by_id[cid], seed).choices
    }
    assert {"½ beat", "¼ beat", "1 beat", "2 beats", "4 beats"} <= labels
    assert not {"½ beats", "¼ beats"} & labels


def test_an_item_accepts_an_equivalent_spelling_of_its_key():
    from learningto_api.content.items import Choice, Item

    item = Item(
        "accidentals", 1, "0:natural", "Name this note, sign included.", {},
        (Choice("a", "G♮"), Choice("b", "G"), Choice("c", "G♯"), Choice("d", "A♮")), "a", (),
    )
    assert item.accepts("a") and item.accepts("b")
    assert not item.accepts("c") and not item.accepts("d") and not item.accepts("z")


def test_duration_names_take_the_right_article():
    text = " ".join(
        step
        for cid in ("note-values", "rests", "dotted-notes", "ties")
        for seed in range(300)
        for item in [generate_verified(SKILLS["read-sheet-music"].by_id[cid], seed)]
        for step in [*(s for r in item.help for s in r.steps), *(c.why or "" for c in item.choices)]
    )
    assert "an eighth" in text.lower() and "a half" in text.lower()
    assert "a eighth" not in text.lower()


# ---- the expanded banks: new forms add surfaces, never change old ones

DURS = ("w", "h", "q", "8", "16")
# Every surface id each concept could produce before the banks were expanded, with the prompt it meant.
# Stored history refers to these ids, so each must still name the same question.
LEGACY = {
    "lines-spaces": ({f"pos{p}" for p in range(9)}, "Where is the marked note? Count from the bottom."),
    "treble-notes": ({f"treble:{p}" for p in range(-1, 10)}, "Name the marked note."),
    "bass-notes": ({f"bass:{p}" for p in range(-1, 10)}, "Name the marked note."),
    "ledger-lines": (
        {f"{c}:{p}" for c in ("treble", "bass") for p in (-2, -3, -4, -5, -6, 10, 11, 12, 13, 14)},
        "Name the marked note.",
    ),
    "note-values": ({f"note:{d}" for d in DURS}, "In 4/4 time, how many beats does this note last?"),
    "rests": ({f"rest:{d}" for d in DURS}, "In 4/4 time, how many beats is this rest silent?"),
    "dotted-notes": (
        {f"dot:{d}" for d in ("h", "q", "8")}
        | {f"dot:{d}+{f}" for d in ("h", "q", "8") for f in ("q", "8", "h")},
        None,
    ),
    "key-signatures": (
        {"none0"} | {f"{k}{n}" for k in ("sharp", "flat") for n in range(1, 8)},
        "Which major key has this key signature?",
    ),
    "ties": (
        {f"tie:{a}+{b}" for a in ("w", "h", "q", "8") for b in ("h", "q", "8")},
        "These notes are tied. How many beats do you hold the sound?",
    ),
}


@pytest.mark.parametrize("cid", sorted(LEGACY))
def test_original_surface_ids_keep_their_meaning(cid):
    spec = next(c for c in CONCEPTS if c.id == cid)
    legacy, prompt = LEGACY[cid]
    found: set[str] = set()
    for seed in range(3000):
        item = generate_verified(spec, seed)
        if item.surface in legacy:
            found.add(item.surface)
            if prompt:
                assert item.prompt == prompt, (cid, item.surface, item.prompt)
        else:
            # A new form never reuses an old id, so an old record is never read as a new question.
            assert ":" in item.surface and item.surface.split(":")[0] not in {"pos", "none0"}, item.surface
    assert found == legacy, legacy - found


def _beats_of(label: str) -> float | None:
    m = re.fullmatch(r"(\d*)([¼½¾]?) beats?", label)
    if not m:
        return None
    return (int(m[1]) if m[1] else 0) + {"": 0, "¼": 0.25, "½": 0.5, "¾": 0.75}[m[2]]


BEATS_BY_NAME = {name: DURATION_BEATS[d] for d, name in DURATION_NAME.items()}


def _meaning(label: str) -> object:
    """What a label claims, so two spellings of one answer compare equal."""
    if (value := _beats_of(label)) is not None:
        return ("beats", value)
    if m := re.fullmatch(r"An? (\w+) and an? (\w+)", label):
        return ("beats", BEATS_BY_NAME[m[1]] + BEATS_BY_NAME[m[2]])
    if m := re.fullmatch(r"([A-G]) then ([A-G])", label):
        return ("notes", m[1], m[2])
    return ("label", label)


def test_no_choice_set_offers_two_equivalent_answers():
    for spec in CONCEPTS:
        for seed in range(2000):
            item = generate_verified(spec, seed)
            meanings = [_meaning(c.label) for c in item.choices]
            assert len(set(meanings)) == len(meanings), (spec.id, seed, [c.label for c in item.choices])


def test_pointing_choices_follow_the_drawing_order():
    for spec in CONCEPTS:
        noun = "rest" if spec.id == "rests" else "note"
        for seed in range(1000):
            item = generate_verified(spec, seed)
            if item.surface.startswith("find:"):
                words = ("First", "Second", "Third", "Fourth")
                assert [c.label for c in item.choices] == [f"{w} {noun}" for w in words]
                assert [c.id for c in item.choices] == ["a", "b", "c", "d"]
                assert len(item.figure["events"]) == 4


WRONG_GRAMMAR = [
    r"\b(?:1|¼|½|¾) beats\b",  # one beat or less is singular
    r"\b1 (?:sharps|flats)\b",
    r"\b[2-7] (?:sharp|flat)\b(?! major)",
    r"\b[Aa] (?:eighth|octave|unison)\b",
    r"\ba [aeiou]",  # lowercase only: a capital A may be the note A
    r"\b[Aa]n (?:half|quarter|whole|sixteenth)\b",
    r"\s{2,}",
]


def test_every_text_reads_grammatically():
    for spec in CONCEPTS:
        for seed in range(1000):
            item = generate_verified(spec, seed)
            texts = [item.prompt, *(c.label for c in item.choices), *(c.why or "" for c in item.choices)]
            texts += [s for r in item.help for s in r.steps]
            for text in texts:
                assert text == text.strip(), (spec.id, seed, text)
                for bad in WRONG_GRAMMAR:
                    assert not re.search(bad, text), (spec.id, seed, bad, text)
            assert all(c.label for c in item.choices)


@pytest.mark.parametrize(
    ("cid", "prefixes"),
    [
        ("lines-spaces", {"pos", "find", "up", "down"}),
        ("treble-notes", {"treble", "find", "pair"}),
        ("note-values", {"note", "name", "ratio", "find"}),
        ("rests", {"rest", "name", "ratio", "find"}),
        ("dotted-notes", {"dot", "dotratio", "split", "dots"}),
        ("key-signatures", {"sharp", "flat", "none0", "sig"}),
    ],
)
def test_each_concept_mixes_its_forms(cid, prefixes):
    spec = next(c for c in CONCEPTS if c.id == cid)
    seen = {re.match(r"[a-z]+\d?", generate_verified(spec, seed).surface)[0] for seed in range(500)}
    seen = {"sharp" if s.startswith("sharp") else "flat" if s.startswith("flat") else s for s in seen}
    seen = {s.rstrip("0123456789") if s != "none0" else s for s in seen}
    assert seen == prefixes


def test_a_dotted_split_never_offers_another_pair_of_the_same_length():
    spec = SKILLS["read-sheet-music"].by_id["dotted-notes"]
    splits = 0
    for seed in range(2000):
        item = generate_verified(spec, seed)
        if item.surface.startswith("split:"):
            splits += 1
            totals = [_meaning(c.label) for c in item.choices]
            assert totals.count(_meaning(item.answer.label)) == 1
    assert splits > 100


def test_a_major_key_is_asked_from_a_text_figure():
    spec = SKILLS["read-sheet-music"].by_id["key-signatures"]
    items = [generate_verified(spec, s) for s in range(1000)]
    written = [i for i in items if i.surface.startswith("sig:")]
    assert written and all(i.figure_kind == "text" and i.figure["text"].endswith(" major") for i in written)
    labels = {i.answer.label for i in written}
    assert {"No sharps or flats", "1 sharp", "1 flat", "2 sharps", "7 flats"} <= labels
    assert {i.surface for i in written if i.answer.label == "No sharps or flats"} == {"sig:none0"}
