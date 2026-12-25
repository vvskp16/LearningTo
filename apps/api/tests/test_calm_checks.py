"""Calm checks (design-system "Nudge, never force" and "Calm check list", 2026-12-23).

A learner with many skills never faces a long list: at most DUE_LIMIT checks are offered, skills used in
the last two weeks first; a skill left for two weeks with checks due is offered once as an away skill; a
whole skill can be paused for a week or a month or removed, and brought back, with its progress kept.
"""

from __future__ import annotations

from datetime import datetime
from uuid import uuid4

import pytest
from test_loop import answer, answer_key, practise

from learningto_api.services.loop import AWAY_AFTER, DUE_LIMIT

MUSIC = "read-sheet-music"
ADDITION = "mental-addition"
SUM = "add-two-digit-numbers"
MUSIC_CONCEPTS = ["lines-spaces", "treble-notes", "bass-notes", "ledger-lines", "note-values"]


@pytest.fixture
def learner(client) -> str:
    return client.post("/api/learners", json={"name": "Sam"}).json()["id"]


def solve(client, learner, concept):
    item = practise(client, learner, concept)
    r = answer(client, learner, item["id"], answer_key(item["id"])[0])
    assert r.status_code == 200, r.text


def garden(client, learner):
    return client.get(f"/api/learners/{learner}/garden").json()


def due_ids(client, learner):
    return [d["concept_id"] for d in garden(client, learner)["due"]]


def skill_nudge(client, learner, action, skill=MUSIC, length=None, confirm=False):
    body: dict = {"action": action, "confirm": confirm}
    if length:
        body["length"] = length
    return client.post(f"/api/learners/{learner}/skills/{skill}/nudge", json=body)


def day30(client, learner, clock):
    """Mental addition tried once and left; sheet music in regular use with five concepts due."""
    solve(client, learner, SUM)
    clock.advance(20)
    for c in MUSIC_CONCEPTS:
        solve(client, learner, c)
    clock.advance(5)


def test_at_most_three_checks_are_offered_and_the_rest_are_counted(client, learner, clock):
    for c in MUSIC_CONCEPTS:
        solve(client, learner, c)
    clock.advance(5)
    g = garden(client, learner)
    assert DUE_LIMIT == 3
    assert len(g["due"]) == 3
    assert g["waiting"] == 2
    recalls = [d["recall"] for d in g["due"]]
    assert recalls == sorted(recalls)  # most at risk first within a skill in use
    # Every due concept still says so on its plant: the cap is about the list, not the garden.
    plot = next(b for b in g["beds"] if b["skill"]["id"] == MUSIC)
    assert sum(c["due"] for c in plot["concepts"]) == 5


def test_a_run_of_checks_starts_with_the_offered_ones_only(client, learner, clock):
    for c in MUSIC_CONCEPTS:
        solve(client, learner, c)
    clock.advance(5)
    offered = due_ids(client, learner)
    r = client.post(f"/api/learners/{learner}/checks", json={})
    assert r.status_code == 201, r.text
    assert r.json()["concept_id"] == offered[0]


def test_a_skill_left_two_weeks_is_offered_once_as_away_not_as_checks(client, learner, clock):
    day30(client, learner, clock)
    g = garden(client, learner)
    assert SUM not in [d["concept_id"] for d in g["due"]]
    assert [a["skill_id"] for a in g["away"]] == [ADDITION]
    away = g["away"][0]
    assert away["due_count"] == 1 and away["concept_id"] == SUM
    assert 24 <= away["days_away"] <= 26
    assert len(g["due"]) == 3 and g["waiting"] == 2  # the away skill is not counted as waiting


def test_away_starts_two_weeks_after_the_learner_moved_on(client, learner, clock):
    solve(client, learner, SUM)
    clock.advance(AWAY_AFTER.days - 1)
    solve(client, learner, MUSIC_CONCEPTS[0])  # still learning, elsewhere
    clock.advance(1)
    g = garden(client, learner)
    assert g["away"] == [] and SUM in due_ids(client, learner)  # moved on 13 days ago
    solve(client, learner, MUSIC_CONCEPTS[1])
    clock.advance(1)
    g = garden(client, learner)
    assert [a["skill_id"] for a in g["away"]] == [ADDITION] and SUM not in due_ids(client, learner)


def test_a_run_after_a_break_keeps_the_other_checks_due_not_away(client, learner, clock):
    # Review F6: answering the first check of a return run doesn't make the other skill "away".
    solve(client, learner, SUM)
    solve(client, learner, MUSIC_CONCEPTS[0])
    clock.advance(60)
    first = due_ids(client, learner)
    assert sorted(first) == sorted([SUM, MUSIC_CONCEPTS[0]])
    item = client.post(f"/api/learners/{learner}/checks", json={"concept_id": MUSIC_CONCEPTS[0]}).json()
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    g = garden(client, learner)
    assert g["away"] == [] and due_ids(client, learner) == [SUM]


