"""The read-only evidence audit: what was served, answered and shown, and what counts for a stage."""

from __future__ import annotations

from datetime import datetime, timedelta

import pytest
from conftest import T0
from test_loop import answer, answer_key, check, concept, help_, practise, surface_of

from learningto_api import db
from learningto_api.models import Memory, ServedItem
from learningto_api.services.evidence import counts_for_stage


def evidence(client, learner):
    r = client.get(f"/api/learners/{learner}/evidence")
    assert r.status_code == 200, r.text
    assert r.headers["cache-control"] == "no-store"
    return r.json()


def at(value: str | None) -> datetime | None:
    return None if value is None else datetime.fromisoformat(value)


def solve(client, learner, cid="treble-notes"):
    item = practise(client, learner, cid)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    return item


@pytest.fixture
def learner(client) -> str:
    return client.post("/api/learners", json={"name": "Sam"}).json()["id"]


def test_a_learner_with_no_checks_has_empty_lists(client, learner, clock):
    body = evidence(client, learner)
    assert body["checks"] == [] and body["concepts"] == []
    assert body["learner_id"] == learner and at(body["generated_at"]) == T0
    solve(client, learner)
    body = evidence(client, learner)
    assert body["checks"] == []
    [c] = body["concepts"]
    assert c["concept_id"] == "treble-notes" and c["checks_served"] == 0 and c["practice_attempts"] == 1


def test_a_fresh_pass_counts_for_the_stage(client, learner, clock):
    item = practise(client, learner)
    right, wrong = answer_key(item["id"])
    answer(client, learner, item["id"], wrong)
    help_(client, learner, item["id"], 0)
    help_(client, learner, item["id"], 1)
    answer(client, learner, item["id"], right)
    clock.advance(3.2)
    chk = check(client, learner).json()
    right, _ = answer_key(chk["id"])
    answer(client, learner, chk["id"], right)

    body = evidence(client, learner)
    [rec] = body["checks"]
    assert rec["item_id"] == chk["id"] and rec["concept_id"] == "treble-notes"
    assert rec["skill_id"] == "read-sheet-music" and rec["surface"] == surface_of(chk["id"])
    assert isinstance(rec["seed"], int)
    assert at(rec["served_at"]) == T0 + timedelta(days=3.2) == at(rec["answered_at"])
    # The gap runs from the last exposure, the practice answer, to when the check was served.
    assert at(rec["last_exposure_before"]) == T0 and rec["gap_days"] == pytest.approx(3.2)
    assert rec["fresh"] is True and rec["outcome"] == "alone" and rec["choice"] == right
    assert rec["correct"] is True and rec["skipped"] is False and rec["help_used"] is False
    assert rec["counts_for_stage"] is True

    [c] = body["concepts"]
    assert c == {
        "concept_id": "treble-notes",
        "skill_id": "read-sheet-music",
        "practice_items": 1,
        "practice_attempts": 2,
        "help_opens": 2,
        "examples_shown": 0,
        "checks_served": 1,
        "checks_passed": 1,
        "checks_qualifying": 1,
        "first_solve_at": c["first_solve_at"],
        "last_exposure_at": c["last_exposure_at"],
    }
    assert at(c["first_solve_at"]) == T0
    assert at(c["last_exposure_at"]) == T0 + timedelta(days=3.2)  # the check's revealed answer


def test_a_missed_or_skipped_check_is_listed_and_does_not_count(client, learner, clock):
    solve(client, learner)
    clock.advance(2)
    chk = check(client, learner).json()
    answer(client, learner, chk["id"], "dont-know")
    [rec] = evidence(client, learner)["checks"]
    assert rec["outcome"] == "not-yet" and rec["choice"] == "dont-know" and rec["skipped"] is True
    assert rec["correct"] is False and rec["counts_for_stage"] is False
    [c] = evidence(client, learner)["concepts"]
    assert (c["checks_served"], c["checks_passed"], c["checks_qualifying"]) == (1, 0, 0)


