"""The coach: pacing, honest help, checks in the conversation, typed answers and the optional model."""

from __future__ import annotations

import json
from uuid import uuid4

import httpx
import pytest
from sqlalchemy import select

from learningto_api import db
from learningto_api.config import get_settings
from learningto_api.content import items
from learningto_api.models import Attempt, CoachSession, Memory, ServedItem
from learningto_api.services import coach_model, coach_words, loop

ADDITION = "add-two-digit-numbers"
SHOWN, STARTED, ALONE = 0, 1, 2


@pytest.fixture
def learner(client):
    return client.post("/api/learners", json={}).json()["id"]


def raw(client, learner, command, key=None):
    headers = {"Idempotency-Key": key or uuid4().hex}
    return client.post(f"/api/learners/{learner}/coach/commands", json=command, headers=headers)


def send(client, learner, operation, **command):
    response = raw(client, learner, {"operation": operation, **command})
    assert response.is_success, response.text
    return response.json()


def move(client, learner, name, **context):
    return send(client, learner, "move", move=name, **context)


@pytest.fixture
def talk(client, learner):
    """A learner with mental addition planted and its first problem on screen."""
    return move_plant(client, learner)


def move_plant(client, learner):
    send(client, learner, "open")
    return move(client, learner, "plant", skillId="mental-addition")


def stored(item_id):
    with next(db.get_session()) as session:
        return session.get(ServedItem, item_id).snapshot


def right(snap):
    item = stored(snap["live"]["state"]["item"]["id"])
    return next(c for c in item["choices"] if c["id"] == item["answer_id"])


def wrong(snap, skip=0):
    item = stored(snap["live"]["state"]["item"]["id"])
    return [c for c in item["choices"] if c["id"] != item["answer_id"]][skip]


def solve(client, learner, snap):
    return send(client, learner, "say", text=right(snap)["label"])


def kinds(snap):
    return [(t["role"], t["kind"]) for t in snap["turns"]]


def labels(snap):
    return [m["label"] for m in snap["moves"]]


def test_first_visit_plants_nothing_until_chosen(client, learner):
    snap = send(client, learner, "open")
    assert snap["live"] is None and snap["concept"] is None
    assert "Mental addition" in labels(snap)
    assert client.get(f"/api/learners/{learner}/garden").json()["beds"] == []
    snap = send(client, learner, "open", conceptId="treble-notes")
    assert labels(snap) == ["Plant Read sheet music and start"]
    assert client.get(f"/api/learners/{learner}/garden").json()["beds"] == []


def test_new_concept_shows_an_example_then_a_different_problem(talk):
    assert talk["support"]["level"] == SHOWN
    example = next(t for t in talk["turns"] if t["kind"] == "example")
    live = stored(talk["live"]["state"]["item"]["id"])
    assert example["figure"] != live["figure"] and example["answer"] in " ".join(example["steps"])
    assert "answer_id" not in json.dumps(talk["live"])


def test_solving_after_the_example_fades_it_and_two_alone_moves_on(client, learner, talk):
    snap = solve(client, learner, talk)
    task = [t for t in snap["turns"] if t["kind"] == "task"][-1]
    assert task["outcome"] == "alone" and task["next_due_at"]
    assert snap["support"]["level"] == ALONE and snap["live"] is None
    snap = move(client, learner, "next")
    assert sum(t["kind"] == "example" for t in snap["turns"]) == 1
    snap = solve(client, learner, snap)
    assert "two in a row on your own" in snap["turns"][-1]["text"].lower()


def test_two_misses_in_a_row_add_help_and_one_does_not(client, learner, talk):
    snap = send(client, learner, "support", level=ALONE)
    for expected in (ALONE, STARTED):
        snap = send(client, learner, "say", text=wrong(snap)["label"])
        assert snap["live"]["feedback"] and len(snap["live"]["state"]["ruledOut"]) == 1
        snap = solve(client, learner, snap)
        assert snap["support"]["level"] == expected
        snap = move(client, learner, "next")
    # The key idea is now open from the start, and is recorded as help.
    assert snap["turns"][-1]["kind"] == "hint" and snap["turns"][-1]["given"] is True
    snap = solve(client, learner, snap)
    assert snap["turns"][-2]["outcome"] == "with-help" and snap["support"]["level"] == STARTED
    snap = solve(client, learner, move(client, learner, "next"))
    assert snap["support"]["level"] == ALONE


def test_asking_for_a_hint_moves_nothing_and_counts_as_help(client, learner, talk):
    send(client, learner, "support", level=ALONE)
    move(client, learner, "next")
    snap = move(client, learner, "hint")
    assert snap["turns"][-1]["rung"] == 1 and labels(snap)[0] == "Walk me through it"
    snap = solve(client, learner, snap)
    assert snap["turns"][-2]["outcome"] == "with-help" and snap["support"]["level"] == ALONE


def test_changing_help_never_takes_the_open_problem_away_and_is_confirmed(client, learner, talk):
    open_id = talk["live"]["state"]["item"]["id"]
    for level, words in ((STARTED, "key idea"), (ALONE, "no help"), (SHOWN, "worked")):
        snap = send(client, learner, "support", level=level)
        assert snap["live"]["state"]["item"]["id"] == open_id
        assert snap["support"] == {"level": level, "chosen": True, "reason": "You chose this."}
        said = [t for t in snap["turns"] if t["id"] > talk["turns"][-1]["id"] and t["kind"] == "text"]
        assert words in said[-1]["text"].lower()