def test_an_opened_but_unanswered_check_changes_nothing_on_home(client, learner, clock):
    # Review F4: pressing Recall on the away row and coming Back leaves Home as it was.
    day30(client, learner, clock)
    before = garden(client, learner)
    r = client.post(f"/api/learners/{learner}/checks", json={"concept_id": SUM})
    assert r.status_code == 201, r.text
    after = garden(client, learner)
    assert after["away"] == before["away"] and after["due"] == before["due"]
    assert after["waiting"] == before["waiting"]


def test_a_paused_or_removed_skill_suggests_nothing_new(client, learner, clock):
    # Review F3: the coach and Home's "Up next" never lead into a resting skill.
    solve(client, learner, MUSIC_CONCEPTS[0])
    solve(client, learner, SUM)
    plot = lambda: next(b for b in garden(client, learner)["beds"] if b["skill"]["id"] == MUSIC)  # noqa: E731
    assert plot()["suggested"] is not None
    assert skill_nudge(client, learner, "pause", length="month").status_code == 200
    assert plot()["suggested"] is None
    assert skill_nudge(client, learner, "resume").status_code == 200
    assert plot()["suggested"] is not None
    assert skill_nudge(client, learner, "remove", confirm=True).status_code == 200
    assert plot()["suggested"] is None
    opening = coach(client, learner, operation="open")
    music = {c["id"] for c in plot()["concepts"]}
    assert opening["concept"] is None or opening["concept"]["id"] not in music
    assert not [m for m in opening["moves"] if m["command"].get("conceptId") in music]


def coach(client, learner, **command):
    r = client.post(
        f"/api/learners/{learner}/coach/commands", json=command, headers={"Idempotency-Key": uuid4().hex}
    )
    assert r.is_success, r.text
    return r.json()


def answer_coach_check(client, learner, view):
    item = view["live"]["state"]["item"]["id"]
    return coach(client, learner, operation="action", version="1.0", action={
        "name": "submit-answer", "surfaceId": f"exercise-{item}", "sourceComponentId": "choices",
        "timestamp": "2026-01-05T09:00:00Z", "context": {"itemId": item, "choiceId": answer_key(item)[0]},
    })


def test_a_run_started_for_three_checks_ends_after_three(client, learner, clock):
    # Review F1: with twelve ready, "Start 3 checks" asks three and then ends, on Home's run and the coach's.
    for c in MUSIC_CONCEPTS:
        solve(client, learner, c)
    solve(client, learner, SUM)
    clock.advance(5)
    g = garden(client, learner)
    assert len(g["due"]) == 3 and g["waiting"] == 3
    view = coach(client, learner, operation="open")
    assert "3 more can wait." in view["turns"][-1]["text"]
    start = view["moves"][0]
    assert start["label"] == "Start 3 checks"
    asked = []
    view = coach(client, learner, **start["command"])
    for n in range(3):
        asked.append(view["concept"]["id"])
        view = answer_coach_check(client, learner, view)
        labels = [m["label"] for m in view["moves"]]
        left = 2 - n
        expected = "Next check" if left == 1 else f"Next check, {left} left"
        assert (expected in labels) == (left > 0), labels
        if left:
            step = next(m for m in view["moves"] if m["label"] == expected)
            view = coach(client, learner, **step["command"])
    assert asked == [d["concept_id"] for d in g["due"]]


def test_back_from_a_break_with_everything_gets_capped_checks_not_away_rows(client, learner, clock):
    solve(client, learner, SUM)
    for c in MUSIC_CONCEPTS:
        solve(client, learner, c)
    clock.advance(60)
    g = garden(client, learner)
    assert g["away"] == []
    assert len(g["due"]) == 3 and g["waiting"] == 3


def test_recall_on_an_away_skill_runs_its_check_and_it_is_no_longer_away(client, learner, clock):
    day30(client, learner, clock)
    r = client.post(f"/api/learners/{learner}/checks", json={"concept_id": SUM})
    assert r.status_code == 201, r.text
    item = r.json()
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    assert garden(client, learner)["away"] == []


def test_pause_a_whole_skill_for_a_week_then_it_returns(client, learner, clock):
    day30(client, learner, clock)
    r = skill_nudge(client, learner, "pause", length="week")
    assert r.status_code == 200, r.text
    plot = r.json()
    assert plot["paused_until"] is not None and plot["removed"] is False
    assert not any(c["due"] for c in plot["concepts"])
    assert all(c["memory"] is not None for c in plot["concepts"] if c["id"] in MUSIC_CONCEPTS)
    g = garden(client, learner)
    assert g["due"] == [] and g["waiting"] == 0
    assert [a["skill_id"] for a in g["away"]] == [ADDITION]
    # "The next check" never picks a paused skill.
    assert client.post(f"/api/learners/{learner}/checks", json={}).json()["code"] == "nothing-due"
    clock.advance(7)
    assert len(due_ids(client, learner)) == 3


