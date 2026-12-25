"""The learning loop.

attempt -> help ladder -> similar problem -> unaided check on an unseen sibling,
a day or more later -> verified progress.

Rules this module enforces:
  * A problem's answer key never leaves the server before it is answered.
  * Help is a ladder: key idea, then walkthrough, then the worked answer. Using
    any rung makes the solve "with help".
  * The first solve starts the memory: alone = FSRS Good, with help = Hard.
    A solve found by ruling out choices (two or more wrong picks first) is
    not evidence of anything, so it starts no memory and earns no growth.
  * Checks fall due at the start of the learner's own day, never sooner than
    a day after the last review, so "due tomorrow" means tomorrow morning.
  * Only checks move memory strength. A check is help-free, uses a problem the
    learner has not seen for that concept when one exists, and is allowed only
    a day or more after the last relevant exposure: a practice answer, a hint,
    or a check's revealed answer. Each exposure also keeps the concept off the
    due list until a day after it. Each check records its actual gap and
    whether its problem was fresh. When every problem has been seen the check
    still runs and still schedules, but is marked not fresh, so it earns no
    milestone.
  * One answer per check. Re-rolling is blocked: an open check is handed back.
    An exposure after a check was served voids it: it is closed ungraded and
    the next check uses a new problem.
  * A retry replays its original decision: sending an item's resolving answer
    again, or a wrong answer already ruled out, returns the same result and
    records nothing. A different answer to a finished item is refused.
"""

from __future__ import annotations

import random
import re
import secrets
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi.encoders import jsonable_encoder
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..content.catalog import SKILLS, find_concept, get_skill
from ..content.items import ConceptSpec, Item, SkillSpec, UnverifiedItem, generate_verified
from ..content.slips import Slip, offers, slip_for
from ..fsrs import Memory as FsrsMemory
from ..fsrs import Rating, Scheduler, retrievability
from ..models import Attempt, Bed, Learner, MapLink, Memory, ServedItem

DAY = timedelta(days=1)
MIN_CHECK_GAP = DAY
DONT_KNOW = "dont-know"
SEED_TRIES = 80
# Checks search harder for a surface the learner has not seen before settling for the oldest one.
CHECK_SEED_TRIES = 400
PRACTICE_AVOID_RECENT = 3
# Result keys holding times, stored as ISO strings in a kept decision.
DECISION_TIMES = ("next_due_at",)
# Wrong picks after which a correct answer counts as found by elimination, not solved.
ELIMINATION_TRIES = 2
# How long Pause holds a recall nudge back, for a concept or a whole skill. The learner picks; a week is
# the default.
PAUSE_LENGTHS = {"week": timedelta(days=7), "month": timedelta(days=30)}
PAUSE = PAUSE_LENGTHS["week"]
# A second press of the same pause within this long keeps the first pause rather than extending it.
SAME_PAUSE = timedelta(hours=1)
# Calm check list (design-system, 2026-12-23): at most this many checks are offered at once, and a skill
# not used for AWAY_AFTER with checks due is offered once, as an away skill, instead of its checks.
DUE_LIMIT = 3
AWAY_AFTER = timedelta(days=14)
# Activity this recent is the learner's current sitting, which never decides whether another skill is away.
SITTING = timedelta(hours=6)
# Removing a concept with fewer held checks than this asks the learner to confirm first: most learners drop
# an item after one correct recall, which costs recall (Kornell & Bjork 2008; design-system "Nudge, never
# force").
SAFE_REMOVE_CHECKS = 2


class LoopError(Exception):
    status = 400

    def __init__(self, message: str, code: str):
        super().__init__(message)
        self.code = code


class NotFound(LoopError):
    status = 404


class Conflict(LoopError):
    status = 409


def scheduler() -> Scheduler:
    return Scheduler(desired_retention=get_settings().desired_retention)


def learner_now(learner: Learner, real_now: datetime) -> datetime:
    if get_settings().allow_time_travel and learner.clock_offset_days:
        return real_now + timedelta(days=learner.clock_offset_days)
    return real_now


def _days(delta: timedelta) -> float:
    return delta.total_seconds() / 86400


def zone(name: str | None) -> ZoneInfo:
    """The learner's zone, or UTC when it is missing or unknown."""
    try:
        return ZoneInfo(name or "UTC")
    except (ZoneInfoNotFoundError, ValueError):
        return ZoneInfo("UTC")


def valid_zone(name: str) -> bool:
    try:
        ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        return False
    return True


def last_exposure(memory: Memory) -> datetime:
    """When the learner last practised or saw the answer; older rows fall back to the last review."""
    return memory.last_exposure_at or memory.last_review_at


def due_on_their_day(raw_due: datetime, last_review: datetime, tz: str | None) -> datetime:
    """Move a scheduled check to the start of the learner's day it lands on.

    Checks still never come sooner than a day after the last review: when that
    is later than the start of the day, it wins.
    """
    local = raw_due.astimezone(zone(tz))
    start = local.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(UTC)
    return max(start, last_review + MIN_CHECK_GAP)


# ------------------------------------------------------------------ beds


def plant_skill(session: Session, learner: Learner, skill_id: str, now: datetime) -> Bed:
    skill = get_skill(skill_id)
    if skill is None or not skill.available:
        raise NotFound("No such skill.", "skill-not-found")
    bed = session.scalar(select(Bed).where(Bed.learner_id == learner.id, Bed.skill_id == skill_id))
    if bed is None:
        bed = Bed(learner_id=learner.id, skill_id=skill_id, planted_at=now)
        session.add(bed)
        session.flush()
    return bed