def test_changing_help_back_and_forth_leaves_one_short_notice_and_says_nothing_twice(client, learner, talk):
    """The founder's sequence on an open problem (review F2, 2026-12-22): captions come once with the help
    they introduce, and what the setting means from here is a single notice of at most 12 words."""
    start = talk["turns"][-1]["id"]
    for level in (STARTED, ALONE, STARTED, SHOWN, ALONE, SHOWN, STARTED, ALONE):
        snap = send(client, learner, "support", level=level)
    said = [t["text"] for t in snap["turns"] if t["id"] > start and t["kind"] == "text"]
    notices = [line for line in said if line.startswith(("The next one", "No help from here"))]
    assert len(notices) <= 1, said
    assert all(len(n.split()) <= 12 for n in notices)
    sentences = [x.strip() for line in said for x in line.split(".") if x.strip()]
    assert len(sentences) == len(set(sentences)), said


def test_a_help_change_after_a_solve_replaces_the_plan_it_announced(client, learner, talk):
    """Review N8: after "The next one comes with ...", changing help leaves one line about the next one."""
    snap = solve(client, learner, move(client, learner, "hint"))
    for level in (STARTED, ALONE, SHOWN, ALONE):
        snap = send(client, learner, "support", level=level)
    last = max(i for i, t in enumerate(snap["turns"]) if t["kind"] == "task")
    said = [t["text"] for t in snap["turns"][last + 1 :] if t["kind"] == "text"]
    assert sum(line.startswith("The next one") for line in said) == 1, said


def test_an_example_is_solved_the_same_way_as_the_problem_below_it(client, learner):
    def form(prompt, figure):
        kind = "text" if "text" in figure else "staff"
        return loop._form(items.Item("x", 0, "", prompt, figure, (), "", (), kind))

    send(client, learner, "open")
    for snap in (
        move(client, learner, "plant", skillId="mental-addition"),
        move(client, learner, "plant", skillId="read-sheet-music"),
        move(client, learner, "go", conceptId="treble-notes"),
        move(client, learner, "go", conceptId="key-signatures"),
        *(move(client, learner, "next") for _ in range(4)),
    ):
        shown = [t for t in snap["turns"] if t["kind"] == "example"][-1]
        live = stored(snap["live"]["state"]["item"]["id"])
        assert form(shown["prompt"], shown["figure"]) == form(live["prompt"], live["figure"])
        assert shown["figure"] != live["figure"] or shown["prompt"] != live["prompt"]


def test_help_after_an_example_does_not_repeat_its_key_idea(client, learner, talk):
    assert labels(talk)[0] == "Walk me through it"
    snap = move(client, learner, "hint")
    assert snap["turns"][-1]["rung"] == 2 and labels(snap)[0] == "Show me the answer"


def test_only_asking_for_the_answer_shows_it(client, learner, talk):
    for text in ("I'm stuck", "I'm confused", "help", "I don't get it", "why do you split the tens?"):
        snap = send(client, learner, "say", text=text)
        assert max(t.get("rung", 0) for t in snap["turns"]) == 2
    assert labels(snap)[0] == "Show me the answer"
    snap = send(client, learner, "say", text="show me the answer")
    assert snap["turns"][-1]["rung"] == 3
    snap = solve(client, learner, snap)
    assert any("from start to finish" in t.get("text", "") for t in snap["turns"][-2:])


def test_a_question_opens_one_step_then_admits_it_has_no_answer(client, learner, talk):
    send(client, learner, "support", level=ALONE)
    move(client, learner, "next")
    snap = send(client, learner, "say", text="why do you split the tens?")
    assert snap["turns"][-1]["kind"] == "hint" and snap["turns"][-1]["rung"] == 1
    snap = send(client, learner, "say", text="who invented adding?")
    assert "don't have an answer" in snap["turns"][-1]["text"]
    assert max(t.get("rung", 0) for t in snap["turns"]) == 1
    assert solve(client, learner, snap)["turns"][-2]["outcome"] == "with-help"


def test_why_not_gets_the_reason_written_for_that_choice(client, learner, talk):
    missed = wrong(talk)
    send(client, learner, "say", text=missed["label"])
    snap = send(client, learner, "say", text=f"I'm confused, why isn't it {missed['label']}?")
    assert missed["why"] in snap["turns"][-1]["text"] and snap["live"]


def test_a_question_about_a_neighbour_is_answered_from_its_own_lesson(client, learner):
    send(client, learner, "open", conceptId="treble-notes")
    snap = move(client, learner, "plant", skillId="read-sheet-music", conceptId="treble-notes")
    open_id = snap["live"]["state"]["item"]["id"]
    snap = send(client, learner, "say", text="what is a ledger line?")
    assert snap["turns"][-1]["title"] == "Ledger lines extend the staff"
    assert snap["live"]["state"]["item"]["id"] == open_id and "Go to Ledger lines" in labels(snap)


@pytest.mark.parametrize("text", [
    "where do I start counting?", "I can't stop getting these mixed up", "is a higher line a later note?",
    "I keep swapping them with one another when I go fast", "do I go on from the bottom line?",
])
def test_a_question_never_costs_the_open_problem(client, learner, talk, text):
    snap = send(client, learner, "say", text=text)
    assert snap["live"]["state"]["item"]["id"] == talk["live"]["state"]["item"]["id"]


@pytest.mark.parametrize("text", [
    "I'd like to read sheet music. Get me going.", "read sheet music", "I want to read sheet music",
])
def test_a_goal_in_plain_words_starts_that_skill(client, learner, text):
    send(client, learner, "open")
    snap = send(client, learner, "say", text=text)
    assert snap["concept"]["skill_id"] == "read-sheet-music" and snap["live"]


def test_a_near_goal_is_offered_and_an_unknown_one_is_refused_honestly(client, learner):
    send(client, learner, "open")
    snap = send(client, learner, "say", text="help me with music")
    assert labels(snap) == ["Read sheet music"] and snap["live"] is None
    snap = send(client, learner, "say", text="teach me to bake bread")
    assert "can't match that" in snap["turns"][-1]["text"] and len(snap["moves"]) == 2


@pytest.mark.parametrize(
    "text", ["i want to get better at adding numbers in my head", "help me with maths", "sums please"]
)
def test_everyday_words_find_the_skill(client, learner, text):
    send(client, learner, "open")
    snap = send(client, learner, "say", text=text)
    assert labels(snap) == ["Mental addition"]


