"""The coach: one conversation that serves problems, helps, and decides what comes next.

The coach never grades and never schedules. Problems, answers, help and checks all go through
`loop`, so a problem solved in the conversation counts exactly as it does anywhere else.

What the coach adds is pacing, by rules a learner can read and override:

  * Help comes at one of three settings, per concept, for this sitting.
      0 shown    a worked example first, then a similar problem
      1 started  the key idea is open from the start
      2 alone    nothing is offered until asked for
  * It starts from the record: never tried = shown, last solved alone = alone, otherwise started.
  * It moves on what just happened. After an example, one clean solve moves to alone, because that
    problem had no help open. From started, two clean solves in a row. Two misses in a row add help.
    Asking for help resets the run and moves nothing.
  * Two solves alone in a row end the drill: the coach suggests something else until the check.
  * A learner's own choice of setting applies at once. It is a preference, never evidence of skill.
  * During a check the coach is silent and the conversation is folded away, because earlier
    explanations could answer it. Going back to explanations of that concept closes the check.

These thresholds are pilot defaults, not findings: docs/science/2026-12-adaptive-chat.md.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Annotated, Any, Literal

from fastapi.encoders import jsonable_encoder
from pydantic import Field, StringConstraints
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..content.catalog import SKILLS, find_concept, get_skill
from ..content.items import Item, generate_verified
from ..models import Attempt, Bed, CoachSession, CoachTurn, Learner, ServedItem
from . import coach_model, coach_words, loop, workbench

SITTING_GAP = timedelta(hours=6)
SHOWN, STARTED, ALONE = 0, 1, 2
CLEAN_TO_FADE = 2
MISSES_TO_ADD = 2
ENOUGH_ALONE = 2
# The checks left in a run the learner started, kept with the coach's support state (review F1).
RUN = "_run"
HINT_LABELS = ("Give me a hint", "Walk me through it", "Show me the answer")
GREETING = "What would you like to be able to do?"


class Open(workbench.CommandModel):
    operation: Literal["open"]
    conceptId: workbench.ConceptId | None = None


class Say(workbench.CommandModel):
    operation: Literal["say"]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class SetSupport(workbench.CommandModel):
    operation: Literal["support"]
    level: Literal[0, 1, 2]


class Move(workbench.CommandModel):
    operation: Literal["move"]
    move: Literal["next", "hint", "check", "leave-check", "stop", "go", "plant"]
    conceptId: workbench.ConceptId | None = None
    skillId: workbench.ConceptId | None = None


Command = Annotated[
    Open | Say | SetSupport | Move | workbench.Interaction, Field(discriminator="operation")
]


@dataclass(frozen=True)
class Heard:
    """A model's reading of a message, tied to the problem that was open when it was read."""

    reading: coach_model.Reading
    active_item_id: str | None


def _move(
    label: str, move: str, *, primary: bool = False, detail: str | None = None, **context: str
) -> dict[str, Any]:
    """One thing the learner can do next. `detail` says more, for the choices that open a sitting."""
    return {
        "label": label,
        "detail": detail,
        "primary": primary,
        # "place" moves go somewhere else; the screen keeps them apart from what acts on this problem.
        "group": "place" if move in ("go", "plant") else "here",
        "command": {"operation": "move", "move": move, **context},
    }


def _listed(names: list[str]) -> str:
    """Up to three names in a sentence's order, then how many more."""
    if len(names) > 3:
        names = [*names[:2], f"{len(names) - 2} more"]
    return names[0] if len(names) == 1 else f"{', '.join(names[:-1])} and {names[-1]}"


CHOICE_LINE = "I can't talk about the choices while this one is open. Ask me again once it's done."


def found_skill_title(concept_id: str | None) -> str:
    found = find_concept(concept_id or "")
    return found[0].title if found else "This"


def _mid_sentence(title: str) -> str:
    """`Lines and spaces` reads `lines and spaces` inside a sentence; `C position` stays."""
    return title[0].lower() + title[1:] if title[1:2].islower() else title


def current(session: Session, learner: Learner, now: datetime) -> CoachSession | None:
    row = session.scalar(
        select(CoachSession)
        .where(CoachSession.learner_id == learner.id)
        .order_by(CoachSession.updated_at.desc(), CoachSession.started_at.desc())
        .limit(1)
    )
    return row if row is not None and now - row.updated_at < SITTING_GAP else None


def hear(
    session: Session, learner: Learner, text: str, now: datetime
) -> tuple[str, coach_model.Context] | None:
    """What to ask the model about this message, or None when the rules already understand it."""
    row = current(session, learner, now)
    if row is None or row.concept_id is None:
        return None
    talk = Talk(session, learner, row, now)
    served = talk.active()
    if served is not None and served.purpose == "check":
        return None
    item = loop._rebuild(served) if served else None
    if item and coach_words.typed_choice(text, item.public()["choices"]):
        return None
    # Short plain requests need no model; questions and longer messages are where it can help.
    if coach_words.agrees(text) or (
        coach_words.intent(text) not in ("explain", "unclear") and len(text.split()) <= 8
    ):
        return None
    rungs = item.help[: max(1, served.help_rung)] if item and served else talk.lesson().help[:1]
    return row.active_item_id or "", coach_model.Context(
        coach={"app": "LearningTo", "model": get_settings().practice_model},
        concept=talk.title(),
        lesson=[line for rung in rungs for line in (rung.title, *rung.steps)],
        problem=(
            None
            if item is None
            else {
                "prompt": item.prompt,
                "figure": item.figure,
                "choices": [c.label for c in item.choices],
            }
        ),
    )


def execute(
    session: Session,
    learner: Learner,
    command: Command,
    now: datetime,
    heard: Heard | None = None,
) -> dict[str, Any]:
    row = current(session, learner, now)
    fresh = row is None
    if row is None:
        row = CoachSession(learner_id=learner.id, support={}, moves=[], started_at=now, updated_at=now)
        session.add(row)
        session.flush()
    talk = Talk(session, learner, row, now)

    if isinstance(command, Open):
        talk.open(command.conceptId, fresh)
    elif fresh:
        # The sitting ended while this screen was open: start again rather than act on what is gone.
        talk.open(None, True)
    elif isinstance(command, Say):
        talk.say(command.text, heard)
    elif isinstance(command, SetSupport):
        talk.set_support(command.level)
    elif isinstance(command, Move):
        talk.move(command)
    else:
        talk.act(command)

    row.updated_at = now
    session.flush()
    return talk.snapshot()