def _bed_for_concept(session: Session, learner: Learner, skill: SkillSpec, now: datetime) -> Bed:
    """Practising a concept plants its skill if it was not planted yet."""
    return plant_skill(session, learner, skill.id, now)


# ------------------------------------------------------------------ concept status


@dataclass
class ConceptState:
    spec: ConceptSpec
    attempts: list[Attempt]
    memory: Memory | None
    planted_at: datetime
    # Whether each check attempt's problem was fresh, by item id.
    fresh: dict[str, bool | None] = field(default_factory=dict)
    # The named mistake behind the latest wrong answer since the last held check, if any.
    slip: Slip | None = None
    # The whole skill is paused or removed: none of its concepts is due.
    skill_resting: bool = False

    def resting(self, now: datetime) -> bool:
        """Paused or removed by the learner's answer to a nudge: never due, so nothing asks about it."""
        if self.skill_resting:
            return True
        m = self.memory
        if m is None:
            return False
        return m.removed_at is not None or (m.paused_until is not None and now < m.paused_until)

    def recall(self, now: datetime) -> float | None:
        if self.memory is None:
            return None
        return retrievability(_days(now - self.memory.last_recall_at), self.memory.stability)

    def can_check(self, now: datetime) -> bool:
        return self.memory is not None and now - last_exposure(self.memory) >= MIN_CHECK_GAP

    def is_due(self, now: datetime) -> bool:
        return (
            self.memory is not None
            and self.can_check(now)
            and now >= self.memory.due_at
            and not self.resting(now)
        )

    def as_dict(self, now: datetime, ready: bool, suggested: bool) -> dict[str, Any]:
        m = self.memory
        return {
            "id": self.spec.id,
            "title": self.spec.title,
            "summary": self.spec.summary,
            "prerequisites": list(self.spec.prerequisites),
            "col": self.spec.col,
            "row": self.spec.row,
            "planted_at": self.planted_at,
            "attempts": [
                {
                    "at": a.at,
                    "kind": a.kind,
                    "outcome": a.outcome,
                    "gap_days": a.gap_days,
                    "fresh": self.fresh.get(a.item_id) if a.kind == "check" else None,
                }
                for a in self.attempts
            ],
            "memory": None
            if m is None
            else {
                "stability_days": m.stability,
                "difficulty": m.difficulty,
                "first_solved_at": m.first_solved_at,
                "last_review_at": m.last_review_at,
                "last_recall_at": m.last_recall_at,
                "last_exposure_at": last_exposure(m),
                "due_at": m.due_at,
                "checks": m.checks,
                "lapses": m.lapses,
            },
            "recall": self.recall(now),
            "can_check": self.can_check(now),
            "due": self.is_due(now),
            # The learner's answer to a recall nudge: paused until a time, or removed from recall.
            "paused_until": m.paused_until if m and m.paused_until and now < m.paused_until else None,
            "removed": bool(m and m.removed_at),
            # Removing asks first while the concept has held fewer than SAFE_REMOVE_CHECKS checks.
            "remove_needs_confirm": bool(m and m.checks < SAFE_REMOVE_CHECKS),
            # What the recall will aim at: the learner's last named mistake, never an answer.
            "slip": None
            if self.slip is None
            else {"id": self.slip.id, "did": self.slip.did, "rule": self.slip.rule},
            "ready": ready,
            "suggested": suggested,
        }


def bed_resting(bed: Bed | None, now: datetime) -> bool:
    """The learner paused or removed the whole skill."""
    if bed is None:
        return False
    return bed.removed_at is not None or (bed.paused_until is not None and now < bed.paused_until)


def concept_states(
    session: Session, learner: Learner, skill: SkillSpec, planted_at: datetime, skill_resting: bool = False
) -> list[ConceptState]:
    ids = [c.id for c in skill.concepts]
    attempts = session.scalars(
        select(Attempt)
        .where(Attempt.learner_id == learner.id, Attempt.concept_id.in_(ids))
        .order_by(Attempt.at, Attempt.id)
    ).all()
    memories = {
        m.concept_id: m
        for m in session.scalars(
            select(Memory).where(Memory.learner_id == learner.id, Memory.concept_id.in_(ids))
        ).all()
    }
    by_concept: dict[str, list[Attempt]] = {i: [] for i in ids}
    for a in attempts:
        by_concept[a.concept_id].append(a)
    check_items = {a.item_id for a in attempts if a.kind == "check"}
    fresh: dict[str, bool | None] = {}
    if check_items:
        rows = session.execute(select(ServedItem.id, ServedItem.fresh).where(ServedItem.id.in_(check_items)))
        fresh = dict(rows.tuples().all())
    slips = _last_slips(session, by_concept)
    return [
        ConceptState(
            c, by_concept[c.id], memories.get(c.id), planted_at, fresh, slips.get(c.id), skill_resting
        )
        for c in skill.concepts
    ]