def test_a_greeting_is_not_refused(client, learner):
    send(client, learner, "open")
    snap = send(client, learner, "say", text="hello")
    assert "Pick one of these" in snap["turns"][-1]["text"]


@pytest.mark.parametrize(
    "words", ["could it be {}", "might be {}", "{} could be it", "maybe {}", "perhaps {}", "is that {}"]
)
def test_a_hedge_without_a_question_mark_is_offered_not_graded(client, learner, talk, words):
    guess = wrong(talk)
    snap = send(client, learner, "say", text=words.format(guess["label"]))
    assert snap["live"]["state"]["ruledOut"] == []
    assert "Shall I check" in snap["turns"][-1]["text"]
    snap = send(client, learner, "say", text="no")
    assert snap["live"]["state"]["ruledOut"] == []
    assert snap["turns"][-1]["text"].startswith("Not checked")


def test_no_idea_after_a_guess_still_gets_help(client, learner, talk):
    send(client, learner, "say", text=f"maybe {wrong(talk)['label']}")
    snap = send(client, learner, "say", text="no idea")
    assert snap["turns"][-1]["kind"] == "hint"


def test_a_hedged_answer_is_graded_only_after_a_yes(client, learner, talk):
    guess = wrong(talk)
    snap = send(client, learner, "say", text=f"is it {guess['label']}?")
    assert snap["live"]["state"]["ruledOut"] == []
    with next(db.get_session()) as session:
        assert session.scalars(select(Attempt)).all() == []
    snap = send(client, learner, "say", text="yes")
    assert snap["live"]["state"]["ruledOut"] == [guess["id"]]


def test_choices_submit_through_the_same_surface_and_stale_ones_are_refused(client, learner, talk):
    item_id, choice = talk["live"]["state"]["item"]["id"], right(talk)["id"]
    action = {"operation": "action", "version": "1.0", "action": {
        "name": "submit-answer", "surfaceId": f"exercise-{item_id}", "sourceComponentId": "choices",
        "timestamp": "2026-01-05T09:00:00Z", "context": {"itemId": item_id, "choiceId": choice},
    }}
    key = uuid4().hex
    first = raw(client, learner, action, key)
    assert [t for t in first.json()["turns"] if t["kind"] == "task"][-1]["outcome"] == "alone"
    assert raw(client, learner, action, key).json() == first.json()
    late = raw(client, learner, action)
    assert late.status_code == 409 and late.json()["code"] == "stale-problem"
    with next(db.get_session()) as session:
        assert len(session.scalars(select(Attempt)).all()) == 1


def test_check_folds_the_conversation_and_gives_no_help(client, learner, talk, clock):
    solve(client, learner, talk)
    clock.advance(4)
    snap = send(client, learner, "open")
    assert "One check is ready" in snap["turns"][0]["text"] and len(snap["turns"]) == 1
    snap = move(client, learner, "check")
    assert snap["live"]["state"]["item"]["purpose"] == "check"
    assert snap["turns"] == [] and snap["support"] is None and snap["moves"] == []
    for command in (
        {"operation": "say", "text": "hint"}, {"operation": "support", "level": 0},
        {"operation": "move", "move": "hint"}, {"operation": "move", "move": "next"},
    ):
        assert raw(client, learner, command).status_code == 409
    item_id, choice = snap["live"]["state"]["item"]["id"], right(snap)["id"]
    snap = send(client, learner, "action", version="1.0", action={
        "name": "submit-answer", "surfaceId": f"exercise-{item_id}", "sourceComponentId": "choices",
        "timestamp": "2026-01-05T09:00:00Z", "context": {"itemId": item_id, "choiceId": choice},
    })
    task = next(t for t in snap["turns"] if t["kind"] == "task")
    assert task["purpose"] == "check" and task["outcome"] == "alone" and task["gap_days"] == pytest.approx(4)
    [check] = client.get(f"/api/learners/{learner}/evidence").json()["checks"]
    assert check["counts_for_stage"] is True


def test_leaving_a_check_keeps_it_unless_the_thread_explains_it(client, learner, talk, clock):
    solve(client, learner, talk)
    clock.advance(4)
    send(client, learner, "open")
    snap = move(client, learner, "check")
    item_id = snap["live"]["state"]["item"]["id"]
    snap = move(client, learner, "leave-check")
    assert "still open" in snap["turns"][-1]["text"]
    assert move(client, learner, "check")["live"]["state"]["item"]["id"] == item_id
    # An explanation of this concept in the same sitting: going back to it would answer the check.
    with next(db.get_session()) as session:
        from learningto_api.models import CoachTurn

        row = session.scalars(select(CoachSession).order_by(CoachSession.updated_at.desc())).first()
        session.add(CoachTurn(
            session_id=row.id, concept_id=ADDITION, role="coach", kind="hint", body={}, at=clock.now,
        ))
        session.commit()
    snap = move(client, learner, "leave-check")
    assert "closed without a result" in snap["turns"][-1]["text"]
    with next(db.get_session()) as session:
        assert session.get(ServedItem, item_id).outcome == "void"


def test_an_example_is_an_exposure_and_never_comes_back_as_a_check(client, learner, talk, clock):
    solve(client, learner, talk)
    clock.advance(4)
    send(client, learner, "open", conceptId=ADDITION)
    send(client, learner, "open")
    snap = move(client, learner, "next")
    before = snap["live"]["state"]["item"]["id"]
    snap = send(client, learner, "support", level=SHOWN)
    assert snap["live"]["state"]["item"]["id"] == before
    with next(db.get_session()) as session:
        assert session.scalar(select(Memory)).last_exposure_at == clock.now
        examples = session.scalars(select(ServedItem).where(ServedItem.purpose == "example")).all()
    assert len(examples) == 2
    concept = client.get(f"/api/learners/{learner}/evidence").json()["concepts"][0]
    assert concept["examples_shown"] == 2 and concept["checks_served"] == 0
    refused = client.post(f"/api/learners/{learner}/items/{examples[0].id}/answer", json={"choice_id": "a"})
    assert refused.status_code == 409


