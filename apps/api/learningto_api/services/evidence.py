"""A read-only audit of one learner's evidence record, for the pilot's study analysis.

Roadmap stage 4: "An evidence record can be audited from what the learner saw, did, and was shown."
Each closed check is listed with what was served, when, the exposure its gap was measured from, the
answer given and whether it counts toward a growth stage. Nothing here writes: no attempt, no
exposure, no schedule change.

`counts_for_stage` mirrors the qualifying-pass rule in apps/web/lib/plant/lifecycle.ts
(`qualifyingPasses` and `gapDaysFor`): a check answered alone, on a problem that was not marked
seen-before (`fresh` is not False), a day or more after the last relevant exposure. When an
attempt carries no `gap_days`, the time since the previous attempt of any kind stands in, as it
does on the web. Keep the two in sync: a change to either rule must change both.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..content.catalog import SKILLS, find_concept
from ..models import Attempt, Learner, Memory, ServedItem
from .loop import DONT_KNOW, last_exposure

# Mirrors MIN_CHECK_GAP_DAYS in apps/web/lib/plant/lifecycle.ts.
MIN_CHECK_GAP_DAYS = 1.0


def _days(delta: timedelta) -> float:
    return delta.total_seconds() / 86400


def counts_for_stage(outcome: str | None, fresh: bool | None, gap_days: float | None) -> bool:
    """The web's qualifying pass: alone, not seen before, and a day or more after the last exposure."""
    if outcome != "alone" or fresh is False or gap_days is None:
        return False
    return gap_days >= MIN_CHECK_GAP_DAYS


def _gap_for(attempts: list[Attempt], index: int) -> float | None:
    """`gapDaysFor` on the web: the recorded gap, else the time since the previous attempt."""
    attempt = attempts[index]
    if attempt.gap_days is not None:
        return attempt.gap_days
    if index == 0:
        return None
    return _days(attempt.at - attempts[index - 1].at)


@dataclass
class _ConceptTally:
    concept_id: str
    practice_items: int = 0
    practice_attempts: int = 0
    help_opens: int = 0
    examples_shown: int = 0
    checks_served: int = 0
    checks_passed: int = 0
    checks_qualifying: int = 0
    attempts: list[Attempt] = field(default_factory=list)


def _skill_id(concept_id: str) -> str | None:
    found = find_concept(concept_id)
    return found[0].id if found else None


def _catalog_order() -> dict[str, int]:
    order: dict[str, int] = {}
    for skill in SKILLS.values():
        for concept in skill.concepts:
            order.setdefault(concept.id, len(order))
    return order


def learner_evidence(session: Session, learner: Learner, now: datetime) -> dict[str, Any]:
    served = session.scalars(
        select(ServedItem)
        .where(ServedItem.learner_id == learner.id)
        .order_by(ServedItem.served_at, ServedItem.id)
    ).all()
    attempts = session.scalars(
        select(Attempt).where(Attempt.learner_id == learner.id).order_by(Attempt.at, Attempt.id)
    ).all()
    memories = {
        m.concept_id: m for m in session.scalars(select(Memory).where(Memory.learner_id == learner.id)).all()
    }

    tallies: dict[str, _ConceptTally] = {}

    def tally(concept_id: str) -> _ConceptTally:
        return tallies.setdefault(concept_id, _ConceptTally(concept_id))

    for a in attempts:
        t = tally(a.concept_id)
        t.attempts.append(a)
        if a.kind == "practice":
            t.practice_attempts += 1

    # One answer per check: the attempt that resolved it, with the gap as the web reads it.
    check_attempts: dict[str, tuple[Attempt, float | None]] = {}
    for t in tallies.values():
        for i, a in enumerate(t.attempts):
            if a.kind == "check":
                check_attempts.setdefault(a.item_id, (a, _gap_for(t.attempts, i)))

    checks: list[dict[str, Any]] = []
    for s in served:
        t = tally(s.concept_id)
        if s.purpose == "example":
            t.examples_shown += 1
            continue
        if s.purpose == "practice":
            t.practice_items += 1
            # Help rungs opened on this problem. A stale or repeated request opens no new rung.
            t.help_opens += s.help_rung
            continue
        t.checks_served += 1
        if s.resolved_at is None:
            continue  # still open: not evidence yet
        attempt, gap = check_attempts.get(s.id, (None, None))
        outcome = s.outcome or (attempt.outcome if attempt else None)
        if outcome == "void":
            attempt, gap = None, None
        counts = counts_for_stage(outcome, s.fresh, gap)
        if outcome == "alone":
            t.checks_passed += 1
        if counts:
            t.checks_qualifying += 1
        recorded_gap = attempt.gap_days if attempt else None
        choice = attempt.choice_id if attempt else None
        checks.append(
            {
                "item_id": s.id,
                "concept_id": s.concept_id,
                "skill_id": _skill_id(s.concept_id),
                "surface": s.surface,
                "seed": s.seed,
                "served_at": s.served_at,
                "answered_at": attempt.at if attempt else None,
                "resolved_at": s.resolved_at,
                # The gap is measured from this exposure to when the check was served.
                "last_exposure_before": None
                if recorded_gap is None
                else s.served_at - timedelta(days=recorded_gap),
                "gap_days": gap,
                "fresh": s.fresh,
                # The model's own words: alone (passed), not-yet, or void (closed ungraded).
                "outcome": outcome,
                "choice": choice,
                # "I don't know yet" on a check: resolved as not-yet without picking a choice.
                "skipped": choice == DONT_KNOW,
                "correct": attempt.correct if attempt else None,
                "help_used": s.help_rung > 0,
                "counts_for_stage": counts,
            }
        )

    order = _catalog_order()
    concepts = []
    for cid in sorted(tallies, key=lambda c: (order.get(c, len(order)), c)):
        t = tallies[cid]
        memory = memories.get(cid)
        concepts.append(
            {
                "concept_id": cid,
                "skill_id": _skill_id(cid),
                "practice_items": t.practice_items,
                "practice_attempts": t.practice_attempts,
                "help_opens": t.help_opens,
                "examples_shown": t.examples_shown,
                "checks_served": t.checks_served,
                "checks_passed": t.checks_passed,
                "checks_qualifying": t.checks_qualifying,
                "first_solve_at": memory.first_solved_at if memory else None,
                "last_exposure_at": last_exposure(memory) if memory else None,
            }
        )

    return {"learner_id": learner.id, "generated_at": now, "checks": checks, "concepts": concepts}