def test_pause_a_skill_for_a_month(client, learner, clock):
    day30(client, learner, clock)
    plot = skill_nudge(client, learner, "pause", length="month").json()
    until = datetime.fromisoformat(plot["paused_until"])
    now = datetime.fromisoformat(garden(client, learner)["now"])
    assert 28 <= (until - now).days <= 31
    clock.advance(27)
    assert due_ids(client, learner) == []
    clock.advance(4)
    assert len(due_ids(client, learner)) == 3


def test_removing_a_skill_warns_while_it_is_barely_recalled_and_keeps_progress(client, learner, clock):
    day30(client, learner, clock)
    r = skill_nudge(client, learner, "remove")
    assert r.status_code == 409 and r.json()["code"] == "confirm-remove"
    assert "remember it less well later" in r.json()["detail"]
    assert len(due_ids(client, learner)) == 3  # nothing changed
    plot = skill_nudge(client, learner, "remove", confirm=True).json()
    assert plot["removed"] is True
    assert sum(len(c["attempts"]) for c in plot["concepts"]) == len(MUSIC_CONCEPTS)
    clock.advance(90)
    assert [d["skill_id"] for d in garden(client, learner)["due"]] in ([], [ADDITION])
    assert MUSIC not in [a["skill_id"] for a in garden(client, learner)["away"]]


def test_removing_a_well_recalled_skill_needs_no_warning(client, learner, clock):
    solve(client, learner, SUM)
    for _ in range(2):
        clock.advance(30)
        item = client.post(f"/api/learners/{learner}/checks", json={"concept_id": SUM}).json()
        answer(client, learner, item["id"], answer_key(item["id"])[0])
    r = skill_nudge(client, learner, "remove", skill=ADDITION)
    assert r.status_code == 200, r.text
    assert r.json()["removed"] is True


def test_bring_a_skill_back_and_its_concept_pauses_stay(client, learner, clock):
    day30(client, learner, clock)
    one = MUSIC_CONCEPTS[0]
    client.post(f"/api/learners/{learner}/concepts/{one}/nudge", json={"action": "pause"})
    skill_nudge(client, learner, "pause", length="week")
    plot = skill_nudge(client, learner, "resume").json()
    assert plot["paused_until"] is None and plot["removed"] is False
    ids = due_ids(client, learner)
    assert one not in ids and len(ids) == 3 and len(set(ids)) == 3


def test_repeating_a_skill_choice_changes_nothing_more(client, learner, clock):
    day30(client, learner, clock)
    first = skill_nudge(client, learner, "pause", length="week").json()
    clock.advance(0.01)
    again = skill_nudge(client, learner, "pause", length="week").json()
    assert again["paused_until"] == first["paused_until"]  # a second press does not extend it
    assert skill_nudge(client, learner, "resume").status_code == 200
    assert skill_nudge(client, learner, "resume").status_code == 200


def test_recall_on_a_paused_skill_brings_the_skill_back(client, learner, clock):
    day30(client, learner, clock)
    skill_nudge(client, learner, "pause", length="month")
    r = client.post(f"/api/learners/{learner}/checks", json={"concept_id": MUSIC_CONCEPTS[1]})
    assert r.status_code == 201, r.text
    plot = client.get(f"/api/learners/{learner}/skills/{MUSIC}").json()
    assert plot["paused_until"] is None


def test_a_concept_pause_can_last_a_month(client, learner, clock):
    solve(client, learner, SUM)
    clock.advance(4)
    r = client.post(
        f"/api/learners/{learner}/concepts/{SUM}/nudge", json={"action": "pause", "length": "month"}
    )
    assert r.status_code == 200, r.text
    clock.advance(27)
    assert due_ids(client, learner) == [] and garden(client, learner)["away"] == []
    clock.advance(4)
    g = garden(client, learner)
    assert SUM in [d["concept_id"] for d in g["due"]] + [a["concept_id"] for a in g["away"]]


def test_skill_nudge_refuses_bad_input(client, learner, clock):
    assert skill_nudge(client, learner, "pause").status_code == 409  # not planted yet
    solve(client, learner, SUM)
    assert skill_nudge(client, learner, "pause", skill="no-such").status_code == 404
    assert skill_nudge(client, learner, "pause", skill=ADDITION, length="year").status_code == 422
    assert skill_nudge(client, learner, "explode", skill=ADDITION).status_code == 422


def test_the_coach_names_an_away_skill_when_nothing_else_is_waiting(client, learner, clock):
    # Review N16: with Read sheet music paused, the coach said "Nothing is waiting" while Home showed
    # Mental addition's away check. It now says so in one short line, and offers no check to start.
    day30(client, learner, clock)
    assert garden(client, learner)["away"]
    assert skill_nudge(client, learner, "pause", length="week").status_code == 200
    opening = coach(client, learner, operation="open")
    text = " ".join(t.get("text", "") for t in opening["turns"] if t.get("text"))
    assert "Mental addition has a check ready" in text and "Nothing is waiting" not in text
    assert not [m for m in opening["moves"] if m["command"].get("move") == "check"]