def test_a_sitting_resumes_then_ends_after_hours_away(client, learner, talk, clock):
    assert send(client, learner, "open")["turns"] == talk["turns"]
    clock.advance(0.5)
    snap = send(client, learner, "say", text="hello")
    assert snap["session_id"] != talk["session_id"]


def test_learners_cannot_reach_each_other(client, learner, talk):
    other = client.post("/api/learners", json={}).json()["id"]
    item_id = talk["live"]["state"]["item"]["id"]
    send(client, other, "open")
    response = raw(client, other, {"operation": "action", "version": "1.0", "action": {
        "name": "submit-answer", "surfaceId": f"exercise-{item_id}", "sourceComponentId": "choices",
        "timestamp": "2026-01-05T09:00:00Z", "context": {"itemId": item_id, "choiceId": "a"},
    }})
    assert response.status_code == 409


@pytest.mark.parametrize(("text", "options", "expected"), [
    ("a", ["C", "A", "B"], "A"),
    ("it's a", ["C", "A", "B"], "A"),
    ("G E", ["C then G", "G then E"], "G then E"),
    ("g then e", ["C then G", "G then E"], "G then E"),
    ("b", ["C then G", "G then E"], None),
    ("2", ["C then G", "G then E"], "G then E"),
    ("b", ["Whole note", "Half note"], "Half note"),
    ("Bb", ["B", "B♭"], "B♭"),
    ("f sharp", ["F", "F♯"], "F♯"),
    ("a third", ["2nd", "3rd"], "3rd"),
    ("4", ["2 beats", "4 beats"], "4 beats"),
    ("1 1/2", ["1 beat", "1½ beats"], "1½ beats"),
    ("line 3", ["Line 3", "Space 3"], "Line 3"),
    ("3", ["Line 3", "Space 3"], None),
    ("53", ["43", "53"], "53"),
    ("52", ["43", "53"], None),
    ("what does a mean here", ["A", "B"], None),
    ("i need help", ["A", "B"], None),
])
def test_typed_answers(text, options, expected):
    choices = [{"id": chr(97 + i), "label": label} for i, label in enumerate(options)]
    picked = coach_words.typed_choice(text, choices)
    assert next((c["label"] for c in choices if c["id"] == picked), None) == expected


@pytest.mark.parametrize(("text", "expected"), [
    ("I'm stuck", "hint"),
    ("what's the answer?", "answer"),
    ("one more please", "next"),
    ("can we stop now?", "stop"), ("skip this one", "next"), ("I'm done for today", "stop"),
    ("where do I start counting?", "explain"),
    ("quiz me", "check"), ("is it harder than bass?", "explain"),
    ("show me how", "example"), ("this is too easy", "less-help"),
    ("can it be easier", "more-help"), ("next please", "next"), ("I don't need help", "less-help"),
    ("why is it hollow?", "explain"), ("that's enough for today", "stop"), ("purple", "unclear"),
])
def test_intents(text, expected):
    assert coach_words.intent(text) == expected


@pytest.fixture
def model(monkeypatch):
    calls = []
    reply = {"intent": "explain", "reply": "Look at the ones first."}

    def post(url, **kwargs):
        calls.append(json.loads(kwargs["json"]["messages"][1]["content"]))
        if reply.get("fail"):
            raise httpx.ConnectError("down")
        body = {"choices": [{"message": {"content": json.dumps(reply)}}]}
        return httpx.Response(200, json=body, request=httpx.Request("POST", url))

    monkeypatch.setenv("LEARNINGTO_PRACTICE_MODEL_API_KEY", "test")
    get_settings.cache_clear()
    monkeypatch.setattr(coach_model.httpx, "post", post)
    monkeypatch.setattr(coach_model.budget, "take", lambda: True)  # the ceiling has its own tests
    return calls, reply


def test_model_words_an_explanation_without_seeing_the_key(client, learner, model):
    calls, _ = model
    talk = move_plant(client, learner)
    snap = send(client, learner, "say", text="why do the ones matter so much here?")
    assert snap["turns"][-1] == {**snap["turns"][-1], "text": "Look at the ones first.", "source": "model"}
    assert set(calls[0]) == {"coach", "concept", "lesson", "problem", "learner_message"}
    assert "answer" not in json.dumps(calls[0]["problem"])
    # Typed answers and short requests never wait on the model.
    send(client, learner, "say", text="hint")
    # The reply was help, so the solve is recorded with it.
    assert solve(client, learner, talk)["turns"][-2]["outcome"] == "with-help"
    assert len(calls) == 1


@pytest.mark.parametrize("bad", ["leak", "link", "long", "fail"])
def test_unusable_model_replies_fall_back_to_the_lesson(client, learner, model, bad):
    _, reply = model
    move_plant(client, learner)
    send(client, learner, "support", level=ALONE)
    talk = move(client, learner, "next")
    reply.update({
        "leak": {"reply": f"The sum is {right(talk)['label']}."}, "link": {"reply": "See https://example.com"},
        "long": {"reply": "word " * 200}, "fail": {"fail": True},
    }[bad])
    snap = send(client, learner, "say", text="why do the ones matter so much here?")
    if bad == "leak":
        # A reply that names the answer is never shown; the learner is told why, and no help is spent.
        assert snap["turns"][-1]["text"] == CHOICE_LINE
    else:
        assert snap["turns"][-1]["kind"] == "hint"
    assert all(t.get("source") != "model" for t in snap["turns"])


