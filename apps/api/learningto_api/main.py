"""HTTP API. Every route is scoped to a learner id held by the browser."""

from __future__ import annotations

import hmac
import logging
from collections.abc import Iterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Annotated, Any, Literal

from ag_ui.core import (
    CustomEvent,
    RunAgentInput,
    RunErrorEvent,
    RunFinishedEvent,
    RunStartedEvent,
    StateSnapshotEvent,
)
from ag_ui.encoder import EventEncoder
from fastapi import Depends, FastAPI, Header, HTTPException, Path, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field, TypeAdapter, ValidationError
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from . import db
from .config import get_settings
from .content.catalog import SKILLS, find_concept, get_skill
from .models import Learner, WorkbenchRun
from .services import accounts, coach, coach_model, evidence, loop, practice_planner, reminders, workbench

logger = logging.getLogger(__name__)
workbench_commands = TypeAdapter(workbench.Command)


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
    allow_headers=["Content-Type", "Accept", "Idempotency-Key"],
)


@app.exception_handler(loop.LoopError)
async def loop_error(_request: Request, exc: loop.LoopError) -> JSONResponse:
    return JSONResponse(status_code=exc.status, content={"detail": str(exc), "code": exc.code})


# ------------------------------------------------------------------ bodies


# A secret the browser makes for its garden (see services/accounts.py).
ClaimSecret = Annotated[str, Field(min_length=32, max_length=128, pattern=r"^[A-Za-z0-9_-]+$")]


class ClaimBody(BaseModel):
    claim_key: ClaimSecret


class NewLearner(BaseModel):
    name: str = Field("", max_length=80)
    timezone: str = Field("UTC", max_length=64)
    claim_key: ClaimSecret | None = None


class TimezoneBody(BaseModel):
    timezone: str = Field(min_length=1, max_length=64)


class PlantBody(BaseModel):
    skill_id: str


class PracticeBody(BaseModel):
    concept_id: str


class CheckBody(BaseModel):
    concept_id: str | None = None


class HelpBody(BaseModel):
    # The rung count the learner's screen showed. A repeated or stale request opens nothing more.
    opened: int = Field(ge=0, le=3, strict=True)


class AnswerBody(BaseModel):
    choice_id: str = Field(min_length=1, max_length=16)


class NudgeBody(BaseModel):
    action: Literal["pause", "remove", "resume"]
    # Remove asks first while the concept has held fewer than two checks; the second request confirms.
    confirm: bool = False
    # How long Pause lasts. A week when left out, so older pages keep working.
    length: Literal["week", "month"] = "week"


class MapLinkBody(BaseModel):
    concept: str = Field(min_length=1, max_length=64)
    builds_on: str = Field(min_length=1, max_length=64)


class MapBody(BaseModel):
    # The area being built; its concepts' links are replaced. Omit to replace every link for the skill.
    block: str | None = Field(default=None, max_length=64)
    links: list[MapLinkBody] = Field(default_factory=list, max_length=200)


class ClockBody(BaseModel):
    days: float = Field(ge=0, le=400)


# ------------------------------------------------------------------ helpers


def learner_or_404(session: Session, learner_id: str) -> Learner:
    learner = session.get(Learner, learner_id)
    if learner is None:
        raise HTTPException(404, "No such learner.")
    return learner


def lock_learner(session: Session, learner_id: str) -> Learner:
    if session.get_bind().dialect.name == "sqlite":
        # SQLite needs a write before any reads in this transaction to serialize writers.
        statement = update(Learner).where(Learner.id == learner_id).values(
            clock_offset_days=Learner.clock_offset_days,
        ).returning(Learner)
    else:
        statement = select(Learner).where(Learner.id == learner_id).with_for_update()
    learner = session.scalar(statement)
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
    made = {"id": learner.id, "name": learner.name, "timezone": learner.timezone}
    if body.claim_key:
        accounts.keep_claim_key(session, learner.id, body.claim_key)
    return made


