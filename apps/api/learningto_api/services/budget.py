"""A ceiling on paid model calls, so anonymous use can't run up the bill."""

from __future__ import annotations

import logging
from datetime import UTC, datetime

from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from .. import db
from ..config import get_settings
from ..models import ModelCalls

logger = logging.getLogger(__name__)


def take() -> bool:
    """Count one call against today's ceiling. False when it is spent, or when it can't be counted."""
    cap = get_settings().model_daily_cap
    if cap <= 0:
        return False
    try:
        engine = db.engine()
        dialect = postgresql if engine.dialect.name == "postgresql" else sqlite
        statement = (
            dialect.insert(ModelCalls)
            .values(day=datetime.now(UTC).date().isoformat(), calls=1)
            .on_conflict_do_update(
                index_elements=[ModelCalls.day],
                set_={"calls": ModelCalls.calls + 1},
                where=ModelCalls.calls < cap,
            )
            .returning(ModelCalls.calls)
        )
        with Session(engine) as session, session.begin():
            counted = session.execute(statement).first() is not None
    except SQLAlchemyError as exc:
        logger.warning("Model calls can't be counted, using authored words (%s)", type(exc).__name__)
        return False
    if not counted:
        logger.warning("Today's ceiling of %d model calls is spent", cap)
    return counted