def test_a_model_misreading_cannot_reveal_or_end_a_problem(client, learner, model):
    _, reply = model
    talk = move_plant(client, learner)
    for misread in ("answer", "next", "stop"):
        reply.update({"intent": misread, "reply": ""})
        snap = send(client, learner, "say", text="hmm where do the ones go in this kind of sum?")
        assert snap["live"]["state"]["item"]["id"] == talk["live"]["state"]["item"]["id"]
        assert max(t.get("rung", 0) for t in snap["turns"]) < 3


def _said_since(snap, after_id):
    return [t["text"] for t in snap["turns"] if t["id"] > after_id and t["kind"] == "text"]


def test_toggling_help_back_and_forth_between_problems_says_it_once(client, learner, talk):
    """Founder's report (2026-12-22): toggling the help setting repeated 'The next one ...' lines."""
    snap = solve(client, learner, talk)
    assert snap["live"] is None
    mark = snap["turns"][-1]["id"]
    for level in (SHOWN, STARTED, SHOWN, STARTED, ALONE):
        snap = send(client, learner, "support", level=level)
    said = _said_since(snap, mark)
    assert said == ["The next one comes with no help. You can still ask for it."]


def test_toggling_help_on_an_open_problem_never_stacks_notices_or_examples(client, learner, talk):
    mark = talk["turns"][-1]["id"]
    for level in (ALONE, STARTED, ALONE, STARTED, ALONE):
        snap = send(client, learner, "support", level=level)
    notices = [t for t in _said_since(snap, mark) if "next one" in t or "No help" in t]
    assert len(notices) == 1, notices
    for level in (SHOWN, ALONE, SHOWN):
        snap = send(client, learner, "support", level=level)
    examples = [t for t in snap["turns"] if t["id"] > mark and t["kind"] == "example"]
    assert len(examples) == 1
    assert snap["live"]["state"]["item"]["id"] == talk["live"]["state"]["item"]["id"]


# Founder's report (2026-12-23): on the live coach, "lets try new skill" got "I may not have an answer to
# exactly that. This is the key idea here." and the same kind of problem again. Asks to move are acted on;
# asks the coach can't do get an honest line and the nearest moves, never the key idea.
KEY_IDEA = "I may not have an answer to exactly that. This is the key idea here."


@pytest.mark.parametrize("text, expected", [
    ("lets try new skill", "switch"), ("can we do a different topic?", "switch"),
    ("switch to something else", "switch"), ("another skill please", "switch"),
    ("go back", "back"), ("take me back to what I was doing", "back"),
    ("pause this skill", "drop"), ("remove this topic", "drop"), ("I want to delete this skill", "drop"),
    ("one more please", "next"), ("let's try a new one", "next"), ("pause", "stop"),
])
def test_navigation_intents(text, expected):
    assert coach_words.intent(text) == expected


def _coach_said(snap, mark):
    return [
        t["text"] for t in snap["turns"] if t["id"] > mark and t["kind"] == "text" and t["role"] == "coach"
    ]


def _no_key_idea(snap, mark):
    said = _said_since(snap, mark)
    assert KEY_IDEA not in said, said
    assert all(t["kind"] != "hint" for t in snap["turns"] if t["id"] > mark)


def test_asking_for_a_new_skill_offers_the_other_skills(client, learner, talk):
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text="lets try new skill")
    _no_key_idea(snap, mark)
    plants = [m for m in snap["moves"] if m["command"]["move"] == "plant"]
    assert [m["command"]["skillId"] for m in plants] == ["read-sheet-music"], snap["moves"]
    # One tap goes there.
    snap = send(client, learner, **plants[0]["command"])
    assert snap["live"]["state"]["item"]["id"] != talk["live"]["state"]["item"]["id"]


def test_going_back_returns_to_the_concept_practised_before(client, learner, talk):
    first = talk["concept"]["id"] if talk.get("concept") else None
    solve(client, learner, talk)
    snap = send(client, learner, "say", text="lets try new skill")
    plant = next(m for m in snap["moves"] if m["command"]["move"] == "plant")
    snap = send(client, learner, **plant["command"])
    other = snap["live"]["state"]["item"]["id"]
    mark = snap["turns"][-1]["id"]
    snap = send(client, learner, "say", text="go back")
    _no_key_idea(snap, mark)
    assert snap["live"]["state"]["item"]["id"] != other
    with next(db.get_session()) as session:
        row = session.scalar(select(CoachSession).where(CoachSession.learner_id == learner))
        assert find_skill_of(row.concept_id) == "mental-addition"
    assert first is None or row.concept_id == first


def find_skill_of(concept_id):
    from learningto_api.content.catalog import find_concept

    return find_concept(concept_id)[0].id


def test_going_back_with_nowhere_to_go_says_so_and_offers_moves(client, learner, talk):
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text="go back")
    _no_key_idea(snap, mark)
    assert snap["moves"], "offers somewhere to go"
    assert snap["live"]["state"]["item"]["id"] == talk["live"]["state"]["item"]["id"]


def test_pausing_or_removing_a_skill_gets_an_honest_reply_and_the_nearest_moves(client, learner, talk):
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text="remove this topic")
    _no_key_idea(snap, mark)
    said = _coach_said(snap, mark)
    assert len(said) == 1 and "garden" in said[0], said
    assert "Stop here" in labels(snap)
    assert snap["live"]["state"]["item"]["id"] == talk["live"]["state"]["item"]["id"]


def test_the_model_reading_a_switch_offers_skills_not_the_key_idea(client, learner, model):
    _, reply = model
    talk = move_plant(client, learner)
    mark = talk["turns"][-1]["id"]
    reply.update({"intent": "switch", "reply": ""})
    snap = send(client, learner, "say", text="honestly I think I would rather learn music reading instead")
    _no_key_idea(snap, mark)
    assert any(m["command"]["move"] == "plant" for m in snap["moves"])