@app.post("/api/learners/{learner_id}/claim-key")
def claim_key(learner_id: str, body: ClaimBody, session: SessionDep) -> dict[str, bool]:
    """For gardens started without a key: the first browser already holding one gives it its key."""
    learner = lock_learner(session, learner_id)
    kept = accounts.keep_claim_key(session, learner.id, body.claim_key)
    if kept is None:  # not a refusal: the browser keeps its key and sends it again
        raise HTTPException(503, "Couldn't keep that just now.")
    return {"kept": kept}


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


@app.get("/api/learners/{learner_id}/evidence")
def get_evidence(
    learner_id: Annotated[str, Path(pattern=r"^[0-9a-f]{32}$")],
    response: Response,
    session: SessionDep,
    now: NowDep,
) -> dict[str, Any]:
    """Read-only audit of every closed check and each concept's record, for the pilot analysis."""
    learner = learner_or_404(session, learner_id)
    response.headers["Cache-Control"] = "no-store"
    return evidence.learner_evidence(session, learner, loop.learner_now(learner, now))


@app.post("/api/learners/{learner_id}/beds", status_code=201)
def plant(learner_id: str, body: PlantBody, session: SessionDep, now: NowDep) -> dict[str, Any]:
    learner = lock_learner(session, learner_id)
    t = loop.learner_now(learner, now)
    loop.plant_skill(session, learner, body.skill_id, t)
    plot = loop.skill_plot(session, learner, SKILLS[body.skill_id], t)
    session.commit()
    return plot


@app.get("/api/learners/{learner_id}/skills/{skill_id}")
def get_plot(learner_id: str, skill_id: str, session: SessionDep, now: NowDep) -> dict[str, Any]:
    learner = learner_or_404(session, learner_id)
    skill = get_skill(skill_id)
    if skill is None:
        raise HTTPException(404, "No such skill.")
    return loop.skill_plot(session, learner, skill, loop.learner_now(learner, now))


@app.put("/api/learners/{learner_id}/skills/{skill_id}/map")
def save_map(
    learner_id: str, skill_id: str, body: MapBody, session: SessionDep, now: NowDep
) -> dict[str, Any]:
    """Keep the links the learner built in their own map of this skill (guided building)."""
    learner = lock_learner(session, learner_id)
    plot = loop.save_map(
        session, learner, skill_id, body.block, [(link.concept, link.builds_on) for link in body.links],
        loop.learner_now(learner, now),
    )
    session.commit()
    return plot


@app.post("/api/learners/{learner_id}/practice", status_code=201)
def practice(learner_id: str, body: PracticeBody, session: SessionDep, now: NowDep) -> dict[str, Any]:
    learner = lock_learner(session, learner_id)
    item = loop.start_practice(session, learner, body.concept_id, loop.learner_now(learner, now))
    session.commit()
    return item


@app.post("/api/learners/{learner_id}/checks", status_code=201)
def check(learner_id: str, body: CheckBody, session: SessionDep, now: NowDep) -> dict[str, Any]:
    learner = lock_learner(session, learner_id)
    item = loop.start_check(session, learner, body.concept_id, loop.learner_now(learner, now))
    session.commit()
    return item


@app.post("/api/learners/{learner_id}/concepts/{concept_id}/nudge")
def nudge(
    learner_id: str, concept_id: str, body: NudgeBody, session: SessionDep, now: NowDep
) -> dict[str, Any]:
    """Answer a recall nudge with Pause, Remove or bring it back. Recall itself starts a check."""
    learner = lock_learner(session, learner_id)
    plot = loop.answer_nudge(
        session,
        learner,
        concept_id,
        body.action,
        loop.learner_now(learner, now),
        confirm=body.confirm,
        length=body.length,
    )
    session.commit()
    return plot