def _last_slips(session: Session, by_concept: dict[str, list[Attempt]]) -> dict[str, Slip]:
    """Each concept's latest wrong answer since its last held check, read as a named slip."""
    wrong: dict[str, Attempt] = {}
    for concept_id, attempts in by_concept.items():
        for a in reversed(attempts):  # newest first
            if a.kind == "check" and a.correct:
                break  # a held check clears what came before it
            if not a.correct and a.choice_id != DONT_KNOW:
                wrong[concept_id] = a
                break
    if not wrong:
        return {}
    ids = {a.item_id for a in wrong.values()}
    rows = session.execute(select(ServedItem.id, ServedItem.snapshot).where(ServedItem.id.in_(ids)))
    snapshots = dict(rows.tuples().all())
    found: dict[str, Slip] = {}
    for concept_id, a in wrong.items():
        choices = (snapshots.get(a.item_id) or {}).get("choices", [])
        choice = next((c for c in choices if c["id"] == a.choice_id), None)
        slip = slip_for(concept_id, choice and choice.get("why"))
        if slip is not None:
            found[concept_id] = slip
    return found


def skill_plot(session: Session, learner: Learner, skill: SkillSpec, now: datetime) -> dict[str, Any]:
    bed = session.scalar(select(Bed).where(Bed.learner_id == learner.id, Bed.skill_id == skill.id))
    states = concept_states(session, learner, skill, bed.planted_at if bed else now, bed_resting(bed, now))
    solved = {s.spec.id for s in states if s.memory is not None}
    ready = {s.spec.id: all(p in solved for p in s.spec.prerequisites) for s in states}
    # A paused or removed skill suggests nothing new: the learner asked it to rest (review F3, 2026-12-23).
    suggestion = None if bed_resting(bed, now) else next(
        (
            s.spec.id
            for s in sorted(states, key=lambda s: (s.spec.col, s.spec.row))
            if s.memory is None and ready[s.spec.id]
        ),
        None,
    )
    concepts = [s.as_dict(now, ready[s.spec.id], s.spec.id == suggestion) for s in states]
    return {
        "now": now,
        "skill": {"id": skill.id, "title": skill.title, "summary": skill.summary},
        "planted": bed is not None,
        "planted_at": bed.planted_at if bed else None,
        "concepts": concepts,
        "areas": [
            {"id": a.id, "title": a.title, "summary": a.summary, "concepts": list(a.concepts)}
            for a in skill.areas
        ],
        "edges": [{"from": p, "to": c.id} for c in skill.concepts for p in c.prerequisites],
        # The links the learner built in their own map, in the same shape as `edges`.
        "my_links": [
            {"from": link.builds_on, "to": link.concept_id}
            for link in session.scalars(
                select(MapLink)
                .where(MapLink.learner_id == learner.id, MapLink.skill_id == skill.id)
                .order_by(MapLink.concept_id, MapLink.builds_on)
            )
        ],
        "due_count": sum(1 for c in concepts if c["due"]),
        "suggested": suggestion,
        # The learner's choice for the whole skill (design-system "Calm check list").
        "paused_until": bed.paused_until
        if bed and bed.removed_at is None and bed.paused_until and now < bed.paused_until
        else None,
        "removed": bool(bed and bed.removed_at),
        # Removing the skill asks first while any concept it has started holds fewer than two checks.
        "remove_needs_confirm": any(
            s.memory is not None and s.memory.checks < SAFE_REMOVE_CHECKS for s in states
        ),
        # The last time the learner did anything in this skill: planted it or answered a problem. Opening a
        # problem doesn't count, so pressing Recall on an away row doesn't reshape Home (review F4).
        "last_used_at": _last_used(session, learner, skill, bed.planted_at if bed else None),
    }


def _last_used(
    session: Session, learner: Learner, skill: SkillSpec, planted_at: datetime | None
) -> datetime | None:
    ids = [c.id for c in skill.concepts]
    served = session.scalar(
        select(ServedItem.resolved_at)
        .where(
            ServedItem.learner_id == learner.id,
            ServedItem.concept_id.in_(ids),
            ServedItem.resolved_at.is_not(None),
        )
        .order_by(ServedItem.resolved_at.desc())
        .limit(1)
    )
    times = [t for t in (served, planted_at) if t is not None]
    return max(times) if times else None


def _last_sitting(session: Session, learner: Learner, beds: Sequence[Bed], now: datetime) -> datetime | None:
    """The learner's last activity before this sitting: an answered problem or a planted skill."""
    before = now - SITTING
    answered = session.scalar(
        select(func.max(ServedItem.resolved_at)).where(
            ServedItem.learner_id == learner.id,
            ServedItem.resolved_at.is_not(None),
            ServedItem.resolved_at <= before,
        )
    )
    times = [t for t in [answered, *(b.planted_at for b in beds)] if t is not None and t <= before]
    return max(times) if times else None