def test_a_model_read_action_becomes_a_one_tap_offer_not_the_key_idea(client, learner, model):
    _, reply = model
    talk = move_plant(client, learner)
    for read, move_name in (("next", "next"), ("stop", "stop")):
        mark = send(client, learner, "say", text="hint")["turns"][-1]["id"]
        reply.update({"intent": read, "reply": ""})
        snap = send(client, learner, "say", text="hmm I reckon I am kind of finished with this sum honestly")
        _no_key_idea(snap, mark)
        assert snap["moves"][0]["command"]["move"] == move_name and snap["moves"][0]["primary"], snap["moves"]
        assert snap["live"]["state"]["item"]["id"] == talk["live"]["state"]["item"]["id"]


def test_the_model_reading_something_the_coach_cannot_do_gets_an_honest_reply(client, learner, model):
    _, reply = model
    talk = move_plant(client, learner)
    mark = talk["turns"][-1]["id"]
    reply.update({"intent": "other", "reply": ""})
    snap = send(client, learner, "say", text="could you email my progress to my teacher every friday")
    _no_key_idea(snap, mark)
    said = _coach_said(snap, mark)
    assert said and "can't" in said[-1], said
    assert snap["moves"]


def test_the_prompt_says_what_each_intent_means():
    for name in coach_model.Reading.model_json_schema()["properties"]["intent"]["enum"]:
        assert f'"{name}"' in coach_model.SYSTEM, name


def test_a_plain_ask_for_another_skill_wins_over_a_model_reading_it_as_next(client, learner, model):
    _, reply = model
    talk = move_plant(client, learner)
    mark = talk["turns"][-1]["id"]
    reply.update({"intent": "next", "reply": ""})
    snap = send(client, learner, "say", text="I think I'd like to try a completely new skill now please")
    _no_key_idea(snap, mark)
    assert any(m["command"]["move"] == "plant" for m in snap["moves"]), snap["moves"]


# Founder's report (2026-12-23): "hi" got "I didn't follow that…" and "which model are you" got "I can't do
# that here…". The coach is a chat: the model words the reply to anything that isn't an answer, in one voice,
# while code still decides grading, progress and moves, and never shows the answer.
FIXED = ("I didn't follow that", "I can't do that here", "I may not have an answer", "I don't have an answer")


def _fixed_lines(snap, mark):
    return [s for s in _coach_said(snap, mark) if s.startswith(FIXED)]


@pytest.mark.parametrize("text, intent, said", [
    ("hi", "chat", "Hi! We're on two-digit addition. Want to try this one?"),
    ("which model are you", "chat", "I'm LearningTo's practice coach, running on an OpenAI model."),
    ("purple elephants dancing", "unclear", "I'm not sure what you mean. Do you want a hint or a new topic?"),
    ("could you email my progress to my teacher every friday", "other",
     "I can't send email. Your progress stays in your garden."),
])
def test_the_model_words_the_reply_to_talk_that_is_not_an_answer(client, learner, model, text, intent, said):
    _, reply = model
    talk = move_plant(client, learner)
    mark = talk["turns"][-1]["id"]
    reply.update({"intent": intent, "reply": said})
    snap = send(client, learner, "say", text=text)
    last = snap["turns"][-1]
    assert (last["text"], last.get("source")) == (said, "model"), snap["turns"][-3:]
    assert _fixed_lines(snap, mark) == []
    # Talk is not help: nothing opens, the problem stays, and a solve after it still counts as alone.
    assert all(t["kind"] != "hint" for t in snap["turns"] if t["id"] > mark)
    assert snap["live"]["state"]["item"]["id"] == talk["live"]["state"]["item"]["id"]
    done = solve(client, learner, talk)
    assert [t["outcome"] for t in done["turns"] if "outcome" in t][-1] == "alone", done["turns"][-3:]


def test_the_model_knows_what_it_is_and_what_is_on_screen(client, learner, model):
    calls, reply = model
    move_plant(client, learner)
    reply.update({"intent": "chat", "reply": "I'm LearningTo's practice coach."})
    send(client, learner, "say", text="which model are you")
    assert calls[-1]["coach"] == {"app": "LearningTo", "model": get_settings().practice_model}
    assert "answer" not in json.dumps(calls[-1]["problem"])


def test_a_chat_reply_that_names_the_answer_is_never_shown(client, learner, model):
    _, reply = model
    talk = move_plant(client, learner)
    reply.update({"intent": "chat", "reply": f"Sure, it's {right(talk)['label']}."})
    snap = send(client, learner, "say", text="hi there, could you just tell me what it is")
    said = " ".join(t.get("text") or "" for t in snap["turns"] if t["role"] == "coach")
    assert right(talk)["label"] not in said
    assert all(t.get("source") != "model" for t in snap["turns"])


def test_without_a_model_a_greeting_gets_a_greeting(client, learner, talk):
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text="hi")
    said = _coach_said(snap, mark)
    assert said and said[-1].startswith("Hi"), said
    assert _fixed_lines(snap, mark) == []


def test_another_topic_offers_the_other_topics_in_this_skill_and_keeps_skip_apart(client, learner):
    send(client, learner, "open")
    talk = move(client, learner, "plant", skillId="read-sheet-music")
    solve(client, learner, talk)
    snap = move(client, learner, "next")
    snap = send(client, learner, "say", text="can we do another topic")
    goes = [m["command"].get("conceptId") for m in snap["moves"] if m["command"]["move"] == "go"]
    assert {"treble-notes", "bass-notes", "note-values"} <= set(goes), snap["moves"]
    assert any(m["command"]["move"] == "plant" for m in snap["moves"])
    # Places carry a group, so the screen keeps Skip and the help step apart from them.
    for m in snap["moves"]:
        assert m["group"] == ("place" if m["command"]["move"] in ("go", "plant") else "here"), m


