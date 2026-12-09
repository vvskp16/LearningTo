"""HTTP API. Every route is scoped to a learner id held by the browser."""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from . import db
from .config import get_settings
from .content.catalog import SKILLS, get_skill
from .models import Learner
from .services import loop


def real_now() -> datetime:
    return datetime.now(UTC)


def session_dep() -> Iterator[Session]:
    yield from db.get_session()


SessionDep = Annotated[Session, Depends(session_dep)]
NowDep = Annotated[datetime, Depends(real_now)]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    engine = db.engine()
    if get_settings().auto_create_schema:
        from . import models  # noqa: F401  (registers tables)

        db.Base.metadata.create_all(engine)
    yield


app = FastAPI(title="LearningTo API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(loop.LoopError)
async def loop_error(_request: Request, exc: loop.LoopError) -> JSONResponse:
    return JSONResponse(status_code=exc.status, content={"detail": str(exc), "code": exc.code})


# ------------------------------------------------------------------ bodies


class NewLearner(BaseModel):
    name: str = Field("", max_length=80)
    timezone: str = Field("UTC", max_length=64)


class TimezoneBody(BaseModel):
    timezone: str = Field(min_length=1, max_length=64)


class PlantBody(BaseModel):
    skill_id: str


class PracticeBody(BaseModel):
    concept_id: str


class CheckBody(BaseModel):
    concept_id: str | None = None


class AnswerBody(BaseModel):
    choice_id: str = Field(min_length=1, max_length=16)


class ClockBody(BaseModel):
    days: float = Field(ge=0, le=400)


# ------------------------------------------------------------------ helpers


def learner_or_404(session: Session, learner_id: str) -> Learner:
    learner = session.get(Learner, learner_id)
    if learner is None:
        raise HTTPException(404, "No such learner.")
    return learner


# ------------------------------------------------------------------ routes


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/skills")
def list_skills() -> list[dict[str, Any]]:
    return [
        {"id": s.id, "title": s.title, "summary": s.summary, "concepts": len(s.concepts)}
        for s in SKILLS.values()
        if s.available
    ]


@app.post("/api/learners", status_code=201)
def create_learner(body: NewLearner, session: SessionDep) -> dict[str, Any]:
    tz = body.timezone if loop.valid_zone(body.timezone) else "UTC"
    learner = Learner(name=body.name.strip(), timezone=tz)
    session.add(learner)
    session.commit()
    return {"id": learner.id, "name": learner.name, "timezone": learner.timezone}


@app.post("/api/learners/{learner_id}/timezone")
def set_timezone(learner_id: str, body: TimezoneBody, session: SessionDep) -> dict[str, str]:
    """Checks fall due at the start of the learner's day, so the server needs their zone."""
    learner = learner_or_404(session, learner_id)
    if not loop.valid_zone(body.timezone):
        raise HTTPException(400, "Unknown time zone.")
    learner.timezone = body.timezone
    session.commit()
    return {"timezone": learner.timezone}


@app.get("/api/learners/{learner_id}/garden")
def get_garden(learner_id: str, session: SessionDep, now: NowDep) -> dict[str, Any]:
    learner = learner_or_404(session, learner_id)
    return loop.garden(session, learner, loop.learner_now(learner, now))


@app.post("/api/learners/{learner_id}/beds", status_code=201)
def plant(learner_id: str, body: PlantBody, session: SessionDep, now: NowDep) -> dict[str, Any]:
    learner = learner_or_404(session, learner_id)
    t = loop.learner_now(learner, now)
    loop.plant_skill(session, learner, body.skill_id, t)
    return loop.skill_plot(session, learner, SKILLS[body.skill_id], t)


@app.get("/api/learners/{learner_id}/skills/{skill_id}")
def get_plot(learner_id: str, skill_id: str, session: SessionDep, now: NowDep) -> dict[str, Any]:
    learner = learner_or_404(session, learner_id)
    skill = get_skill(skill_id)
    if skill is None:
        raise HTTPException(404, "No such skill.")
    return loop.skill_plot(session, learner, skill, loop.learner_now(learner, now))


@app.post("/api/learners/{learner_id}/practice", status_code=201)
def practice(learner_id: str, body: PracticeBody, session: SessionDep, now: NowDep) -> dict[str, Any]:
    learner = learner_or_404(session, learner_id)
    return loop.start_practice(session, learner, body.concept_id, loop.learner_now(learner, now))


@app.post("/api/learners/{learner_id}/checks", status_code=201)
def check(learner_id: str, body: CheckBody, session: SessionDep, now: NowDep) -> dict[str, Any]:
    learner = learner_or_404(session, learner_id)
    return loop.start_check(session, learner, body.concept_id, loop.learner_now(learner, now))


@app.get("/api/learners/{learner_id}/items/{item_id}")
def get_item(learner_id: str, item_id: str, session: SessionDep) -> dict[str, Any]:
    learner = learner_or_404(session, learner_id)
    return loop.get_item(session, learner, item_id)


@app.post("/api/learners/{learner_id}/items/{item_id}/help")
def help_rung(learner_id: str, item_id: str, session: SessionDep) -> dict[str, Any]:
    learner = learner_or_404(session, learner_id)
    return loop.open_help(session, learner, item_id)


@app.post("/api/learners/{learner_id}/items/{item_id}/answer")
def answer(
    learner_id: str, item_id: str, body: AnswerBody, session: SessionDep, now: NowDep
) -> dict[str, Any]:
    learner = learner_or_404(session, learner_id)
    return loop.submit_answer(session, learner, item_id, body.choice_id, loop.learner_now(learner, now))


@app.post("/api/learners/{learner_id}/clock")
def advance_clock(learner_id: str, body: ClockBody, session: SessionDep, now: NowDep) -> dict[str, Any]:
    """Demo only: move this learner's clock forward to watch plants grow and fade."""
    if not get_settings().allow_time_travel:
        raise HTTPException(403, "Time travel is switched off on this server.")
    learner = learner_or_404(session, learner_id)
    learner.clock_offset_days += body.days
    session.commit()
    return {"offset_days": learner.clock_offset_days, "now": loop.learner_now(learner, now)}