def garden(session: Session, learner: Learner, now: datetime) -> dict[str, Any]:
    beds = session.scalars(select(Bed).where(Bed.learner_id == learner.id).order_by(Bed.planted_at)).all()
    plots = [skill_plot(session, learner, SKILLS[b.skill_id], now) for b in beds if b.skill_id in SKILLS]
    # Calm check list: a skill left behind for two weeks while the learner kept going elsewhere is offered
    # once as an away skill, not check by check. A learner back from a break with everything is not "away"
    # from any one skill: they get their checks, capped.
    # "Kept going elsewhere" is measured up to the learner's last earlier sitting, never this one: a learner
    # back from a break who answers one check is not suddenly away from the rest (review F6).
    away: list[dict[str, Any]] = []
    in_use = []
    latest = _last_sitting(session, learner, beds, now)
    for p in plots:
        due_here = [c for c in p["concepts"] if c["due"]]
        last = p["last_used_at"]
        if due_here and last is not None and latest is not None and latest - last >= AWAY_AFTER:
            first = min(due_here, key=lambda c: c["recall"])
            away.append(
                {
                    "skill_id": p["skill"]["id"],
                    "title": p["skill"]["title"],
                    "days_away": int(_days(now - last)),
                    "due_count": len(due_here),
                    # Recall on the away row opens this one check.
                    "concept_id": first["id"],
                    "concept_title": first["title"],
                    "remove_needs_confirm": p["remove_needs_confirm"],
                }
            )
        else:
            in_use.append(p)
    due = [
        {
            "skill_id": p["skill"]["id"],
            "concept_id": c["id"],
            "title": c["title"],
            "recall": c["recall"],
            "due_at": c["memory"]["due_at"],
        }
        for p in in_use
        for c in p["concepts"]
        if c["due"]
    ]
    # Most at risk of being forgotten first, then at most DUE_LIMIT; the rest are counted, never listed.
    due.sort(key=lambda d: d["recall"])
    away.sort(key=lambda a: a["days_away"])
    return {
        "now": now,
        "learner": {"id": learner.id, "name": learner.name, "timezone": learner.timezone},
        "beds": plots,
        "due": due[:DUE_LIMIT],
        "waiting": max(0, len(due) - DUE_LIMIT),
        "away": away,
        "catalog": [
            {
                "id": s.id,
                "title": s.title,
                "summary": s.summary,
                "concepts": len(s.concepts),
                "planted": any(b.skill_id == s.id for b in beds),
                # The home skill tree: domain > skill > named area > concept.
                "domain": s.domain,
                "areas": [
                    {"id": a.id, "title": a.title, "summary": a.summary, "concepts": list(a.concepts)}
                    for a in s.named_areas
                ],
                "outline": [{"id": c.id, "title": c.title, "summary": c.summary} for c in s.concepts],
            }
            for s in SKILLS.values()
            if s.available
        ],
        "desired_retention": get_settings().desired_retention,
        "time_travel": get_settings().allow_time_travel,
    }


# ------------------------------------------------------------------ serving problems


def _served(session: Session, learner: Learner, concept_id: str) -> list[ServedItem]:
    return list(
        session.scalars(
            select(ServedItem)
            .where(ServedItem.learner_id == learner.id, ServedItem.concept_id == concept_id)
            .order_by(ServedItem.served_at.desc())
        ).all()
    )


def pick_item(
    spec: ConceptSpec, avoid: set[str], last_seen: dict[str, datetime], rng: random.Random | None = None,
    *, preferred_seed: int | None = None, tries: int = SEED_TRIES, aim: str | None = None,
) -> Item:
    """A verified item whose surface is not in `avoid`; else the least recently seen one.

    With `aim` (a slip id), an unseen item that offers that trap among its wrong choices is preferred, and
    the first unseen item is kept as the fallback. Freshness still comes first: an aimed item is never a
    seen one when an unseen one exists.
    """
    rng = rng or random.Random(secrets.randbits(32))
    now_floor = min(last_seen.values(), default=None) or datetime.min.replace(tzinfo=UTC)
    best: Item | None = None
    unseen: Item | None = None
    for attempt in range(tries):
        seed = preferred_seed if attempt == 0 and preferred_seed is not None else rng.randrange(2**31)
        try:
            item = generate_verified(spec, seed)
        except UnverifiedItem:
            continue  # never serve a problem whose key failed its second reading
        if item.surface not in avoid:
            if aim is None or offers(item, aim):
                return item
            unseen = unseen or item
            continue
        # Every surface in `avoid` was seen before, so it has a last-seen time.
        if best is None or last_seen.get(item.surface, now_floor) < last_seen.get(best.surface, now_floor):
            best = item
    if unseen is not None:
        return unseen
    if best is None:
        raise LoopError("Could not write a verified problem.", "no-verified-item")
    return best


def _serve(
    session: Session,
    learner: Learner,
    spec: ConceptSpec,
    purpose: str,
    now: datetime,
    rng: random.Random | None = None,
    *,
    preferred_seed: int | None = None,
    item: Item | None = None,
    aim: str | None = None,
) -> ServedItem:
    history = _served(session, learner, spec.id)
    last_seen: dict[str, datetime] = {}
    for s in history:
        last_seen.setdefault(s.surface, s.served_at)
    if purpose == "check":
        avoid = set(last_seen)  # an unseen sibling whenever one exists
        tries = CHECK_SEED_TRIES
    else:
        avoid = {s.surface for s in history[:PRACTICE_AVOID_RECENT]}
        # Never practise the problem an open check is waiting on.
        avoid |= {s.surface for s in history if s.purpose == "check" and s.resolved_at is None}
        tries = SEED_TRIES
    item = item or pick_item(spec, avoid, last_seen, rng, preferred_seed=preferred_seed, tries=tries, aim=aim)
    served = ServedItem(
        learner_id=learner.id,
        concept_id=spec.id,
        seed=item.seed,
        surface=item.surface,
        purpose=purpose,
        snapshot=item.snapshot(),
        served_at=now,
        # False only when the bank is exhausted: the check still schedules but earns no milestone.
        fresh=item.surface not in avoid if purpose == "check" else None,
    )
    session.add(served)
    session.flush()
    return served