@app.post("/api/learners/{learner_id}/skills/{skill_id}/nudge")
def skill_nudge(
    learner_id: str, skill_id: str, body: NudgeBody, session: SessionDep, now: NowDep
) -> dict[str, Any]:
    """Pause a whole skill for a week or a month, remove it from recall, or bring it back."""
    learner = lock_learner(session, learner_id)
    plot = loop.answer_skill_nudge(
        session,
        learner,
        skill_id,
        body.action,
        loop.learner_now(learner, now),
        confirm=body.confirm,
        length=body.length,
    )
    session.commit()
    return plot


@app.get("/api/learners/{learner_id}/items/{item_id}")
def get_item(learner_id: str, item_id: str, session: SessionDep) -> dict[str, Any]:
    learner = learner_or_404(session, learner_id)
    return loop.get_item(session, learner, item_id)


@app.post("/api/learners/{learner_id}/items/{item_id}/help")
def help_rung(
    learner_id: str, item_id: str, body: HelpBody, session: SessionDep, now: NowDep
) -> dict[str, Any]:
    learner = lock_learner(session, learner_id)
    item = loop.open_help(
        session, learner, item_id, loop.learner_now(learner, now), expected_rung=body.opened
    )
    session.commit()
    return item


@app.post("/api/learners/{learner_id}/items/{item_id}/answer")
def answer(
    learner_id: str, item_id: str, body: AnswerBody, session: SessionDep, now: NowDep
) -> dict[str, Any]:
    learner = lock_learner(session, learner_id)
    result = loop.submit_answer(session, learner, item_id, body.choice_id, loop.learner_now(learner, now))
    session.commit()
    return result


class AccountBody(BaseModel):
    # Supabase Auth's access token from the Google sign-in, used once to learn the user id; never stored.
    access_token: str = Field(min_length=10, max_length=8192)
    claim_key: str | None = Field(default=None, max_length=128)
    borrowed: bool = False  # this browser got the garden from a link


class ReminderBody(BaseModel):
    # Only the browsers' own push services: the daily job POSTs to this address (review F22).
    endpoint: str = Field(min_length=10, max_length=1024, pattern=reminders.PUSH_ENDPOINT)
    p256dh: str = Field(default="", max_length=256)
    auth: str = Field(default="", max_length=64)


class SentBody(BaseModel):
    sent: list[int] = Field(default_factory=list, max_length=10_000)
    gone: list[int] = Field(default_factory=list, max_length=10_000)


@app.get("/api/sign-in")
def sign_in_config() -> dict[str, Any]:
    """What the browser needs to start a Google sign-in. Off until the founder sets Supabase up."""
    s = get_settings()
    if not accounts.sign_in_enabled():
        return {"enabled": False}
    assert s.supabase_url is not None and s.supabase_publishable_key is not None
    return {
        "enabled": True,
        "supabase_url": str(s.supabase_url).rstrip("/"),
        # A publishable key is meant for browsers; it grants nothing without row-level access rules.
        "publishable_key": s.supabase_publishable_key.get_secret_value(),
    }


@app.post("/api/learners/{learner_id}/account")
def save_to_account(learner_id: str, body: AccountBody, session: SessionDep) -> dict[str, Any]:
    """Save this device's garden to a Google sign-in, or merge it into the garden already saved there."""
    user_id = accounts.user_id_for(body.access_token)
    learner = lock_learner(session, learner_id)
    try:
        result = accounts.link(session, learner, user_id, body.claim_key, body.borrowed)
        session.commit()
    except IntegrityError:
        # Two first sign-ins to one new account at once: the other device made it; merge into it (review F23).
        session.rollback()
        learner = lock_learner(session, learner_id)
        result = accounts.link(session, learner, user_id, body.claim_key, body.borrowed)
        session.commit()
    return result


@app.post("/api/learners/{learner_id}/account/delete")
def delete_account(learner_id: str, body: AccountBody, session: SessionDep) -> dict[str, Any]:
    """Delete the account, its garden on every device and the sign-in itself, after a fresh Google sign-in."""
    user_id = accounts.user_id_for(body.access_token)
    learner = lock_learner(session, learner_id)
    result = accounts.delete_account(session, learner, user_id)
    session.commit()
    return result