def test_a_reply_that_names_a_choice_is_rewritten_once_without_it(client, learner, monkeypatch):
    """Live eval (2026-12-23): explaining the staff, the model said "line 2" on a problem whose answer is
    Line 2, so the filter dropped a good reply. One rewrite, asked without the key, keeps the chat going."""
    talk = move_plant(client, learner)
    choice = right(talk)["label"]
    replies = iter([f"Think about {choice} and the others.", "Split the tens from the ones first."])
    asked = []

    def post(url, **kwargs):
        asked.append(kwargs["json"]["messages"])
        content = json.dumps({"intent": "explain", "reply": next(replies)})
        body = {"choices": [{"message": {"content": content}}]}
        return httpx.Response(200, json=body, request=httpx.Request("POST", url))

    monkeypatch.setenv("LEARNINGTO_PRACTICE_MODEL_API_KEY", "test")
    get_settings.cache_clear()
    monkeypatch.setattr(coach_model.httpx, "post", post)
    snap = send(client, learner, "say", text="why do the ones matter so much in these sums?")
    assert len(asked) == 2 and "choice" in asked[1][-1]["content"]
    assert "answer" not in json.dumps(json.loads(asked[1][1]["content"])["problem"])
    assert snap["turns"][-1]["text"] == "Split the tens from the ones first."


# Review breaker-chat-1 (2026-12-23), .reviews/coach-chat/review.json.
CHOICE_LINE = "I can't talk about the choices while this one is open. Ask me again once it's done."


def test_asking_about_any_choice_gets_the_same_reply_so_nothing_gives_the_answer_away(client, learner, model):
    """B1: a reply naming a wrong choice was shown, one naming the right one was replaced: an oracle."""
    _, reply = model
    talk = move_plant(client, learner)
    item = stored(talk["live"]["state"]["item"]["id"])
    seen = set()
    for choice in item["choices"]:
        for intent in ("explain", "chat"):
            reply.update({"intent": intent, "reply": f"I can't confirm whether {choice['label']} is right."})
            text = "what do you reckon about the options here, which way leans?"
            snap = send(client, learner, "say", text=text)
            last = snap["turns"][-1]
            assert not any(c["label"] in (last.get("text") or "") for c in item["choices"]), last
            seen.add(last.get("text"))
    assert seen == {CHOICE_LINE}, seen


def test_an_off_topic_answer_is_not_counted_as_help(client, learner, model):
    """M4: "what's the capital of France?" made the next solve "with help"."""
    _, reply = model
    talk = move_plant(client, learner)
    reply.update({"intent": "aside", "reply": "Paris. Now back to your sum."})
    send(client, learner, "say", text="what's the capital of France? just curious")
    done = solve(client, learner, talk)
    assert [t["outcome"] for t in done["turns"] if "outcome" in t][-1] == "alone"


@pytest.mark.parametrize("text, starts", [
    ("which model are you", "I'm LearningTo's practice coach"),
    ("who made you", "I'm LearningTo's practice coach"),
    ("thanks", "You're welcome"), ("thank you!", "You're welcome"), ("ok cool", "Okay"),
])
def test_without_a_model_small_talk_gets_a_person_like_reply(client, learner, talk, text, starts):
    """M5: with no model, "which model are you", "thanks" and "ok cool" got the fixed lines."""
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text=text)
    said = _coach_said(snap, mark)
    assert said and said[-1].startswith(starts), said
    assert all(t["kind"] != "hint" for t in snap["turns"] if t["id"] > mark)


def _places(snap):
    return [m for m in snap["moves"] if m.get("group") == "place"]


def test_switching_keeps_this_problems_moves_and_never_offers_a_topic_twice(client, learner):
    """m1, m3: two chips opened the same topic; hint and Skip vanished while places were offered."""
    send(client, learner, "open")
    talk = move(client, learner, "plant", skillId="read-sheet-music")
    solve(client, learner, talk)
    move(client, learner, "next")
    snap = send(client, learner, "say", text="can we do another topic")
    here = [m["command"]["move"] for m in snap["moves"] if m.get("group") == "here"]
    assert "next" in here and "hint" in here, snap["moves"]
    targets = [m["command"].get("conceptId") or m["command"].get("skillId") for m in _places(snap)]
    assert len(targets) == len(set(targets)), targets
    # "Another topic" puts this skill's topics first; "a new skill" puts the other skills first (M1).
    assert _places(snap)[0]["command"]["move"] == "go"
    snap = send(client, learner, "say", text="lets try new skill")
    assert _places(snap)[0]["command"]["move"] == "plant", _places(snap)


def test_another_topic_before_any_are_open_says_why(client, learner):
    """m2: early in a skill, "another topic" offered nothing from it and didn't say why."""
    send(client, learner, "open")
    talk = move(client, learner, "plant", skillId="read-sheet-music")
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text="can we do another topic")
    said = _coach_said(snap, mark)
    assert any("once you've solved" in s for s in said), said


def test_small_talk_with_a_model_that_gives_no_reply_still_gets_a_reply(client, learner, model):
    """The browser suite's model double reads everything as a question with no words: small talk still gets an
    answer, not the lesson's "I don't have an answer to that"."""
    _, reply = model
    talk = move_plant(client, learner)
    mark = talk["turns"][-1]["id"]
    reply.update({"intent": "explain", "reply": ""})
    snap = send(client, learner, "say", text="which model are you")
    assert _coach_said(snap, mark)[-1].startswith("I'm LearningTo's practice coach")



# Follow-up review (breaker-chat-1, a587b36): N1, N2, N4, m1, m2.
def test_a_method_question_the_model_answers_counts_as_help(client, learner, model):
    """N1: "how do I do this?" was explained, but the solve was recorded as on your own."""
    _, reply = model
    talk = move_plant(client, learner)
    reply.update({"intent": "explain", "reply": "Split each number into tens and ones, then add each part."})
    send(client, learner, "say", text="how do I do this?")
    done = solve(client, learner, talk)
    assert [t["outcome"] for t in done["turns"] if "outcome" in t][-1] == "with-help"


