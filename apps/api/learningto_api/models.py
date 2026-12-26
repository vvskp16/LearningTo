"""Tables. The skill catalog lives in code; the database holds the learner's record."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import JSON, Float, ForeignKey, Index, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base, UTCDateTime


def new_id() -> str:
    return uuid.uuid4().hex


def utcnow() -> datetime:
    return datetime.now(UTC)


class Learner(Base):
    __tablename__ = "learners"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow)
    # Demo only: days added to this learner's clock when time travel is allowed.
    clock_offset_days: Mapped[float] = mapped_column(Float, default=0.0)
    # IANA zone from the learner's browser, so checks fall due at the start of their day.
    timezone: Mapped[str] = mapped_column(String(64), default="UTC", server_default="UTC")

    beds: Mapped[list[Bed]] = relationship(back_populates="learner", cascade="all, delete-orphan")


class ClaimKey(Base):
    """Proof that a browser started a garden; only it may save the garden to a sign-in. Its own table, so the
    app keeps running if the code deploys before the migration."""

    __tablename__ = "claim_keys"

    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id", ondelete="CASCADE"), primary_key=True)
    key_hash: Mapped[str] = mapped_column(String(64))


class ModelCalls(Base):
    """Paid model calls made on one UTC day, across the whole app."""

    __tablename__ = "model_calls"

    day: Mapped[str] = mapped_column(String(10), primary_key=True)
    calls: Mapped[int] = mapped_column(Integer)


class Bed(Base):
    """A skill the learner has planted."""

    __tablename__ = "beds"
    __table_args__ = (UniqueConstraint("learner_id", "skill_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id", ondelete="CASCADE"))
    skill_id: Mapped[str] = mapped_column(String(64))
    planted_at: Mapped[datetime] = mapped_column(UTCDateTime())
    # The learner's choice for the whole skill (design-system "Calm check list"): while paused or removed
    # none of its concepts is due. Evidence and every concept's own choice are kept.
    paused_until: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)
    removed_at: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)

    learner: Mapped[Learner] = relationship(back_populates="beds")


class ServedItem(Base):
    """One problem shown to one learner, frozen for subsequent grading."""

    __tablename__ = "served_items"
    __table_args__ = (Index("ix_served_learner_concept", "learner_id", "concept_id"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id", ondelete="CASCADE"))
    concept_id: Mapped[str] = mapped_column(String(64))
    seed: Mapped[int] = mapped_column(Integer)
    surface: Mapped[str] = mapped_column(String(64))
    # practice | check | example: a worked problem the coach showed, closed when served and never answered.
    purpose: Mapped[str] = mapped_column(String(16))
    snapshot: Mapped[dict[str, Any]] = mapped_column(JSON)
    served_at: Mapped[datetime] = mapped_column(UTCDateTime())
    help_rung: Mapped[int] = mapped_column(Integer, default=0)  # highest rung opened, 0 = none
    wrong_tries: Mapped[int] = mapped_column(Integer, default=0)
    resolved_at: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)
    # alone | with-help | not-yet, or void: a check cancelled by a later exposure, never graded.
    # Examples close as `shown`.
    outcome: Mapped[str | None] = mapped_column(String(16), nullable=True)
    # Checks only: True when the learner had not seen this surface for the concept before. False when
    # the item bank was exhausted and a seen surface was reused. Null for practice.
    fresh: Mapped[bool | None] = mapped_column(nullable=True)
    # The result returned when the item was resolved, replayed when the same answer is sent again.
    # {"choice_id": ..., "result": {...}}. Null for unresolved, voided and pre-0005 items.
    decision: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)


class WorkbenchRun(Base):
    """A completed Workbench command, committed atomically with its learning state."""

    __tablename__ = "workbench_runs"

    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id", ondelete="CASCADE"), primary_key=True)
    run_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    command: Mapped[dict[str, Any]] = mapped_column(JSON)
    response: Mapped[dict[str, Any]] = mapped_column(JSON)


class Attempt(Base):
    """Every answer submitted. Feeds the plant's evidence."""

    __tablename__ = "attempts"
    __table_args__ = (Index("ix_attempt_learner_concept", "learner_id", "concept_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id", ondelete="CASCADE"))
    concept_id: Mapped[str] = mapped_column(String(64))
    item_id: Mapped[str] = mapped_column(ForeignKey("served_items.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(16))  # practice | check
    outcome: Mapped[str] = mapped_column(String(16))  # alone | with-help | not-yet
    choice_id: Mapped[str] = mapped_column(String(16))
    correct: Mapped[bool] = mapped_column()
    help_rung: Mapped[int] = mapped_column(Integer, default=0)
    at: Mapped[datetime] = mapped_column(UTCDateTime())
    # Checks only: days from the last relevant exposure to when the check was served.
    gap_days: Mapped[float | None] = mapped_column(Float, nullable=True)


class Memory(Base):
    """FSRS state for one learner and one concept. Created at the first solve."""

    __tablename__ = "memories"
    __table_args__ = (UniqueConstraint("learner_id", "concept_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id", ondelete="CASCADE"))
    concept_id: Mapped[str] = mapped_column(String(64))
    stability: Mapped[float] = mapped_column(Float)
    difficulty: Mapped[float] = mapped_column(Float)
    first_solved_at: Mapped[datetime] = mapped_column(UTCDateTime())
    last_review_at: Mapped[datetime] = mapped_column(UTCDateTime())
    # Last time it was recalled unaided (first solve counts). Drives the plant's health.
    last_recall_at: Mapped[datetime] = mapped_column(UTCDateTime())
    # Last practice answer, hint or answer reveal. A check counts only a day or more after it.
    # Null on rows written before revision 0004: read it as `last_exposure_at or last_review_at`.
    last_exposure_at: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)
    due_at: Mapped[datetime] = mapped_column(UTCDateTime())
    checks: Mapped[int] = mapped_column(Integer, default=0)
    lapses: Mapped[int] = mapped_column(Integer, default=0)
    # The learner's answer to a recall nudge (design-system "Nudge, never force"). While paused or removed
    # the concept is never due, so no nudge or check asks about it; its evidence and FSRS state are kept.
    paused_until: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)
    removed_at: Mapped[datetime | None] = mapped_column(UTCDateTime(), nullable=True)


