"""Every skill the product can grow. Each needs code-verified generators."""

from __future__ import annotations

from .arithmetic import MENTAL_ADDITION
from .items import ConceptSpec, SkillSpec
from .sheet_music import SHEET_MUSIC

SKILLS: dict[str, SkillSpec] = {s.id: s for s in (SHEET_MUSIC, MENTAL_ADDITION)}


def get_skill(skill_id: str) -> SkillSpec | None:
    return SKILLS.get(skill_id)


def find_concept(concept_id: str) -> tuple[SkillSpec, ConceptSpec] | None:
    for skill in SKILLS.values():
        if concept_id in skill.by_id:
            return skill, skill.by_id[concept_id]
    return None