@app.get("/api/learners/{learner_id}/reminders")
def reminder_status(learner_id: str, session: SessionDep, endpoint: str | None = None) -> dict[str, Any]:
    learner = learner_or_404(session, learner_id)
    return reminders.status(session, learner, endpoint)


@app.post("/api/learners/{learner_id}/reminders")
def reminders_on(learner_id: str, body: ReminderBody, session: SessionDep) -> dict[str, Any]:
    learner = lock_learner(session, learner_id)
    result = reminders.subscribe(session, learner, body.endpoint, body.p256dh, body.auth)
    session.commit()
    return result


@app.post("/api/learners/{learner_id}/reminders/off")
def reminders_off(learner_id: str, body: ReminderBody, session: SessionDep) -> dict[str, Any]:
    learner = lock_learner(session, learner_id)
    result = reminders.unsubscribe(session, learner, body.endpoint)
    session.commit()
    return result


def reminder_job(x_reminder_secret: Annotated[str | None, Header()] = None) -> None:
    """Only the web app's daily job, holding the shared secret, may list devices or mark them sent."""
    secret = get_settings().reminder_secret
    if secret is None or x_reminder_secret is None:
        raise HTTPException(status_code=404, detail="Not found.")
    # Bytes, so a header with non-ASCII characters is refused like any wrong secret (review F21).
    if not hmac.compare_digest(secret.get_secret_value().encode(), x_reminder_secret.encode()):
        raise HTTPException(status_code=404, detail="Not found.")


@app.get("/api/internal/reminders", dependencies=[Depends(reminder_job)])
def reminders_due(session: SessionDep, now: NowDep) -> dict[str, Any]:
    return {"devices": reminders.due(session, now)}


@app.post("/api/internal/reminders/sent", dependencies=[Depends(reminder_job)])
def reminders_sent(body: SentBody, session: SessionDep, now: NowDep) -> dict[str, int]:
    result = reminders.sent(session, now, body.sent, body.gone)
    session.commit()
    return result


@app.post("/api/learners/{learner_id}/clock")
def advance_clock(learner_id: str, body: ClockBody, session: SessionDep, now: NowDep) -> dict[str, Any]:
    """Demo only: move this learner's clock forward to watch plants grow and fade."""
    if not get_settings().allow_time_travel:
        raise HTTPException(403, "Time travel is switched off on this server.")
    learner = lock_learner(session, learner_id)
    learner.clock_offset_days += body.days
    session.commit()
    return {"offset_days": learner.clock_offset_days, "now": loop.learner_now(learner, now)}


@app.post("/api/learners/{learner_id}/workbench/commands")
def workbench_command(
    learner_id: Annotated[str, Path(pattern=r"^[0-9a-f]{32}$")],
    command: workbench.Command,
    idempotency_key: Annotated[str, Header(pattern=r"^[A-Za-z0-9._-]{1,64}$")],
    response: Response,
    session: SessionDep,
    now: NowDep,
) -> dict[str, Any]:
    response.headers["Cache-Control"] = "no-store"
    return apply_workbench_run(session, learner_id, idempotency_key, command, now)