class Talk:
    def __init__(self, session: Session, learner: Learner, row: CoachSession, now: datetime) -> None:
        self.session, self.learner, self.row, self.now = session, learner, row, now
        self.planted: str | None = None  # a skill this turn planted, named in the line that starts it

    # -------------------------------------------------------------- reading state

    def active(self) -> ServedItem | None:
        served = (
            self.session.get(ServedItem, self.row.active_item_id) if self.row.active_item_id else None
        )
        return served if served is not None and served.resolved_at is None else None

    def title(self, concept_id: str | None = None) -> str:
        found = find_concept(concept_id or self.row.concept_id or "")
        return found[1].title if found else ""

    def lesson(self) -> Item:
        """A problem whose authored help explains this concept: the last one served, else a new one."""
        served = self.session.scalar(
            select(ServedItem)
            .where(
                ServedItem.learner_id == self.learner.id,
                ServedItem.concept_id == self.row.concept_id,
                ServedItem.purpose != "check",
            )
            .order_by(ServedItem.served_at.desc())
            .limit(1)
        )
        if served is not None:
            return loop._rebuild(served)
        return generate_verified(find_concept(self.row.concept_id)[1], 1)

    def support(self, concept_id: str | None = None) -> dict[str, Any]:
        concept_id = concept_id or self.row.concept_id
        saved = self.row.support.get(concept_id)
        return dict(saved) if saved else self._opening_support(concept_id)

    def _opening_support(self, concept_id: str) -> dict[str, Any]:
        last = self.session.scalar(
            select(Attempt)
            .where(Attempt.learner_id == self.learner.id, Attempt.concept_id == concept_id)
            .order_by(Attempt.at.desc(), Attempt.id.desc())
            .limit(1)
        )
        if last is None:
            level, reason = SHOWN, "This is new to you, so you see one worked out first."
        elif last.outcome == "alone":
            level, reason = ALONE, "You solved your last one on your own."
        elif last.kind == "check":
            level, reason = STARTED, "Your last check missed this one, so you start with the key idea."
        else:
            level, reason = STARTED, "Your last one took some help, so you start with the key idea."
        return {
            "level": level,
            "reason": reason,
            "chosen": False,
            "clean": 0,
            "misses": 0,
            "alone": 0,
            "given": 0,
        }

    def _keep(self, state: dict[str, Any], concept_id: str | None = None) -> None:
        # A new dict, so the JSON column sees the change.
        self.row.support = {**self.row.support, (concept_id or self.row.concept_id): state}

    # -------------------------------------------------------------- writing turns

    def add(self, kind: str, body: dict[str, Any], role: str = "coach") -> None:
        self.session.add(
            CoachTurn(
                session_id=self.row.id,
                concept_id=self.row.concept_id,
                role=role,
                kind=kind,
                body=jsonable_encoder(body),
                at=self.now,
            )
        )
        self.session.flush()

    def tell(self, text: str, source: str = "authored") -> None:
        self.add("text", {"text": text, "source": source})

    def notice(self, text: str | None) -> None:
        """Say what a setting change means. A new notice replaces any earlier one since the learner last
        answered or wrote, so toggling a setting back and forth leaves one line, for the latest choice.
        With no text it only clears them, for a change whose help arrives with its own caption."""
        recent = self.session.scalars(
            select(CoachTurn)
            .where(CoachTurn.session_id == self.row.id)
            .order_by(CoachTurn.id.desc())
            .limit(40)
        ).all()
        for turn in recent:
            if turn.role == "learner" or turn.kind in ("task", "check"):
                break
            if turn.kind == "text" and turn.body.get("notice"):
                self.session.delete(turn)
        self.session.flush()
        if text:
            self.add("text", {"text": text, "source": "authored", "notice": True})

    # -------------------------------------------------------------- opening and moving

    def open(self, concept_id: str | None, fresh: bool) -> None:
        if concept_id and concept_id != self.row.concept_id:
            open_check = self.active()
            if open_check is not None and open_check.purpose == "check":
                self._unfold()
            self.go(concept_id)
        elif fresh or not self.row.moves and self.active() is None:
            self.greet()

    def greet(self) -> None:
        garden = loop.garden(self.session, self.learner, self.now)
        if not garden["beds"]:
            self.tell(GREETING)
            # One primary: the first skill, so a first-time learner has one obvious place to start.
            self.row.moves = [
                _move(s["title"], "plant", primary=i == 0, detail=s["summary"], skillId=s["id"])
                for i, s in enumerate(garden["catalog"][:4])
            ]
            return
        due, new = garden["due"], self._suggest(garden)
        self.row.support = {k: v for k, v in self.row.support.items() if k != RUN}
        if due:
            waiting = f" {garden['waiting']} more can wait." if garden["waiting"] else ""
            self.tell(
                ("One check is ready: one question, no help." if len(due) == 1
                 else f"{len(due)} checks are ready: one question each, no help.") + waiting
            )
            names = [c["title"] for c in due]
            start = "Start the check" if len(due) == 1 else f"Start {len(due)} checks"
            self.row.moves = [_move(start, "check", primary=True, detail=_listed(names))]
            if new:
                self.row.moves += [
                    _move("Practise instead", "go", detail=self.title(new), conceptId=new)
                ]
        elif new:
            self.go(new)
        else:
            # An away skill's check is ready but not pressed on the learner; name it in one short line, so the
            # coach never says "nothing is waiting" while Home shows it (review N16, acceptance A3).
            away = garden.get("away") or []
            if away:
                a = away[0]
                self.tell(
                    f"Nothing else is waiting. {a['title']} has a check ready whenever you want it, after"
                    f" {a['days_away']} days away."
                )
            else:
                self.tell(
                    "Nothing is waiting for you today. You can practise something you know, or come back for"
                    " the next check."
                )
            known = [
                c["id"]
                for b in garden["beds"]
                if not b["paused_until"] and not b["removed"]
                for c in b["concepts"]
                if c["memory"]
            ][:3]
            self.row.moves = [
                _move(self.title(c), "go", detail=find_concept(c)[1].summary, conceptId=c) for c in known
            ]

    def _suggest(self, garden: dict[str, Any] | None = None) -> str | None:
        """What to practise next: a concept whose last check missed, else the next one not started."""
        garden = garden or loop.garden(self.session, self.learner, self.now)
        concepts = [
            c
            for bed in garden["beds"]
            if not bed["paused_until"] and not bed["removed"]  # a resting skill leads nowhere
            for c in bed["concepts"]
            if c["id"] != self.row.concept_id
        ]
        for c in concepts:
            last = c["attempts"][-1] if c["attempts"] else None
            if last and last["kind"] == "check" and last["outcome"] == "not-yet" and not c["due"]:
                return c["id"]
        return next((c["id"] for c in concepts if c["suggested"]), None)

    def _is_due(self, concept_id: str) -> bool:
        memory = loop._memory(self.session, self.learner.id, concept_id)
        return (
            memory is not None
            and self.now >= memory.due_at
            and self.now - loop.last_exposure(memory) >= loop.MIN_CHECK_GAP
        )

    def go(self, concept_id: str) -> None:
        found = find_concept(concept_id)
        if found is None or not found[0].available:
            raise loop.NotFound("No such concept.", "concept-not-found")
        skill, spec = found
        self.row.concept_id, self.row.active_item_id = concept_id, None
        planted = self.session.scalar(
            select(Bed.id).where(Bed.learner_id == self.learner.id, Bed.skill_id == skill.id)
        )
        if planted is None:
            self.tell(
                f"{spec.title} is part of {skill.title}, which isn't in your garden yet. Plant it and "
                "we can start. Nothing is planted until you choose."
            )
            self.row.moves = [
                _move(
                    f"Plant {skill.title} and start",
                    "plant",
                    primary=True,
                    skillId=skill.id,
                    conceptId=concept_id,
                )
            ]
        elif self._is_due(concept_id):
            self.tell(f"A check on {spec.title} is ready: one question, no help.")
            self.row.moves = [
                _move("Take the check", "check", primary=True, conceptId=concept_id),
                _move("Practise first", "next"),
            ]
        else:
            if self.planted:
                # One line, not two: what just happened and where it starts (review F1, 2026-12-22).
                self.tell(f"{self.planted} is planted. First, {_mid_sentence(spec.title)}.")
            else:
                self.tell(f"Let's work on {_mid_sentence(spec.title)}. {spec.summary}")
            self.serve()

    def move(self, command: Move) -> None:
        served = self.active()
        in_check = served is not None and served.purpose == "check"
        if in_check and command.move not in ("leave-check", "check"):
            raise loop.Conflict("Answer the check first, or go back to the conversation.", "check-open")
        if command.move == "next":
            self._need_concept()
            self.serve()
        elif command.move == "hint":
            self.hint()
        elif command.move == "check":
            self.check(command.conceptId)
        elif command.move == "leave-check":
            self._unfold()
        elif command.move == "stop":
            self.stop()
        elif command.move == "go":
            if command.conceptId is None:
                raise loop.LoopError("Choose a concept.", "bad-move")
            self.go(command.conceptId)
        else:
            skill = get_skill(command.skillId or "")
            if skill is None or not skill.available:
                raise loop.NotFound("No such skill.", "skill-not-found")
            self._start_skill(skill, command.conceptId)

    def _need_concept(self) -> None:
        if self.row.concept_id is None:
            raise loop.Conflict("Choose something to practise first.", "no-concept")

    def stop(self) -> None:
        self.row.active_item_id = None
        memory = self.row.concept_id and loop._memory(self.session, self.learner.id, self.row.concept_id)
        self.tell(
            "Good place to stop, and your progress is saved."
            + (" A check comes back once you've had time to forget." if memory else "")
        )
        self.row.moves = [_move("Carry on", "next")] if self.row.concept_id else []

    # -------------------------------------------------------------- serving

    def serve(self) -> None:
        state = self.support()
        concept_id = self.row.concept_id
        state["given"], state["led"] = 0, None
        view = loop.start_practice(self.session, self.learner, concept_id, self.now)
        self.row.active_item_id = view["id"]
        if state["level"] == SHOWN:
            self._example()
            state["led"] = view["id"]
        if state["level"] == STARTED:
            self._open_rung(given=True)
            state["given"] = 1
        self._keep(state)
        self._practice_moves()

    def _example(self) -> None:
        """Work one out that is solved the same way as the open problem."""
        served = self.active()
        like = loop._rebuild(served)
        item = loop.show_example(self.session, self.learner, self.row.concept_id, self.now, like=like)
        # Once the key idea is on screen for this problem, the example doesn't show it again (review N2).
        shown = served is not None and served.help_rung > 0
        self.add(
            "example",
            {
                **_problem(item),
                "answer": item.answer.label,
                "steps": list(item.help[-1].steps),
                "idea": None if shown else _words(loop._rung(item.help[0])),
            },
        )

    def _example_shown(self, served: ServedItem) -> bool:
        """A worked example already sits above this open problem: choosing it again adds no second one."""
        return self.support().get("example_for") == served.id

    def _led(self, served: ServedItem) -> bool:
        """An example above this problem already gave the key idea, so its first help step would repeat it."""
        return served.help_rung == 0 and self.support().get("led") == served.id

    def _next_help(self, served: ServedItem) -> int:
        return 1 if self._led(served) else served.help_rung

    def _practice_moves(self) -> None:
        served = self.active()
        moves = []
        if served and self._next_help(served) < len(HINT_LABELS):
            moves.append(_move(HINT_LABELS[self._next_help(served)], "hint"))
        moves.append(_move("Skip this one", "next"))
        state = self.support()
        easier = self._shaky_prerequisite()
        if easier and (state["misses"] or state["level"] == SHOWN):
            moves.append(_move(f"Go back to {self.title(easier)}", "go", conceptId=easier))
        self.row.moves = moves

    def _shaky_prerequisite(self) -> str | None:
        spec = find_concept(self.row.concept_id)[1]
        for p in spec.prerequisites:
            memory = loop._memory(self.session, self.learner.id, p)
            if memory is None or self._opening_support(p)["level"] != ALONE:
                return p
        return None

    def _open_rung(self, given: bool = False, quiet: bool = False) -> bool:
        served = self.active()
        before = served.help_rung
        view = loop.open_help(self.session, self.learner, served.id, self.now, expected_rung=before)
        if served.help_rung == before:
            return False
        if not quiet:
            rung = _words(view["help"][-1])
            self.add("hint", {**rung, "rung": served.help_rung, "given": given, "item_id": served.id})
        return True

    def hint(self) -> None:
        """The next step of help, from its button."""
        served = self.active()
        if served is None:
            self.explain("", None)
            return
        if self._led(served):
            self._open_rung(quiet=True)
        if not self._open_rung():
            self.tell(
                "All the help for this one is open. Pick the choice the steps reach, or skip to another."
            )
        self._practice_moves()

    def asked_for_help(self) -> None:
        """Help asked for in words. It stops short of the answer, which has to be asked for by name."""
        served = self.active()
        if served is not None and self._next_help(served) == len(HINT_LABELS) - 1:
            self.tell(
                "Only the answer is left to show. If you want it, press “Show me the answer”. Otherwise"
                " try the steps above one at a time."
            )
            return
        self.hint()

    def reveal(self) -> None:
        served = self.active()
        while served.help_rung < len(HINT_LABELS) - 1:
            self._open_rung(quiet=True)
        self.hint()

    def check(self, concept_id: str | None) -> None:
        served = self.active()
        if served is not None and served.purpose == "check":
            return
        # A run asks the checks that were offered when it started and then ends, so "Start 3 checks" means
        # three, however many more are due behind them (review F1).
        run = list(self.row.support.get(RUN, []))
        if concept_id is None:
            if not run:
                run = [d["concept_id"] for d in loop.garden(self.session, self.learner, self.now)["due"]]
            concept_id = run[0] if run else None
        run = [c for c in run if c != concept_id]
        self.row.support = {**self.row.support, RUN: run}
        try:
            view = loop.start_check(self.session, self.learner, concept_id, self.now)
        except loop.Conflict as exc:
            if exc.code not in ("nothing-due", "too-soon", "not-started"):
                raise
            self.tell(
                "There's nothing to check yet. A check counts only a day or more after you last"
                " practised, so it shows what stayed."
            )
            if self.active() is None and self.row.concept_id:
                self.row.moves = [_move("Practise instead", "next")]
            return
        self.row.concept_id, self.row.active_item_id = view["concept_id"], view["id"]
        self.row.moves = []

    def _unfold(self) -> None:
        """Leave a check for the conversation. If that shows this concept's explanations, the check closes."""
        served = self.active()
        if served is None or served.purpose != "check":
            return
        self.row.active_item_id = None
        taught = self.session.scalar(
            select(CoachTurn.id)
            .where(
                CoachTurn.session_id == self.row.id,
                CoachTurn.concept_id == served.concept_id,
                CoachTurn.kind != "text",
            )
            .limit(1)
        )
        if taught is not None:
            loop._record_exposure(self.session, self.learner, served.concept_id, self.now)
            self.tell(
                f"This conversation shows answers on {self.title()}, so that check is closed without a "
                "result. A new one opens a day from now."
            )
            self.row.moves = [_move("Practise it", "next")]
        else:
            self.tell(
                f"The check on {self.title()} is still open. Take it whenever you like; practising first"
                " moves it to a day later."
            )
            self.row.moves = [
                _move("Go back to the check", "check", primary=True, conceptId=served.concept_id),
                _move("Practise instead", "next"),
            ]

    # -------------------------------------------------------------- the learner's turn

    def set_support(self, level: int) -> None:
        """Change the help from here on. The open problem always stays: nobody loses it to a setting."""
        self._need_concept()
        served = self.active()
        if served is not None and served.purpose == "check":
            raise loop.Conflict("Checks are unaided.", "check-no-help")
        state = self.support()
        changed = level != state["level"]
        state.update(level=level, chosen=True, reason="You chose this.")
        if changed:
            state.update(clean=0, misses=0)
        self._keep(state)
        if not changed:
            return
        if served is None:
            self.notice(
                (
                    "The next one comes with an example worked out first.",
                    "The next one starts with the key idea.",
                    "The next one comes with no help. You can still ask for it.",
                )[level]
            )
        elif level == SHOWN:
            # Help that comes with this problem gets one caption, once; what the setting means from here is
            # one notice that the next change replaces. So changing back and forth never stacks lines.
            if self._example_shown(served):
                self.notice("The next one comes with a worked example too.")
            else:
                self.notice(None)
                self.tell("Here's one like it, worked out.")
                self._example()
                state = {**state, "example_for": served.id}
                if served.help_rung == 0:
                    state["led"] = served.id
                self._keep(state)
        elif level == STARTED and self._next_help(served) == 0:
            self.notice(None)
            self.tell("Here's the key idea to start from.")
            self._open_rung(given=True)
            self._keep({**state, "given": 1})
        elif level == STARTED:
            self.notice("The next one starts with the key idea.")
        elif served.help_rung or self._led(served):
            self.notice("The next one comes with no help. Finish or skip this one.")
        else:
            self.notice("No help from here unless you ask.")
        if served is not None:
            self._practice_moves()

    def act(self, command: workbench.Interaction) -> None:
        served = self.active()
        if served is None or command.action.context.itemId != served.id:
            raise loop.Conflict(
                "This problem is no longer open. Here is where you are now.", "stale-problem"
            )
        if command.action.name == "open-help":
            self.hint()
            return
        _, result = workbench.interact(self.session, self.learner, command, self.now)
        self._after(served, result, command.action.context.choiceId)

    def _after(self, served: ServedItem, result: dict[str, Any], choice_id: str) -> None:
        if not result["resolved"]:
            self._practice_moves()
            return
        item = loop._rebuild(served)
        memory = loop._memory(self.session, self.learner.id, served.concept_id)
        picked = next((c.label for c in item.choices if c.id == choice_id), None)
        state = self.support()
        self.add(
            "task",
            {
                **_problem(item),
                "item_id": served.id,
                "purpose": served.purpose,
                "answer": item.answer.label,
                "picked": picked,
                "correct": result["correct"],
                "outcome": result["outcome"],
                "why": result.get("why"),
                "wrong_tries": served.wrong_tries,
                "hints": served.help_rung,
                "steps": list(item.help[-1].steps),
                "gap_days": result.get("gap_days"),
                "fresh": result.get("fresh"),
                "next_due_at": memory.due_at if memory else None,
            },
        )
        self.row.active_item_id = None
        if served.purpose == "check":
            self._after_check(result["correct"])
        else:
            self._after_practice(served, state)

    def _after_check(self, correct: bool) -> None:
        # What to do next starts from the record again, which now includes this check.
        self.row.support = {k: v for k, v in self.row.support.items() if k != self.row.concept_id}
        garden = loop.garden(self.session, self.learner, self.now)
        due = {c["id"] for bed in garden["beds"] for c in bed["concepts"] if c["due"]}
        more = [c for c in self.row.support.get(RUN, []) if c in due]
        self.row.support = {**self.row.support, RUN: more}
        if correct:
            self.tell(f"You still had {self.title()}, with no help and no reminder.")
        else:
            self.tell("This one has slipped. What you earned stays, and a little practice brings it back.")
        moves = []
        if more:
            left = "Next check" if len(more) == 1 else f"Next check, {len(more)} left"
            moves.append(_move(left, "check", primary=True))
        if not correct:
            moves.append(_move("Practise it now", "next", primary=not more))
        new = self._suggest(garden)
        if new and not more:
            moves.append(_move(f"Move on to {self.title(new)}", "go", primary=correct, conceptId=new))
        self.row.moves = [*moves, _move("Stop here", "stop")]

    def _after_practice(self, served: ServedItem, state: dict[str, Any]) -> None:
        level, led = state["level"], state.get("led") == served.id
        extra = served.help_rung - state["given"]
        missed = served.wrong_tries > 0 or served.help_rung == len(HINT_LABELS)
        clean = served.wrong_tries == 0 and extra <= 0
        state["alone"] = state["alone"] + 1 if served.outcome == "alone" else 0
        reason = "Help stays where it is until you've had a couple more."
        if clean:
            state["misses"] = 0
            state["clean"] += 1
            if level == SHOWN:
                level, reason = ALONE, "You solved one after the example, so the next comes without one."
            elif level == STARTED and state["clean"] >= CLEAN_TO_FADE:
                level, reason = (
                    ALONE,
                    "Two in a row from the key idea alone, so the next comes without it.",
                )
            elif level == STARTED:
                reason = "One more like that and the key idea steps back."
            else:
                reason = "You're solving these without help."
        elif missed:
            state["clean"] = 0
            state["misses"] += 1
            if state["misses"] >= MISSES_TO_ADD and level > SHOWN:
                level -= 1
                reason = "Two tricky ones in a row, so the next starts with " + (
                    "the key idea." if level == STARTED else "one worked out."
                )
        else:
            state["clean"] = state["misses"] = 0
            reason = "You took a hint on the last one, so help stays where it is."
        if level != state["level"]:
            state.update(clean=0, misses=0)
        state.update(level=level, reason=reason, chosen=False)
        self._keep(state)

        new = self._suggest()
        onward = _move(f"Move on to {self.title(new)}", "go", conceptId=new) if new else None
        if served.outcome != "alone":
            onward = None  # one helped solve is no reason to leave
        # What comes next is a notice, so a help change after this replaces it rather than saying the plan a
        # second time (review N8).
        coming = (
            "The next one comes with a worked example.",
            "The next one starts with the key idea.",
            "The next one comes with no help. You can still ask for it.",
        )[state["level"]]
        if served.outcome == "not-yet":
            self.tell("Ruling out the others found it, but that doesn't show you know it. Read how it works.")
        elif served.help_rung == len(HINT_LABELS):
            self.tell("You've now seen how this one goes from start to finish.")
            self.notice(coming)
        elif served.outcome == "with-help":
            # The result above already says "Solved with help"; the reply says what comes next (review N1).
            self.notice(coming)
        elif state["alone"] >= ENOUGH_ALONE:
            self.tell("Two in a row on your own. Time is the next test, so try something else.")
            self.row.moves = [
                *([{**onward, "primary": True}] if onward else []),
                _move("One more of these", "next", primary=not onward),
                _move("Stop here", "stop"),
            ]
            return
        else:
            self.tell("Right after the example, too." if led else "Nice work.")
            if led:
                self.notice(coming)
        self.row.moves = [
            _move("Next one", "next", primary=True),
            *([onward] if onward else []),
            _move("Stop here", "stop"),
        ]

    # -------------------------------------------------------------- talking

    def say(self, text: str, heard: Heard | None) -> None:
        served = self.active()
        if served is not None and served.purpose == "check":
            raise loop.Conflict("Answer the check first, or go back to the conversation.", "check-open")
        self.add("text", {"text": text}, role="learner")
        if served is not None:
            choices = loop._rebuild(served).public()["choices"]
            choice_id = coach_words.typed_choice(text, choices)
            if choice_id and coach_words.wonders(text):
                label = next(c["label"] for c in choices if c["id"] == choice_id)
                self.add(
                    "text",
                    {
                        "text": f"Shall I check “{label}” as your answer? Say yes, or keep looking.",
                        "source": "authored",
                        "guess": {"item_id": served.id, "choice_id": choice_id},
                    },
                )
                return
            if choice_id is None and coach_words.declines(text) and self._guess(served.id):
                self.tell("Not checked. Keep looking, or take a hint.")
                return
            if choice_id is None and coach_words.agrees(text):
                choice_id = self._guess(served.id)
            if choice_id:
                if choice_id in workbench.ruled_out_choices(self.session, served.id):
                    self.tell("You've already ruled that one out. Have another look, or take a hint.")
                    return
                result = loop.submit_answer(self.session, self.learner, served.id, choice_id, self.now)
                self._after(served, result, choice_id)
                return
            if self._why_not(text, served):
                return

        words = coach_words.intent(text)
        if self.row.concept_id is None:
            self._begin(text, words)
            return
        named = self._named_concept(text)
        if named and words == "explain":
            self._explain_other(named)
            return
        if named:
            self.tell(f"That sounds like {self.title(named)}. Want to go there?")
            self._offer(f"Go to {self.title(named)}", named, primary=served is None)
            return

        reading = (
            heard.reading if heard and heard.active_item_id == (self.row.active_item_id or "") else None
        )
        intent = reading.intent if reading else words
        if words in ("switch", "back", "drop") and intent != "explain":
            # A plain ask to go somewhere else wins over a model that reads it as "another problem".
            intent = words
        if reading and served is not None and intent in ("next", "stop", "check", "back") and intent != words:
            # The model may misread, and only the learner's own plain words can end a problem. So its reading
            # becomes a one-tap offer, not the key idea (founder's report, 2026-12-23).
            self._offer_move(intent)
            return
        if reading and intent == "answer" and intent != words:
            intent = "explain"
        if words in ("explain", "unclear") and not (reading and self._fits(reading.reply)) and any(
            f(text)
            for f in (
                coach_words.greets,
                coach_words.thanks,
                coach_words.acknowledges,
                coach_words.declines,
                coach_words.thanks_but_no,
                coach_words.about_me,
            )
        ):
            intent = "chat"
        if intent == "answer" and served is not None:
            self.reveal()
        elif intent == "hint":
            self.asked_for_help()
        elif intent in ("answer", "example", "more-help"):
            level = self.support()["level"]
            target = max(SHOWN, level - 1) if intent == "more-help" else SHOWN
            if target != level:
                self.set_support(target)
            elif served is not None:
                self.tell("Here's another like it, worked out.")
                self._example()
            if served is None:
                self.serve()
        elif intent == "less-help":
            state = self.support()
            if state["level"] != ALONE:
                self.set_support(ALONE)
            elif served is not None and served.help_rung:
                self.tell(
                    "Nothing more on this one unless you ask, and the next one comes with no help."
                )
            elif state["alone"]:
                self._hardest()
            else:
                self.tell("You're already set to work on your own. Help only opens when you ask for it.")
        elif intent == "next":
            self.serve()
        elif intent == "check":
            self.check(None)
        elif intent == "stop":
            self.stop()
        elif intent == "switch":
            self.switch(skills_first=bool(re.search(r"\b(skills?|subjects?)\b", text.casefold())))
        elif intent == "back":
            self.back()
        elif intent == "drop":
            self.tell("I can't pause or remove a skill from here. Its recall reminder in your garden can.")
            self.row.moves = [_move("Stop here", "stop"), *self._elsewhere()][:4]
        elif intent == "explain":
            self.explain(text, reading.reply if reading else None)
        else:
            self.talk_back(text, reading.reply if reading else None, intent)

    def _names_choice(self, reply: str) -> bool:
        """True when a reply names any choice of the open problem. Any, not only the answer, so that what the
        coach says never differs between the right choice and a wrong one (review B1, 2026-12-23)."""
        served = self.active()
        if served is None:
            return False
        return any(coach_words.picks_choice(reply, c.label) for c in loop._rebuild(served).choices)

    def _fits(self, reply: str | None) -> bool:
        """A model reply can be shown: short, plain, no link, naming none of the open problem's choices."""
        return bool(reply and coach_model.presentable(reply) and not self._names_choice(reply))

    def talk_back(self, text: str, reply: str | None, intent: str) -> None:
        """Talk that is not an answer or a move: greetings, asks it can't do, anything unclear. Never help."""
        served = self.active()
        if self._fits(reply):
            self.tell(reply.strip(), "model")
        elif reply and coach_model.presentable(reply):
            self.tell(CHOICE_LINE)
        elif intent == "chat":
            self.tell(self._small_talk(text, served is not None))
        elif intent == "other":
            self.tell("I can't do that here. I can give you another problem, switch skill or stop.")
        elif intent == "aside":
            self.tell(f"That's outside {_mid_sentence(self.title())}, so I'll leave it." + (
                " Have a go at this one when you're ready." if served else " Say “next” for a problem."
            ))
        else:
            self.tell(
                "I didn't follow that. You can answer the problem, ask for a hint, or say “easier”,"
                " “harder” or “stop”."
                if served
                else f"I didn't follow that. Say “next” for a problem, or ask about {self.title()}."
            )
        if intent == "other":
            self.row.moves = [
                _move("Next one" if served is None else "Skip this one", "next"),
                *self._elsewhere()[:2],
                _move("Stop here", "stop"),
            ]
        elif served is not None:
            self._practice_moves()

    def _small_talk(self, text: str, solving: bool) -> str:
        """What the coach says to small talk when no model is set (review M5, 2026-12-23)."""
        back = " Have a go at this one when you're ready." if solving else " Say “next” for a problem."
        if coach_words.about_me(text):
            return "I'm LearningTo's practice coach. I give you problems, help when asked, and checks later."
        if coach_words.thanks(text):
            return "You're welcome." + back
        if coach_words.acknowledges(text) or coach_words.declines(text) or coach_words.thanks_but_no(text):
            return "Okay." + back
        return f"Hi. We're on {_mid_sentence(self.title())}." + (
            " Have a go at this one, or ask me about it." if solving else " Say “next” for a problem."
        )

    # -------------------------------------------------------------- moving elsewhere

    def _previous(self, garden: dict[str, Any] | None = None) -> str | None:
        """The concept practised most recently before this one: where "go back" goes."""
        garden = garden or loop.garden(self.session, self.learner, self.now)
        tried = [
            (c["attempts"][-1]["at"], c["id"])
            for bed in garden["beds"]
            for c in bed["concepts"]
            if c["attempts"] and c["id"] != self.row.concept_id
        ]
        return max(tried)[1] if tried else None

    def _elsewhere(self, skills_first: bool = False) -> list[dict[str, Any]]:
        """Where else to go: back to what came before, other topics in this skill, then other skills."""
        found = find_concept(self.row.concept_id or "")
        here = found[0].id if found else None
        garden = loop.garden(self.session, self.learner, self.now)
        back = self._previous(garden)
        bed = next((b for b in garden["beds"] if b["skill"]["id"] == here), None)
        nearby = sorted(
            (
                c
                for c in (bed["concepts"] if bed else [])
                if c["id"] not in (self.row.concept_id, back)
                and (c["ready"] or c["attempts"])
                and not c.get("removed")
            ),
            key=lambda c: (not c["suggested"], c["col"], c["row"]),
        )
        topics = [_move(c["title"], "go", detail=c["summary"], conceptId=c["id"]) for c in nearby[:4]]
        skills = [
            _move(s.title, "plant", detail=s.summary, skillId=s.id)
            for s in SKILLS.values()
            if s.available and s.id != here
        ]
        if back:
            # "Back to" a topic already says where; its skill's chip would open the same place (review m1).
            back_skill = find_concept(back)[0].id
            skills = [m for m in skills if m["command"]["skillId"] != back_skill]
        moves = [*skills, *topics] if skills_first else [*topics, *skills]
        if back:
            moves.insert(0, _move(f"Back to {self.title(back)}", "go", conceptId=back))
        seen, unique = set(), []
        for m in moves:
            target = m["command"].get("conceptId") or m["command"].get("skillId")
            if target not in seen:
                seen.add(target)
                unique.append(m)
        return unique[:6]

    def _topics_waiting(self) -> bool:
        """This skill has other topics, but none is open yet."""
        found = find_concept(self.row.concept_id or "")
        return bool(found and len(found[0].concepts) > 1)

    def switch(self, skills_first: bool = False) -> None:
        places = self._elsewhere(skills_first)
        served = self.active()
        if not places:
            self.tell(f"{found_skill_title(self.row.concept_id)} is the only skill I have for you right now.")
            return
        line = "Sure. Pick where to go." + (" This problem stays open." if served else "")
        found = find_concept(self.row.concept_id or "")
        here_ids = {c.id for c in found[0].concepts} if found else set()
        if not any(m["command"].get("conceptId") in here_ids for m in places) and self._topics_waiting():
            skill = found_skill_title(self.row.concept_id)
            line += f" Other topics in {skill} open once you've solved this one."
        self.tell(line)
        # The places asked for lead, so the one wanted is in view; this problem's own moves stay after them,
        # so hint and Skip never vanish (review M1, m3, N11, 2026-12-23). The row keeps this order.
        if served is not None:
            self._practice_moves()
            here = [m for m in self.row.moves if m["group"] == "here"]
        else:
            here = [_move("Next one", "next")]
        self.row.moves = [*places, *here, _move("Stop here", "stop")]

    def back(self) -> None:
        previous = self._previous()
        if previous:
            self.go(previous)
            return
        self.tell("There's nothing before this yet. Pick where to go, or carry on here.")
        self.row.moves = [*self._elsewhere(), _move("Stop here", "stop")]

    def _offer_move(self, intent: str) -> None:
        """What the model read, as one button: the learner's tap, not the model, leaves the problem."""
        previous = self._previous() if intent == "back" else None
        if intent == "back" and previous is None:
            self.back()
            return
        line, label, context = {
            "next": ("Want a new problem instead?", "New problem", {}),
            "stop": ("Want to stop here? Your progress is saved.", "Stop here", {}),
            "check": ("Want to take the check now?", "Take the check", {}),
            "back": (f"Want to go back to {self.title(previous)}?", f"Back to {self.title(previous)}", {}),
        }[intent]
        if previous:
            context = {"conceptId": previous}
        move = "go" if intent == "back" else intent
        self.tell(line)
        self._practice_moves()
        self.row.moves = [
            _move(label, move, primary=True, **context),
            *(m for m in self.row.moves if m["command"]["move"] != move),
        ][:4]

    def _begin(self, text: str, words: str) -> None:
        """The first thing someone says, before anything is chosen: usually a goal, in their own words."""
        said = coach_words.topic_words(text)
        concept = self._named_concept(text)
        full, near = [], []
        for skill in (s for s in SKILLS.values() if s.available):
            topic = coach_words.topic_words(skill.title)
            if topic and topic <= said:
                full.append(skill)
            elif (topic | coach_words.related_words(skill.domain)) & said:
                near.append(skill)
        if concept:
            self.go(concept)
        elif len(full) == 1:
            self._start_skill(full[0])
        elif near or full:
            self.tell("I can help with this. Shall we start?")
            self.row.moves = [
                _move(s.title, "plant", primary=len(near + full) == 1, detail=s.summary, skillId=s.id)
                for s in full + near
            ]
        elif words in ("next", "check") and self.row.moves and self.row.moves[0]["primary"]:
            self.move(Move(**self.row.moves[0]["command"]))
        elif words in ("next", "hint", "explain") or not said or coach_words.greets(text):
            self.tell("Pick one of these to begin. You can change your mind at any point.")
        else:
            self.tell(
                "I can't match that to a skill I teach. I only teach skills whose answers I can check for"
                " certain, and these are the ones I have."
            )
            self.row.moves = [
                _move(s.title, "plant", detail=s.summary, skillId=s.id)
                for s in SKILLS.values()
                if s.available
            ]

    def _start_skill(self, skill: Any, concept_id: str | None = None) -> None:
        planted = self.session.scalar(
            select(Bed.id).where(Bed.learner_id == self.learner.id, Bed.skill_id == skill.id)
        )
        if planted is None:
            loop.plant_skill(self.session, self.learner, skill.id, self.now)
            self.planted = skill.title
            # The opening question was the empty screen's prompt, as in ChatGPT and Claude; once a skill is
            # chosen it is not part of the conversation (review F1, 2026-12-22).
            said = self.session.scalars(select(CoachTurn).where(CoachTurn.session_id == self.row.id)).all()
            if said and all(t.role == "coach" and t.body.get("text") == GREETING for t in said):
                for turn in said:
                    self.session.delete(turn)
                self.session.flush()
        if concept_id not in skill.by_id:
            concept_id = None
            if planted is not None:
                suggested = self._suggest()
                concept_id = suggested if suggested in skill.by_id else None
        self.go(concept_id or min(skill.concepts, key=lambda c: (c.col, c.row)).id)

    def _guess(self, item_id: str) -> str | None:
        """The answer the coach just offered to check, if the last thing it said was that offer."""
        last = self.session.scalar(
            select(CoachTurn)
            .where(CoachTurn.session_id == self.row.id, CoachTurn.role == "coach")
            .order_by(CoachTurn.id.desc())
            .limit(1)
        )
        guess = (last.body.get("guess") if last else None) or {}
        return guess.get("choice_id") if guess.get("item_id") == item_id else None

    def _why_not(self, text: str, served: ServedItem) -> bool:
        """ "Why isn't it F?" gets the reason written for that wrong choice, once it has been tried."""
        plain = text.casefold().replace("’", "").replace("'", "")
        if "why" not in plain.split():
            return False
        tried = {
            c.id: c
            for c in loop._rebuild(served).choices
            if c.id in workbench.ruled_out_choices(self.session, served.id) and c.why
        }
        named = [c for c in tried.values() if coach_words.names(text, c.label)]
        if not named and not any(w in plain for w in ("wrong", "not", "wasnt", "isnt")):
            return False
        choice = (named or list(tried.values()) or [None])[-1]
        if choice is None:
            return False
        self.tell(f"About “{choice.label}”: {choice.why}")
        return True

    def _offer(self, label: str, concept_id: str, primary: bool = False) -> None:
        self.row.moves = [
            _move(label, "go", primary=primary, conceptId=concept_id),
            *(m for m in self.row.moves if m["command"].get("conceptId") != concept_id),
        ][:4]

    def _hardest(self) -> None:
        new = self._suggest()
        if new:
            self.tell(
                f"You already get these with no help. {self.title(new)} is the next step up, if you"
                " want it."
            )
            self._offer(f"Try {self.title(new)}", new)
        else:
            self.tell("You already get these with no help. This is as far as this skill goes for now.")

    def _named_concept(self, text: str) -> str | None:
        said = coach_words.topic_words(text)
        hits = [
            c.id
            for skill in SKILLS.values()
            if skill.available
            for c in skill.concepts
            if (topic := coach_words.topic_words(c.title)) and topic <= said
        ]
        return hits[0] if len(hits) == 1 and hits[0] != self.row.concept_id else None

    def _explain_other(self, concept_id: str) -> None:
        """A question about a neighbouring concept: its key idea, without touching the open problem's help."""
        spec = find_concept(concept_id)[1]
        self.add(
            "hint",
            {
                **_words(loop._rung(generate_verified(spec, 1).help[0])),
                "rung": 1,
                "given": False,
                "item_id": None,
            },
        )
        loop._record_exposure(self.session, self.learner, concept_id, self.now)
        self.row.moves = [m for m in self.row.moves if m["command"]["move"] != "go"]
        self._offer(f"Go to {self.title(concept_id)}", concept_id)
        if self.active() is not None:
            self.row.moves = [*self.row.moves[1:], self.row.moves[0]]

    def explain(self, asked: str, reply: str | None) -> None:
        """Answer a question from the lesson. On an open problem that is help, and is recorded as help.

        Without a model there is one honest thing to offer: the key idea. After that it says it has no
        answer, because opening the next step instead would spend help the learner did not ask for.
        """
        served = self.active()
        if served is None:
            self._need_concept()
        rung = loop._rebuild(served).help[0] if served else self.lesson().help[0]
        led = served is not None and self._led(served)
        usable = self._fits(reply)
        # A model answer here is help and counts as help; an off-topic question is read as "aside" and goes to
        # talk_back instead, so it never does (review M4 and N1, 2026-12-23).

        if served is None or usable:
            loop._record_exposure(self.session, self.learner, self.row.concept_id, self.now)
        if usable:
            if served is not None and served.help_rung == 0:
                self._open_rung(quiet=led)
            self.tell(reply.strip(), "model")
        elif served is not None and reply and coach_model.presentable(reply):
            # The model answered, but its words name a choice on screen. The same line whichever choice it
            # named, so it never tells the right one from a wrong one (review B1, 2026-12-23).
            self.tell(CHOICE_LINE)
        elif served is None or (served.help_rung == 0 and not led):
            lesson = coach_words.topic_words(" ".join((rung.title, *rung.steps)))
            if asked and not lesson & coach_words.topic_words(asked):
                self.tell("I may not have an answer to exactly that. This is the key idea here.")
            if served is None:
                self.add(
                    "hint", {**_words(loop._rung(rung)), "rung": 1, "given": False, "item_id": None}
                )
            else:
                self._open_rung()
        else:
            step = self._next_help(served)
            self.tell(
                "I don't have an answer to that in this lesson. "
                + (
                    f"The key idea is above; “{HINT_LABELS[step]}” is the next step of help if you"
                    " want it."
                    if step < len(HINT_LABELS)
                    else "Every step for this problem is open above."
                )
            )
        if served is not None:
            self._practice_moves()
        else:
            self.row.moves = [_move("Next one", "next", primary=True), _move("Stop here", "stop")]

    # -------------------------------------------------------------- the screen

    def snapshot(self) -> dict[str, Any]:
        turns = self.session.scalars(
            select(CoachTurn).where(CoachTurn.session_id == self.row.id).order_by(CoachTurn.id)
        ).all()
        served = self.active()
        live = None
        if served is not None:
            view = loop.get_item(self.session, self.learner, served.id)
            ruled_out = workbench.ruled_out_choices(self.session, served.id)
            feedback = None
            if ruled_out:
                feedback = next(
                    (c.why for c in loop._rebuild(served).choices if c.id == ruled_out[-1]), None
                )
            live = {**workbench.render(view, None, ruled_out), "feedback": feedback}
        checking = served is not None and served.purpose == "check"
        found = find_concept(self.row.concept_id) if self.row.concept_id else None
        support = self.support() if found and not checking else None
        return jsonable_encoder(
            {
                "session_id": self.row.id,
                "now": self.now,
                "concept": (
                    None
                    if found is None
                    else {
                        "id": found[1].id,
                        "title": found[1].title,
                        "summary": found[1].summary,
                        "skill_id": found[0].id,
                        "skill_title": found[0].title,
                    }
                ),
                "support": support and {key: support[key] for key in ("level", "reason", "chosen")},
                # Never sent during a check: an explanation in the page source is still an explanation.
                "turns": (
                    []
                    if checking
                    else [{"id": t.id, "role": t.role, "kind": t.kind, **t.body} for t in turns]
                ),
                "live": live,
                "moves": self.row.moves,
            }
        )


def _problem(item: Item) -> dict[str, Any]:
    return {"prompt": item.prompt, "figure": item.figure, "figure_kind": item.figure_kind}


def _words(rung: dict[str, Any]) -> dict[str, Any]:
    """A help rung's title and steps. Its own `kind` would clash with the turn's."""
    return {"title": rung["title"], "steps": rung["steps"]}