class CoachSession(Base):
    """One sitting with the coach. A new one starts after a few hours away."""

    __tablename__ = "coach_sessions"
    __table_args__ = (Index("ix_coach_session_learner", "learner_id", "updated_at"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id", ondelete="CASCADE"))
    concept_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    # The one problem the learner is on. Finished problems live on as `task` turns.
    active_item_id: Mapped[str | None] = mapped_column(
        ForeignKey("served_items.id", ondelete="SET NULL"), nullable=True
    )
    # Help setting per concept for this sitting (see services/coach.py). A preference and a pacing
    # rule, never evidence of skill.
    support: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict)
    # The next steps offered under the conversation.
    moves: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    started_at: Mapped[datetime] = mapped_column(UTCDateTime())
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime())


class CoachTurn(Base):
    """One entry in the conversation: words, a hint, a worked example or a finished problem."""

    __tablename__ = "coach_turns"
    # On SQLite (tests and CI) ids would otherwise be reused after a notice is replaced, so the web app
    # would not see the new notice as new; Postgres never reuses them (review F6, 2026-12-22).
    __table_args__ = (Index("ix_coach_turn_session", "session_id", "id"), {"sqlite_autoincrement": True})

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(ForeignKey("coach_sessions.id", ondelete="CASCADE"))
    concept_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    role: Mapped[str] = mapped_column(String(8))  # coach | learner
    kind: Mapped[str] = mapped_column(String(16))  # text | hint | example | task
    body: Mapped[dict[str, Any]] = mapped_column(JSON)
    at: Mapped[datetime] = mapped_column(UTCDateTime())


class Account(Base):
    """A garden saved to a sign-in (design-system "Bringing learners back", 2026-12-23).

    Only the sign-in provider's user id is kept here; the email stays with the sign-in service. One account
    holds one garden, so a plan bought later can follow the person to any device.
    """

    __tablename__ = "accounts"

    # The Supabase Auth user id (a UUID) behind a Google sign-in.
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    learner_id: Mapped[str] = mapped_column(
        ForeignKey("learners.id", ondelete="CASCADE"), unique=True
    )
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow)


class PushSubscription(Base):
    """One device's reminders: the browser's push endpoint and its keys. Off means the row is gone."""

    __tablename__ = "push_subscriptions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id", ondelete="CASCADE"), index=True)
    endpoint: Mapped[str] = mapped_column(String(1024), unique=True)
    p256dh: Mapped[str] = mapped_column(String(256))
    auth: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow)
    # The learner's own date of the last reminder sent, so a day brings at most one.
    last_sent_on: Mapped[str | None] = mapped_column(String(10), nullable=True)


class MapLink(Base):
    """One link the learner built in their own map of a skill: `concept` builds on `builds_on`.

    Guided building (design-system "Guided building, not building from scratch", 2026-12-22): the learner
    connects the skill map's own parts, then compares. Links are the learner's claims, never evidence of
    skill.
    """

    __tablename__ = "map_links"

    learner_id: Mapped[str] = mapped_column(ForeignKey("learners.id", ondelete="CASCADE"), primary_key=True)
    skill_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    concept_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    builds_on: Mapped[str] = mapped_column(String(64), primary_key=True)
    at: Mapped[datetime] = mapped_column(UTCDateTime())