def _rebuild(served: ServedItem) -> Item:
    # Grade the exact verified item shown when it was served, even after a generator changes.
    return Item.from_snapshot(served.snapshot)


def item_view(served: ServedItem, item: Item, gap_days: float | None = None) -> dict[str, Any]:
    view = item.public()
    found = find_concept(served.concept_id)
    view.update(
        {
            "id": served.id,
            "skill_id": found[0].id if found else None,
            "concept_title": found[1].title if found else served.concept_id,
            "purpose": served.purpose,
            "help_rung": served.help_rung,
            "help_total": len(item.help),
            "help": [_rung(r) for r in item.help[: served.help_rung]] if served.purpose == "practice" else [],
            "resolved": served.resolved_at is not None,
            "outcome": served.outcome,
            # Checks only: an unseen problem, and days from the last exposure to when it was served.
            "fresh": served.fresh,
            "gap_days": gap_days,
        }
    )
    return view


def _view(session: Session, served: ServedItem, item: Item | None = None) -> dict[str, Any]:
    return item_view(served, item or _rebuild(served), _check_gap(session, served))


def _check_gap(session: Session, served: ServedItem) -> float | None:
    if served.purpose != "check" or served.outcome == "void":
        return None
    if served.resolved_at is not None:
        return session.scalar(select(Attempt.gap_days).where(Attempt.item_id == served.id).limit(1))
    memory = _memory(session, served.learner_id, served.concept_id)
    return None if memory is None else _days(served.served_at - last_exposure(memory))


def _memory(session: Session, learner_id: str, concept_id: str) -> Memory | None:
    return session.scalar(
        select(Memory).where(Memory.learner_id == learner_id, Memory.concept_id == concept_id)
    )


def _void(served: ServedItem, now: datetime) -> None:
    """Close a check ungraded: no attempt, no memory change. The next check serves a new problem."""
    served.resolved_at, served.outcome, served.decision = now, "void", None


def _rung(rung: Any) -> dict[str, Any]:
    return {"kind": rung.kind, "title": rung.title, "steps": list(rung.steps)}


def start_practice(
    session: Session, learner: Learner, concept_id: str, now: datetime, rng: random.Random | None = None,
    *, preferred_seed: int | None = None,
) -> dict[str, Any]:
    found = find_concept(concept_id)
    if found is None:
        raise NotFound("No such concept.", "concept-not-found")
    skill, spec = found
    _bed_for_concept(session, learner, skill, now)
    served = _serve(session, learner, spec, "practice", now, rng, preferred_seed=preferred_seed)
    return _view(session, served)


def _form(item: Item) -> tuple[Any, ...]:
    """What kind of question this is: its wording without the particular notes and numbers, its clef, and
    for sums whether a ten is carried. Two items of one form are solved the same way."""
    wording = re.sub(r"\b[A-G][♯♭]?(?=[\s?.,]|$)|\d+", "_", item.prompt)
    carries = None
    if item.figure_kind == "text" and re.fullmatch(r"\d+ \+ \d+", item.figure["text"]):
        carries = sum(int(n) % 10 for n in item.figure["text"].split(" + ")) >= 10
    return wording, item.figure.get("clef"), carries


def _item_like(spec: ConceptSpec, like: Item, recent: set[str]) -> Item | None:
    """Another problem of the same form, unseen lately if there is one. Some forms have small banks, and a
    repeated example of the right kind teaches more than a new one of the wrong kind."""
    rng = random.Random(secrets.randbits(32))
    repeat = None
    for _ in range(CHECK_SEED_TRIES):
        try:
            item = generate_verified(spec, rng.randrange(2**31))
        except UnverifiedItem:
            continue
        if item.surface == like.surface or _form(item) != _form(like):
            continue
        if item.surface not in recent:
            return item
        repeat = repeat or item
    return repeat


def show_example(
    session: Session, learner: Learner, concept_id: str, now: datetime, rng: random.Random | None = None,
    *, like: Item | None = None,
) -> Item:
    """Serve a verified problem already worked out. Seeing it is an exposure, and its surface counts as
    seen, so no later check can reuse it. It is closed from the start: nothing here can be answered.
    `like` asks for one solved the same way as that problem."""
    found = find_concept(concept_id)
    if found is None:
        raise NotFound("No such concept.", "concept-not-found")
    skill, spec = found
    _bed_for_concept(session, learner, skill, now)
    recent = {s.surface for s in _served(session, learner, concept_id)[:PRACTICE_AVOID_RECENT]}
    chosen = _item_like(spec, like, recent) if like else None
    served = _serve(session, learner, spec, "example", now, rng, item=chosen)
    served.resolved_at, served.outcome = now, "shown"
    _record_exposure(session, learner, concept_id, now)
    session.flush()
    return _rebuild(served)