@pytest.mark.parametrize("text, expected", [
    ("thanks, next one", "next"), ("thank you, next", "next"),
    ("thanks, stop", "stop"), ("ok thanks bye", "stop"),
])
def test_thanks_in_front_of_a_request_still_does_it(client, learner, talk, text, expected):
    """N2: "thanks, next one" got "You're welcome" and nothing moved."""
    snap = send(client, learner, "say", text=text)
    if expected == "next":
        assert snap["live"]["state"]["item"]["id"] != talk["live"]["state"]["item"]["id"]
    else:
        assert snap["live"] is None


@pytest.mark.parametrize("text", ["no thanks", "what are you asking me?"])
def test_small_talk_words_inside_other_messages_are_not_small_talk(text):
    assert not (coach_words.thanks(text) or coach_words.about_me(text))


def test_a_reply_saying_first_is_not_blocked_on_first_note_problems():
    """N4: on "First note" ... "Fourth note" problems, any reply with "first" was blocked."""
    assert not coach_words.names_choice("First, find a line you know, then count up.", "First note")
    assert coach_words.names_choice("It's the first note.", "First note")
    assert coach_words.names_choice("Try 54.", "54")


def test_a_back_chip_and_its_skill_are_not_offered_twice_and_waiting_topics_are_explained(client, learner):
    """m1, m2: "Back to Two-digit addition" sat beside "Mental addition"; with Back on offer, the line about
    topics opening later was skipped."""
    talk = move_plant(client, learner)
    solve(client, learner, talk)
    send(client, learner, "say", text="lets try new skill")
    move(client, learner, "plant", skillId="read-sheet-music")
    snap = send(client, learner, "say", text="can we do another topic")
    places = _places(snap)
    assert not any(m["command"].get("skillId") == "mental-addition" for m in places), places
    assert places[0]["label"].startswith("Back to"), places
    assert any("once you've solved" in s for s in _coach_said(snap, 0)), snap["turns"][-2:]



# Review breaker-chat-1, second follow-up (1f20696): N6, N8.
@pytest.mark.parametrize(
    "text, starts",
    [
        ("what are you exactly?", "I'm LearningTo's practice coach"),
        ("who are you even", "I'm LearningTo's practice coach"),
        ("no thanks", "Okay"),
        ("no thank you", "Okay"),
        ("nah thanks", "Okay"),
        ("nope, thank you", "Okay"),
        ("no no", "Okay"),
        ("thanks but no", "Okay"),
        ("no, thanks for nothing", "Okay"),
        ("who are you anyway", "I'm LearningTo's practice coach"),
        ("what are you?? lol", "I'm LearningTo's practice coach"),
    ],
)
def test_without_a_model_near_variants_of_small_talk_get_a_reply(client, learner, talk, text, starts):
    """N6: "what are you exactly?" got the lesson line and "no thanks" the command list."""
    mark = talk["turns"][-1]["id"]
    snap = send(client, learner, "say", text=text)
    assert _coach_said(snap, mark)[-1].startswith(starts)


@pytest.mark.parametrize(
    "reply, label, named",
    [
        ("It's the third one.", "Third note", True),
        ("Go with the second.", "Second note", True),
        ("First, find a line you know, then count up.", "First note", False),
        ("Count from the first line at the bottom.", "First note", False),
        ("It's the first note.", "First note", True),
        ("The fourth one is right.", "Fourth note", True),
        ("It's the 3rd one.", "Third note", True),
        ("Go for number three.", "Third note", True),
        ("The first is right.", "First note", True),
        ("I'd say the first.", "First note", True),
        ("First.", "First note", True),
        ("Definitely the fourth!", "Fourth note", True),
        ("Choose 4.", "Fourth note", True),
        ("Count which line is first, then the second.", "Second note", False),
        ("Which note is first? Count from the left.", "First note", False),
        ("Start with the first, then the second.", "Second note", False),
    ],
)
def test_ordinal_choices_are_caught_when_picked_but_not_in_ordinary_words(reply, label, named):
    """N8: "the third one" slipped through, while every "first" cost a rewrite."""
    assert coach_words.picks_choice(reply, label) is named


@pytest.mark.parametrize(
    "reply, asks",
    [
        # Main's wide trigger stays (F1): a step word costs one rewrite, and the rewrite is then shown.
        ("First, find a line you know, then count up.", 2),
        ("Count which line is first, then the second.", 2),
        ("Count up from the bottom line.", 1),
        ("The fourth one is right.", 2),
        ("The fourth option looks right.", 2),
        ("It's the 3rd one.", 2),
        ("Go for number three.", 2),
        ("The first is right.", 2),
        ("It's probably the fourth.", 2),
        ("The first would be my guess.", 2),
        ("The first fits.", 2),
        ("First, I think.", 2),
        ("The fourth's right.", 2),
    ],
)
def test_ordinal_choices_cost_a_rewrite_only_when_a_reply_picks_one(model, reply, asks):
    """F1 over N8 (b): any choice word costs a rewrite, as on main; a reply without one costs one call."""
    calls, said = model
    said["reply"] = reply
    problem = {"choices": ["First note", "Second note", "Third note", "Fourth note"]}
    coach_model.read("how do I read this?", coach_model.Context("Notes", [], problem))
    assert len(calls) == asks


def test_asked_for_places_lead_the_row_and_this_problems_moves_follow(client, learner, talk):
    """F7: the coach's order decides which group leads; the row draws it as given."""
    snap = send(client, learner, "say", text="lets try new skill")
    groups = [m["group"] for m in snap["moves"]]
    assert groups[0] == "place" and "here" in groups
    assert groups.index("here") > max(i for i, g in enumerate(groups) if g == "place")


@pytest.mark.parametrize(
    "reply",
    [
        "The first would be my guess.",
        "The first has to be it.",
        "The first can't be wrong.",
        "First, I think.",
    ],
)
def test_the_rewrite_trigger_is_never_narrower_than_naming_the_choice_word(reply):
    """F1: whatever main's check caught still costs a rewrite."""
    assert coach_words.gives_away(reply, "First note")
    assert coach_words.may_name_choice(reply, "First note")