def test_a_seen_before_check_passes_but_does_not_count(client, learner, clock, five_rests):
    # With rests cut back to five surfaces, practise until every one has been seen.
    seen: set[str] = set()
    for _ in range(60):
        item = solve(client, learner, "rests")
        seen.add(surface_of(item["id"]))
        if len(seen) == 5:
            break
    assert len(seen) == 5
    clock.advance(4)
    chk = check(client, learner, "rests").json()
    answer(client, learner, chk["id"], answer_key(chk["id"])[0])
    [rec] = evidence(client, learner)["checks"]
    assert rec["fresh"] is False and rec["outcome"] == "alone" and rec["gap_days"] == pytest.approx(4)
    assert rec["counts_for_stage"] is False
    [c] = evidence(client, learner)["concepts"]
    assert (c["checks_passed"], c["checks_qualifying"]) == (1, 0)


def test_a_voided_check_is_listed_as_void_and_an_open_one_is_not(client, learner, clock):
    solve(client, learner)
    clock.advance(4)
    voided = check(client, learner).json()
    clock.advance(0.01)
    solve(client, learner)  # practice after the check opened voids it
    clock.advance(1)
    still_open = check(client, learner).json()
    assert still_open["id"] != voided["id"]

    body = evidence(client, learner)
    [rec] = body["checks"]
    assert rec["item_id"] == voided["id"] and rec["outcome"] == "void"
    assert rec["answered_at"] is None and rec["choice"] is None and rec["correct"] is None
    assert rec["gap_days"] is None and rec["last_exposure_before"] is None
    assert at(rec["resolved_at"]) == T0 + timedelta(days=4.01)
    assert rec["counts_for_stage"] is False
    [c] = body["concepts"]
    assert (c["checks_served"], c["checks_passed"], c["checks_qualifying"]) == (2, 0, 0)
    assert c["practice_items"] == 2


def test_a_pass_less_than_a_day_after_the_last_exposure_does_not_count(client, learner, clock):
    """The server refuses such checks now, so a legacy exposure is written in under the open check."""
    solve(client, learner)
    clock.advance(2)
    chk = check(client, learner).json()
    with next(db.get_session()) as session:
        memory = session.query(Memory).one()
        memory.last_exposure_at = clock.now - timedelta(hours=12)
        session.commit()
    answer(client, learner, chk["id"], answer_key(chk["id"])[0])
    [rec] = evidence(client, learner)["checks"]
    assert rec["outcome"] == "alone" and rec["fresh"] is True
    assert rec["gap_days"] == pytest.approx(0.5)
    assert at(rec["last_exposure_before"]) == clock.now - timedelta(hours=12)
    assert rec["counts_for_stage"] is False


def test_reading_the_evidence_writes_nothing(client, learner, clock):
    solve(client, learner)
    clock.advance(2)
    chk = check(client, learner).json()
    before = concept(client, learner)
    clock.advance(0.5)
    evidence(client, learner)
    evidence(client, learner)
    after = concept(client, learner)
    assert after["memory"] == before["memory"] and after["attempts"] == before["attempts"]
    with next(db.get_session()) as session:
        row = session.get(ServedItem, chk["id"])
        assert row.resolved_at is None and row.outcome is None  # the open check is not voided
    r = answer(client, learner, chk["id"], answer_key(chk["id"])[0]).json()
    assert r["outcome"] == "alone" and r["gap_days"] == pytest.approx(2)


def test_unknown_learner_is_a_404_like_other_routes(client):
    missing = "0" * 32
    r = client.get(f"/api/learners/{missing}/evidence")
    garden = client.get(f"/api/learners/{missing}/garden")
    assert r.status_code == 404 == garden.status_code
    assert r.json() == garden.json() == {"detail": "No such learner."}
    assert client.get("/api/learners/not-an-id/evidence").status_code == 422


@pytest.mark.parametrize(
    ("outcome", "fresh", "gap", "counts"),
    [
        ("alone", True, 1.0, True),
        ("alone", None, 3.0, True),  # unknown freshness reads as fresh, as on the web
        ("alone", False, 3.0, False),
        ("alone", True, 0.99, False),
        ("alone", True, None, False),
        ("not-yet", True, 3.0, False),
        ("with-help", True, 3.0, False),
        ("void", True, 3.0, False),
    ],
)
def test_counts_for_stage_mirrors_the_web_rule(outcome, fresh, gap, counts):
    assert counts_for_stage(outcome, fresh, gap) is counts
