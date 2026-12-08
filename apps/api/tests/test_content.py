"""Every generator's answer key must survive an independent second reading."""

import random

import pytest

from learningto_api.content.catalog import SKILLS
from learningto_api.content.items import generate_verified
from learningto_api.content.theory import readers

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
    assert len(surfaces) >= 5, "checks need unseen siblings"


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