def start_check(
    session: Session,
    learner: Learner,
    concept_id: str | None,
    now: datetime,
    rng: random.Random | None = None,
) -> dict[str, Any]:
    if concept_id is None:
        due = garden(session, learner, now)["due"]
        if not due:
            raise Conflict("Nothing is due for a check right now.", "nothing-due")
        concept_id = due[0]["concept_id"]
    found = find_concept(concept_id)
    if found is None:
        raise NotFound("No such concept.", "concept-not-found")
    spec = found[1]
    memory = _memory(session, learner.id, concept_id)
    if memory is None:
        raise Conflict("Solve this concept once before it can be checked.", "not-started")
    open_check = session.scalar(
        select(ServedItem).where(
            ServedItem.learner_id == learner.id,
            ServedItem.concept_id == concept_id,
            ServedItem.purpose == "check",
            ServedItem.resolved_at.is_(None),
        )
    )
    if open_check is not None and open_check.served_at <= last_exposure(memory):
        # Practised or shown the answer since it was served (rows from before exposures voided checks).
        _void(open_check, now)
        open_check = None
    # The gap comes first: an open check is handed back only while it still measures a clean gap.
    if now - last_exposure(memory) < MIN_CHECK_GAP:
        raise Conflict(
            "A check counts only a day or more after you last practised or saw the answer.", "too-soon"
        )
    # Choosing Recall answers the nudge: a paused or removed concept, and its skill, come back.
    memory.paused_until = memory.removed_at = None
    bed = session.scalar(select(Bed).where(Bed.learner_id == learner.id, Bed.skill_id == found[0].id))
    if bed is not None:
        bed.paused_until = bed.removed_at = None
    if open_check is not None:
        return _view(session, open_check)
    found_slip = _last_slips(session, {concept_id: _attempts(session, learner, concept_id)}).get(concept_id)
    served = _serve(session, learner, spec, "check", now, rng, aim=found_slip.id if found_slip else None)
    return _view(session, served)


def _attempts(session: Session, learner: Learner, concept_id: str) -> list[Attempt]:
    return list(
        session.scalars(
            select(Attempt)
            .where(Attempt.learner_id == learner.id, Attempt.concept_id == concept_id)
            .order_by(Attempt.at, Attempt.id)
        ).all()
    )


def _pause_until(current: datetime | None, length: str, now: datetime) -> datetime:
    """A pause of the chosen length from now. Pressing the same choice again keeps the pause it started."""
    span = PAUSE_LENGTHS.get(length)
    if span is None:
        raise LoopError("Choose a week or a month.", "bad-length")
    if current is not None and span - SAME_PAUSE < current - now <= span:
        return current
    return now + span


def answer_nudge(
    session: Session,
    learner: Learner,
    concept_id: str,
    action: str,
    now: datetime,
    *,
    confirm: bool = False,
    length: str = "week",
) -> dict[str, Any]:
    """Pause, remove or bring back a concept's recall nudges. Recall itself is `start_check`.

    Nothing here touches evidence or the FSRS schedule: a paused or removed concept simply stops being due,
    and coming back shows its true state, faded or not.
    """
    found = find_concept(concept_id)
    if found is None:
        raise NotFound("No such concept.", "concept-not-found")
    skill, _ = found
    memory = _memory(session, learner.id, concept_id)
    if memory is None:
        raise Conflict("Solve this concept once before it can be recalled.", "not-started")
    if action == "pause":
        memory.paused_until, memory.removed_at = _pause_until(memory.paused_until, length, now), None
    elif action == "remove":
        if memory.checks < SAFE_REMOVE_CHECKS and not confirm:
            so_far = (
                "You've recalled this once."
                if memory.checks == 1
                else "You haven't recalled this after a break yet."
            )
            raise Conflict(
                f"{so_far} People who drop a concept this early tend to remember it less well later. "
                "Remove it anyway?",
                "confirm-remove",
            )
        memory.removed_at, memory.paused_until = now, None
    elif action == "resume":
        memory.paused_until = memory.removed_at = None
    else:
        raise LoopError("Choose pause, remove or resume.", "bad-action")
    session.flush()
    return skill_plot(session, learner, skill, now)


def answer_skill_nudge(
    session: Session,
    learner: Learner,
    skill_id: str,
    action: str,
    now: datetime,
    *,
    confirm: bool = False,
    length: str = "week",
) -> dict[str, Any]:
    """Pause, remove or bring back a whole skill (design-system "Calm check list", 2026-12-23).

    Like a concept's nudge, nothing touches evidence, the FSRS schedule or a concept's own choice: while
    the skill rests none of its concepts is due, and bringing it back shows its true state.
    """
    skill = SKILLS.get(skill_id)
    if skill is None or not skill.available:
        raise NotFound("No such skill.", "skill-not-found")
    bed = session.scalar(select(Bed).where(Bed.learner_id == learner.id, Bed.skill_id == skill_id))
    if bed is None:
        raise Conflict("Plant this skill before you pause or remove it.", "not-planted")
    if action == "pause":
        bed.paused_until, bed.removed_at = _pause_until(bed.paused_until, length, now), None
    elif action == "remove":
        if bed.removed_at is None and not confirm:
            states = concept_states(session, learner, skill, bed.planted_at)
            if any(s.memory is not None and s.memory.checks < SAFE_REMOVE_CHECKS for s in states):
                raise Conflict(
                    "You've recalled this skill only once or not yet after a break. People who drop a "
                    "skill this early tend to remember it less well later. Remove it anyway?",
                    "confirm-remove",
                )
        if bed.removed_at is None:
            bed.removed_at = now
        bed.paused_until = None
    elif action == "resume":
        bed.paused_until = bed.removed_at = None
    else:
        raise LoopError("Choose pause, remove or resume.", "bad-action")
    session.flush()
    return skill_plot(session, learner, skill, now)


def _load(session: Session, learner: Learner, item_id: str) -> ServedItem:
    served = session.get(ServedItem, item_id)
    if served is None or served.learner_id != learner.id:
        raise NotFound("No such problem.", "item-not-found")
    return served


