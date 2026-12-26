"""Test servers only: move a learner's clock forward, so browser tests and review journeys can see days pass.

The product has no such route. `clock_offset_days` is a column left from the demo clock that used to ship.
"""

from datetime import timedelta

from fastapi import FastAPI

from learningto_api import db
from learningto_api.services import loop


def install(app: FastAPI) -> None:
    def learner_now(learner, real_now):
        return real_now + timedelta(days=learner.clock_offset_days or 0)

    loop.learner_now = learner_now

    def advance(learner_id: str, body: dict[str, float]) -> dict[str, float]:
        with next(db.get_session()) as session:
            learner = session.get(loop.Learner, learner_id)
            learner.clock_offset_days += body["days"]
            session.commit()
            return {"offset_days": learner.clock_offset_days}

    app.add_api_route("/api/learners/{learner_id}/clock", advance, methods=["POST"])
