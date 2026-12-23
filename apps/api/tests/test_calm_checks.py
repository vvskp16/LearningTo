"""Calm checks (design-system "Nudge, never force" and "Calm check list", 2026-12-23).

A learner with many skills never faces a long list: at most DUE_LIMIT checks are offered, skills used in
the last two weeks first; a skill left for two weeks with checks due is offered once as an away skill; a
whole skill can be paused for a week or a month or removed, and brought back, with its progress kept.
"""

from __future__ import annotations

from datetime import datetime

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
    g = garden(client, learner)
    assert g["away"] == [] and SUM in due_ids(client, learner)
    clock.advance(1)
    solve(client, learner, MUSIC_CONCEPTS[1])
    g = garden(client, learner)
    assert [a["skill_id"] for a in g["away"]] == [ADDITION] and SUM not in due_ids(client, learner)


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