def get_item(session: Session, learner: Learner, item_id: str) -> dict[str, Any]:
    served = _load(session, learner, item_id)
    return _view(session, served)


def open_help(
    session: Session, learner: Learner, item_id: str, now: datetime, *, expected_rung: int | None = None,
) -> dict[str, Any]:
    served = _load(session, learner, item_id)
    if served.purpose == "check":
        raise Conflict("Checks are unaided. Answer, or choose “I don't know yet”.", "check-no-help")
    item = _rebuild(served)
    if served.resolved_at is not None:
        # Nothing new is shown on a finished problem, so nothing is recorded.
        return item_view(served, item)
    # A stale or repeated request (the learner had seen a different rung count) opens nothing new.
    same_rung = expected_rung is None or served.help_rung == expected_rung
    if same_rung and served.help_rung < len(item.help):
        served.help_rung += 1
    # Looking at help on an open problem is a relevant exposure even when no new rung opens.
    _record_exposure(session, learner, served.concept_id, now)
    session.flush()
    return item_view(served, item)


# ------------------------------------------------------------------ answering


def submit_answer(
    session: Session, learner: Learner, item_id: str, choice_id: str, now: datetime
) -> dict[str, Any]:
    served = _load(session, learner, item_id)
    item = _rebuild(served)
    if served.purpose == "example":
        raise Conflict("This one was shown worked out. Try the next one.", "already-resolved")
    if served.resolved_at is not None:
        return _replay(session, served, item, choice_id)
    valid = {c.id for c in item.choices}
    if choice_id not in valid and not (choice_id == DONT_KNOW and served.purpose == "check"):
        raise LoopError("Pick one of the choices.", "bad-choice")
    correct = item.accepts(choice_id)

    if served.purpose == "check":
        return _resolve_check(session, learner, served, item, choice_id, correct, now)

    if not correct:
        chosen = next(c for c in item.choices if c.id == choice_id)
        wrong = {"correct": False, "resolved": False, "why": chosen.why}
        if _already_ruled_out(session, served, choice_id):
            # A re-sent wrong answer replays its decision: it is not a second wrong try.
            return {**wrong, "item": item_view(served, item)}
        served.wrong_tries += 1
        _record(session, served, "not-yet", choice_id, False, now)
        _record_exposure(session, learner, served.concept_id, now)
        session.flush()
        return {**wrong, "item": item_view(served, item)}

    if served.wrong_tries >= ELIMINATION_TRIES:
        outcome = "not-yet"  # found by ruling choices out: shows nothing yet
    elif served.wrong_tries == 0 and served.help_rung == 0:
        outcome = "alone"
    else:
        outcome = "with-help"
    served.resolved_at, served.outcome = now, outcome
    _record(session, served, outcome, choice_id, True, now)
    started = outcome != "not-yet" and _start_memory(session, learner, served.concept_id, outcome, now)
    _record_exposure(session, learner, served.concept_id, now)
    result = {
        "correct": True,
        "resolved": True,
        "outcome": outcome,
        "memory_started": started,
        "wrong_tries": served.wrong_tries,
        "help_used": served.help_rung > 0,
        "solution": _rung(item.help[-1]),
        "next": "another" if outcome == "alone" else "similar",
    }
    return _decide(session, served, item, choice_id, result)


def _decide(
    session: Session, served: ServedItem, item: Item, choice_id: str, result: dict[str, Any]
) -> dict[str, Any]:
    """Keep the resolving decision so a retry of the same answer replays it exactly."""
    served.decision = {"choice_id": choice_id, "result": jsonable_encoder(result)}
    session.flush()
    return {**result, "item": _view(session, served, item)}


def _replay(session: Session, served: ServedItem, item: Item, choice_id: str) -> dict[str, Any]:
    if served.outcome == "void":
        raise Conflict(
            "This check was closed because you practised or saw the answer after it opened. "
            "Start a new check.",
            "check-void",
        )
    decision = served.decision
    if decision is None or decision.get("choice_id") != choice_id:
        # A different answer is not a retry: the first committed response stands.
        raise Conflict("This problem is already finished.", "already-resolved")
    result = dict(decision["result"])
    for key in DECISION_TIMES:
        if isinstance(result.get(key), str):
            # Back to a datetime, so each transport renders it exactly as it did the first time.
            result[key] = datetime.fromisoformat(result[key])
    return {**result, "item": _view(session, served, item)}


def _already_ruled_out(session: Session, served: ServedItem, choice_id: str) -> bool:
    return session.scalar(
        select(Attempt.id).where(
            Attempt.item_id == served.id, Attempt.choice_id == choice_id, ~Attempt.correct
        ).limit(1)
    ) is not None


def _record(
    session: Session,
    served: ServedItem,
    outcome: str,
    choice_id: str,
    correct: bool,
    now: datetime,
    gap_days: float | None = None,
) -> None:
    session.add(
        Attempt(
            learner_id=served.learner_id,
            concept_id=served.concept_id,
            item_id=served.id,
            kind=served.purpose,
            outcome=outcome,
            choice_id=choice_id,
            correct=correct,
            help_rung=served.help_rung,
            at=now,
            gap_days=gap_days,
        )
    )