@app.post("/api/learners/{learner_id}/coach/commands")
def coach_command(
    learner_id: Annotated[str, Path(pattern=r"^[0-9a-f]{32}$")],
    command: coach.Command,
    idempotency_key: Annotated[str, Header(pattern=r"^[A-Za-z0-9._-]{1,64}$")],
    response: Response,
    session: SessionDep,
    now: NowDep,
) -> dict[str, Any]:
    """One turn of the conversation. Returns the whole sitting, so a client never has to merge."""
    response.headers["Cache-Control"] = "no-store"
    key = (learner_id, idempotency_key)
    heard = None
    if isinstance(command, coach.Say) and get_settings().practice_api_key:
        # Read what the model needs, then release the transaction before waiting on it.
        learner = learner_or_404(session, learner_id)
        asked = None
        if session.get(WorkbenchRun, key) is None:
            asked = coach.hear(session, learner, command.text, loop.learner_now(learner, now))
        session.rollback()
        if asked is not None:
            reading = coach_model.read(command.text, asked[1])
            heard = coach.Heard(reading, asked[0] or None) if reading else None

    command_data = command.model_dump(mode="json")
    with session.begin():
        learner = lock_learner(session, learner_id)
        previous = session.get(WorkbenchRun, key)
        if previous is not None:
            if previous.command != command_data:
                raise loop.Conflict("This run ID was already used for a different action.", "run-conflict")
            return previous.response
        snapshot = coach.execute(session, learner, command, loop.learner_now(learner, now), heard)
        session.add(WorkbenchRun(
            learner_id=learner_id, run_id=idempotency_key, command=command_data, response=snapshot,
        ))
        return snapshot


@app.post("/api/learners/{learner_id}/workbench", response_class=StreamingResponse)
def workbench_run(
    learner_id: Annotated[str, Path(pattern=r"^[0-9a-f]{32}$")],
    body: RunAgentInput,
    session: SessionDep,
    now: NowDep,
) -> StreamingResponse:
    if body.thread_id != learner_id or not 1 <= len(body.run_id) <= 64:
        raise HTTPException(400, "Invalid Workbench thread or run ID.")
    encoder = EventEncoder()

    def events() -> Iterator[str]:
        yield encoder.encode(RunStartedEvent(thread_id=body.thread_id, run_id=body.run_id))
        try:
            command = workbench_commands.validate_python(body.forwarded_props)
            response = apply_workbench_run(session, learner_id, body.run_id, command, now)
        except ValidationError:
            yield encoder.encode(RunErrorEvent(code="invalid-command", message="Invalid Workbench command."))
            return
        except loop.LoopError as exc:
            yield encoder.encode(RunErrorEvent(code=exc.code, message=str(exc)))
            return
        except HTTPException as exc:
            yield encoder.encode(RunErrorEvent(code="learner-not-found", message=exc.detail))
            return
        except Exception:
            logger.exception("Workbench run failed")
            yield encoder.encode(RunErrorEvent(code="workbench-error", message="Couldn't load the exercise."))
            return

        for message in response["messages"]:
            yield encoder.encode(CustomEvent(name=workbench.A2UI_EVENT, value=message))
        yield encoder.encode(StateSnapshotEvent(snapshot=response["state"]))
        yield encoder.encode(RunFinishedEvent(thread_id=body.thread_id, run_id=body.run_id))

    return StreamingResponse(events(), media_type=encoder.get_content_type(), headers={
        "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no",
    })


def apply_workbench_run(
    session: Session, learner_id: str, run_id: str, command: workbench.Command, now: datetime,
) -> dict[str, Any]:
    preferred_seed = None
    key = (learner_id, run_id)
    if isinstance(command, workbench.Practice) and get_settings().practice_api_key:
        # Release the read transaction before waiting on the optional external model.
        learner_or_404(session, learner_id)
        already_applied = session.get(WorkbenchRun, key) is not None
        session.rollback()
        found = find_concept(command.conceptId)
        if not already_applied and found is not None:
            preferred_seed = practice_planner.preferred_practice_seed(found[1])

    command_data = command.model_dump(mode="json")
    with session.begin():
        learner = lock_learner(session, learner_id)
        previous = session.get(WorkbenchRun, key)
        if previous is not None:
            if previous.command != command_data:
                raise loop.Conflict("This run ID was already used for a different action.", "run-conflict")
            return previous.response
        learner_time = loop.learner_now(learner, now)
        response = workbench.execute(session, learner, command, learner_time, preferred_seed)
        session.add(WorkbenchRun(
            learner_id=learner_id, run_id=run_id, command=command_data, response=response,
        ))
        return response
