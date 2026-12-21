"""Workbench commands and their A2UI 1.0 surfaces, independent of transport."""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Any, Literal

from fastapi.encoders import jsonable_encoder
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Attempt, Learner
from . import loop

CATALOG_ID = "https://learningto.app/catalogs/workbench/v1"
A2UI_EVENT = "a2ui"
ItemId = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{32}$")]
ConceptId = Annotated[str, StringConstraints(min_length=1, max_length=64)]
ChoiceId = Annotated[str, StringConstraints(min_length=1, max_length=16)]


class CommandModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Practice(CommandModel):
    operation: Literal["practice"]
    conceptId: ConceptId


class Check(CommandModel):
    operation: Literal["check"]
    conceptId: ConceptId | None = None


class HelpContext(CommandModel):
    itemId: ItemId
    opened: int = Field(ge=0, le=3, strict=True)


class AnswerContext(CommandModel):
    itemId: ItemId
    choiceId: ChoiceId


class ActionDetails(CommandModel):
    surfaceId: str = Field(max_length=64)
    sourceComponentId: str = Field(max_length=32)
    timestamp: AwareDatetime


class HelpAction(ActionDetails):
    name: Literal["open-help"]
    context: HelpContext


class AnswerAction(ActionDetails):
    name: Literal["submit-answer", "skip-answer"]
    context: AnswerContext


class Interaction(CommandModel):
    operation: Literal["action"]
    version: Literal["1.0"]
    action: Annotated[HelpAction | AnswerAction, Field(discriminator="name")]


Command = Annotated[Practice | Check | Interaction, Field(discriminator="operation")]

# The exact result and item keys apps/web/lib/api/workbench.ts accepts. Its schema is strict, so any
# other key the learning loop adds to its REST views must stay out of Workbench state. The web takes
# `fresh` only as a boolean and `gap_days` as a number or null, and both only matter for checks.
RESULT_KEYS = (
    "correct", "resolved", "outcome", "why", "memory_started", "wrong_tries", "help_used", "solution",
    "answer_id", "stability_before", "stability_after", "next_due_at", "next", "fresh", "gap_days",
)
ITEM_KEYS = ("id", "skill_id", "concept_id", "concept_title", "purpose", "resolved")
CHECK_ITEM_KEYS = ("fresh", "gap_days")


def _state_item(item: dict[str, Any]) -> dict[str, Any]:
    state = {key: item[key] for key in ITEM_KEYS}
    if item["purpose"] == "check":
        state.update({key: item[key] for key in CHECK_ITEM_KEYS})
    if state.get("fresh", False) is None:
        del state["fresh"]
    return state


def _action(name: str, context: dict[str, Any]) -> dict[str, Any]:
    return {"event": {"name": name, "context": context}}


def _surface(surface_id: str, components: list[dict[str, Any]], data: dict[str, Any]) -> list[dict]:
    return [
        {"version": "1.0", "createSurface": {"surfaceId": surface_id, "catalogId": CATALOG_ID}},
        {"version": "1.0", "updateDataModel": {"surfaceId": surface_id, "path": "/", "value": data}},
        {"version": "1.0", "updateComponents": {"surfaceId": surface_id, "components": components}},
    ]


def _exercise(item: dict, ruled_out: list[str], answer_id: str | None) -> list[dict]:
    item_id = item["id"]
    is_check = item["purpose"] == "check"
    figure = item["figure"]
    figures = {
        "staff": {"component": "StaffFigure", "figure": figure},
        "text": {"component": "TextFigure", "text": figure.get("text")},
    }
    if item["figure_kind"] not in figures:
        raise ValueError("The exercise has an unregistered figure type.")

    options = {
        "id": "choices", "component": "AnswerChoices",
        "choices": item["choices"], "selection": {"@path": "/choice"},
        "ruledOut": ruled_out, "correctId": answer_id, "resolved": item["resolved"],
        "submitLabel": "Submit" if is_check else "Check answer",
        "submit": _action("submit-answer", {"itemId": item_id, "choiceId": {"@path": "/choice"}}),
    }
    if is_check:
        options["skip"] = _action("skip-answer", {"itemId": item_id, "choiceId": loop.DONT_KNOW})
    messages = _surface(f"exercise-{item_id}", [
        {"id": "root", "component": "Stack", "children": ["prompt", "figure", "choices"]},
        {"id": "prompt", "component": "ExercisePrompt", "text": {"@path": "/prompt"},
         "context": item["concept_title"], "mode": item["purpose"]},
        {"id": "figure", **figures[item["figure_kind"]]},
        options,
    ], {"prompt": item["prompt"], "choice": ""})
    if not is_check:
        messages.extend(_surface(f"help-{item_id}", [{
            "id": "root", "component": "HelpLadder", "opened": item["help_rung"],
            "rungs": item["help"], "resolved": item["resolved"],
            "openHelp": _action("open-help", {"itemId": item_id, "opened": item["help_rung"]}),
        }], {}))
    return messages


def interact(session: Session, learner: Learner, command: Interaction, now: datetime) -> tuple[dict, Any]:
    action = command.action
    item_id = action.context.itemId
    if isinstance(action, HelpAction):
        if action.surfaceId != f"help-{item_id}" or action.sourceComponentId != "root":
            raise loop.LoopError("This help action is invalid.", "invalid-action")
        return loop.open_help(session, learner, item_id, now, expected_rung=action.context.opened), None

    if action.surfaceId != f"exercise-{item_id}" or action.sourceComponentId != "choices":
        raise loop.LoopError("This answer action is invalid.", "invalid-action")
    choice_id = action.context.choiceId
    if (action.name == "skip-answer") != (choice_id == loop.DONT_KNOW):
        raise loop.LoopError("This answer action is invalid.", "invalid-action")
    result = loop.submit_answer(session, learner, item_id, choice_id, now)
    item = result.pop("item")
    if result["correct"]:
        result["answer_id"] = choice_id
    return item, {key: result[key] for key in RESULT_KEYS if key in result and not (
        key == "fresh" and result[key] is None
    )}


def execute(
    session: Session, learner: Learner, command: Command, now: datetime, preferred_seed: int | None,
) -> dict[str, Any]:
    result = None
    if isinstance(command, Practice):
        item = loop.start_practice(session, learner, command.conceptId, now, preferred_seed=preferred_seed)
    elif isinstance(command, Check):
        item = loop.start_check(session, learner, command.conceptId, now)
    else:
        item, result = interact(session, learner, command, now)

    ruled_out = ruled_out_choices(session, item["id"]) if isinstance(command, Interaction) else []
    return render(item, result, ruled_out)


def ruled_out_choices(session: Session, item_id: str) -> list[str]:
    return list(dict.fromkeys(session.scalars(select(Attempt.choice_id).where(
        Attempt.item_id == item_id, ~Attempt.correct, Attempt.choice_id != loop.DONT_KNOW,
    ).order_by(Attempt.id))))


def render(item: dict[str, Any], result: dict[str, Any] | None, ruled_out: list[str]) -> dict[str, Any]:
    """The state and A2UI surfaces for one problem, shared by the Workbench and the coach."""
    return jsonable_encoder({
        "state": {"item": _state_item(item), "result": result, "ruledOut": ruled_out},
        "messages": _exercise(item, ruled_out, result.get("answer_id") if result else None),
    })