def _record_exposure(session: Session, learner: Learner, concept_id: str, now: datetime) -> None:
    """A practice answer, hint or answer reveal restarts the evidence gap for a started concept.

    The concept also leaves the due list until a day after the exposure. Scheduler maths still
    runs from the last review.
    """
    # A check served before this exposure no longer measures an unaided gap: void it.
    for stale in session.scalars(
        select(ServedItem).where(
            ServedItem.learner_id == learner.id,
            ServedItem.concept_id == concept_id,
            ServedItem.purpose == "check",
            ServedItem.resolved_at.is_(None),
            ServedItem.served_at <= now,
        )
    ):
        _void(stale, now)
    memory = _memory(session, learner.id, concept_id)
    if memory is None:
        return
    memory.last_exposure_at = max(last_exposure(memory), now)
    memory.due_at = max(memory.due_at, memory.last_exposure_at + MIN_CHECK_GAP)


def _start_memory(session: Session, learner: Learner, concept_id: str, outcome: str, now: datetime) -> bool:
    if _memory(session, learner.id, concept_id) is not None:
        return False
    sched = scheduler()
    first = sched.first(Rating.GOOD if outcome == "alone" else Rating.HARD)
    session.add(
        Memory(
            learner_id=learner.id,
            concept_id=concept_id,
            stability=first.stability,
            difficulty=first.difficulty,
            first_solved_at=now,
            last_review_at=now,
            last_recall_at=now,
            last_exposure_at=now,
            due_at=due_on_their_day(sched.due_at(first, now), now, learner.timezone),
            checks=0,
            lapses=0,
        )
    )
    return True


def _resolve_check(
    session: Session,
    learner: Learner,
    served: ServedItem,
    item: Item,
    choice_id: str,
    correct: bool,
    now: datetime,
) -> dict[str, Any]:
    memory = _memory(session, learner.id, served.concept_id)
    if memory is None:  # cannot happen: checks need a memory to start
        raise Conflict("Solve this concept once before it can be checked.", "not-started")
    if served.served_at <= last_exposure(memory):
        # Exposed since it was served (rows from before exposures voided checks): grade nothing.
        _void(served, now)
        return _replay(session, served, item, choice_id)
    outcome = "alone" if correct else "not-yet"
    served.resolved_at, served.outcome = now, outcome
    # The gap this check measured: from the last exposure before it to when it was served.
    gap_days = _days(served.served_at - last_exposure(memory))
    _record(session, served, outcome, choice_id, correct, now, gap_days)

    sched = scheduler()
    before = memory.stability
    elapsed = _days(now - memory.last_review_at)
    after = sched.review(
        FsrsMemory(memory.stability, memory.difficulty), elapsed, Rating.GOOD if correct else Rating.AGAIN
    )
    memory.stability, memory.difficulty = after.stability, after.difficulty
    memory.last_review_at = now
    memory.due_at = due_on_their_day(sched.due_at(after, now), now, learner.timezone)
    if correct:
        memory.checks += 1
        memory.last_recall_at = now
    else:
        memory.lapses += 1
    # The worked answer is shown with every resolved check.
    _record_exposure(session, learner, served.concept_id, now)
    chosen = next((c for c in item.choices if c.id == choice_id), None)
    result = {
        "correct": correct,
        "resolved": True,
        "outcome": outcome,
        "why": None if correct or chosen is None else chosen.why,
        "answer_id": item.answer_id,
        "solution": _rung(item.help[-1]),
        "stability_before": before,
        "stability_after": memory.stability,
        "next_due_at": memory.due_at,
        "gap_days": gap_days,
        # False when the bank was exhausted: the schedule moved, but this is no milestone evidence.
        "fresh": served.fresh,
        "next": "another-check" if correct else "practise",
    }
    return _decide(session, served, item, choice_id, result)


# ------------------------------------------------------------------ the learner's map

MAX_MAP_LINKS = 200


def save_map(
    session: Session, learner: Learner, skill_id: str, block: str | None, links: list[tuple[str, str]],
    now: datetime,
) -> dict[str, Any]:
    """Replace the learner's links whose concept sits in `block` (an area id), or all of them for the skill.

    A link is (concept, what it builds on), both concepts of this skill. The learner's links are what they
    believe; comparing them with the skill's map is the web app's job and changes no evidence.
    """
    skill = get_skill(skill_id)
    if skill is None:
        raise NotFound("No such skill.", "skill-not-found")
    area = next((a for a in skill.areas if a.id == block), None) if block else None
    if block and area is None:
        raise NotFound("No such block in this skill.", "block-not-found")
    scope = set(area.concepts) if area else set(skill.by_id)
    clean = {(c, b) for c, b in links}
    if len(clean) > MAX_MAP_LINKS:
        raise LoopError("Too many links.", "too-many-links")
    for c, b in clean:
        if c not in skill.by_id or b not in skill.by_id or c == b:
            raise LoopError("Link two different concepts of this skill.", "bad-link")
        if c not in scope:
            raise LoopError("Each link must start in the block you are building.", "bad-link")
    for old in session.scalars(
        select(MapLink).where(MapLink.learner_id == learner.id, MapLink.skill_id == skill.id)
    ):
        if old.concept_id in scope:
            session.delete(old)
    session.flush()
    for c, b in sorted(clean):
        session.add(MapLink(learner_id=learner.id, skill_id=skill.id, concept_id=c, builds_on=b, at=now))
    session.flush()
    return skill_plot(session, learner, skill, now)
