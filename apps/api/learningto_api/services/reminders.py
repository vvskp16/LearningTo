"""Phone reminders: at most one a day, only when a check is ready (design-system "Bringing learners back").

The browser keeps a push subscription for one device; the web app's daily job asks which devices are due a
reminder, sends each an empty push (the service worker shows fixed, private words), and reports back. The
API never sends anything itself and never puts a skill, concept or name in a reminder.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..models import Account, Learner, PushSubscription
from . import loop
from .accounts import is_saved
from .loop import Conflict


def _today(learner: Learner, real_now: datetime) -> str:
    return loop.learner_now(learner, real_now).astimezone(loop.zone(learner.timezone)).date().isoformat()


def subscribe(session: Session, learner: Learner, endpoint: str, p256dh: str, auth: str) -> dict[str, Any]:
    if not is_saved(session, learner.id):
        raise Conflict("Save your garden first, so reminders reach you on any device.", "save-first")
    row = session.scalar(select(PushSubscription).where(PushSubscription.endpoint == endpoint))
    if row is None:
        session.add(PushSubscription(learner_id=learner.id, endpoint=endpoint, p256dh=p256dh, auth=auth))
    else:
        row.learner_id, row.p256dh, row.auth = learner.id, p256dh, auth
    session.flush()
    return {"on": True}


def unsubscribe(session: Session, learner: Learner, endpoint: str) -> dict[str, Any]:
    session.execute(
        delete(PushSubscription).where(
            PushSubscription.learner_id == learner.id, PushSubscription.endpoint == endpoint
        )
    )
    session.flush()
    return {"on": False}


def status(session: Session, learner: Learner, endpoint: str | None) -> dict[str, Any]:
    on = endpoint is not None and (
        session.scalar(
            select(PushSubscription.id).where(
                PushSubscription.learner_id == learner.id, PushSubscription.endpoint == endpoint
            )
        )
        is not None
    )
    return {"on": on, "saved": is_saved(session, learner.id)}


# The push services of Chrome and Android (FCM), Firefox, Safari and Edge. A subscription to anything else
# is refused, so the daily job never sends to an address a request made up.
PUSH_ENDPOINT = (
    r"^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com"
    r"|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/"
)


def due(session: Session, real_now: datetime) -> list[dict[str, Any]]:
    """Devices to remind now: a saved garden with a check ready, not yet reminded on the learner's today."""
    rows = session.execute(
        select(PushSubscription, Learner)
        .join(Learner, Learner.id == PushSubscription.learner_id)
        .join(Account, Account.learner_id == Learner.id)
    ).all()
    found: list[dict[str, Any]] = []
    gardens: dict[str, dict[str, Any]] = {}
    for sub, learner in rows:
        if sub.last_sent_on == _today(learner, real_now):
            continue
        if learner.id not in gardens:
            gardens[learner.id] = loop.garden(session, learner, loop.learner_now(learner, real_now))
        g = gardens[learner.id]
        if not g["due"] and not g["away"]:
            continue
        found.append(
            {"id": sub.id, "endpoint": sub.endpoint, "p256dh": sub.p256dh, "auth": sub.auth}
        )
    return found


def sent(session: Session, real_now: datetime, sent_ids: list[int], gone_ids: list[int]) -> dict[str, int]:
    """Record reminders sent today, and forget devices the push service says are gone."""
    marked = 0
    for sub in session.scalars(select(PushSubscription).where(PushSubscription.id.in_(sent_ids))).all():
        learner = session.get(Learner, sub.learner_id)
        if learner is not None:
            sub.last_sent_on = _today(learner, real_now)
            marked += 1
    if gone_ids:
        session.execute(delete(PushSubscription).where(PushSubscription.id.in_(gone_ids)))
    session.flush()
    return {"marked": marked, "removed": len(gone_ids)}
