"""The learning loop end to end, through HTTP, with a controllable clock."""

from __future__ import annotations

import pytest

from learningto_api import db
from learningto_api.models import ServedItem

SKILL = "read-sheet-music"


def answer_key(item_id: str) -> tuple[str, str]:
    """(right choice, a wrong choice), read from the server's own record."""
    session = next(db.get_session())
    served = session.get(ServedItem, item_id)
    assert served is not None
    right = served.snapshot["answer_id"]
    wrong = next(c["id"] for c in served.snapshot["choices"] if c["id"] != right)
    session.close()
    return right, wrong


@pytest.fixture
def learner(client) -> str:
    r = client.post("/api/learners", json={"name": "Sam"})
    assert r.status_code == 201
    return r.json()["id"]


def practise(client, learner, concept="treble-notes"):
    r = client.post(f"/api/learners/{learner}/practice", json={"concept_id": concept})
    assert r.status_code == 201, r.text
    return r.json()


def help_(client, learner, item_id, opened):
    return client.post(f"/api/learners/{learner}/items/{item_id}/help", json={"opened": opened})


def answer(client, learner, item_id, choice):
    return client.post(f"/api/learners/{learner}/items/{item_id}/answer", json={"choice_id": choice})


def concept(client, learner, cid="treble-notes"):
    plot = client.get(f"/api/learners/{learner}/skills/{SKILL}").json()
    return next(c for c in plot["concepts"] if c["id"] == cid)


def test_new_learner_has_an_empty_garden_and_a_catalog(client, learner):
    g = client.get(f"/api/learners/{learner}/garden").json()
    assert g["beds"] == [] and g["due"] == []
    assert g["catalog"][0]["id"] == SKILL and g["catalog"][0]["planted"] is False


def test_catalog_describes_the_home_skill_tree(client, learner):
    catalog = {s["id"]: s for s in client.get(f"/api/learners/{learner}/garden").json()["catalog"]}
    music, math = catalog[SKILL], catalog["mental-addition"]
    assert (music["domain"], math["domain"]) == ("Music", "Math")
    # Named areas become topics that, together, hold every concept once.
    assert [a["title"] for a in music["areas"]] == ["The staff", "Sharps and keys", "Rhythm"]
    placed = sorted(c for a in music["areas"] for c in a["concepts"])
    assert placed == sorted(c["id"] for c in music["outline"]) and len(placed) == music["concepts"]
    # A skill with one implicit area has no topic level: its concepts hang from the skill.
    assert math["areas"] == [] and [c["title"] for c in math["outline"]] == ["Two-digit addition"]


def test_planting_shows_every_concept_as_a_seed(client, learner):
    r = client.post(f"/api/learners/{learner}/beds", json={"skill_id": SKILL})
    assert r.status_code == 201
    plot = r.json()
    assert len(plot["concepts"]) == 12 and plot["suggested"] == "lines-spaces"
    assert all(c["attempts"] == [] and c["memory"] is None for c in plot["concepts"])
    ready = {c["id"] for c in plot["concepts"] if c["ready"]}
    assert ready == {"lines-spaces"}
    # The bed is split into areas that, together, hold every concept once.
    assert [a["id"] for a in plot["areas"]] == ["staff", "pitch", "rhythm"]
    placed = [cid for a in plot["areas"] for cid in a["concepts"]]
    assert sorted(placed) == sorted(c["id"] for c in plot["concepts"])


def test_served_problem_hides_the_answer(client, learner):
    item = practise(client, learner)
    assert "answer_id" not in item and item["help"] == []
    assert all(set(c) == {"id", "label"} for c in item["choices"])


def test_alone_solve_starts_memory_as_good(client, learner):
    item = practise(client, learner)
    right, _ = answer_key(item["id"])
    r = answer(client, learner, item["id"], right).json()
    assert r["correct"] and r["outcome"] == "alone" and r["memory_started"]
    c = concept(client, learner)
    assert c["memory"]["stability_days"] == pytest.approx(3.173)
    assert c["recall"] == pytest.approx(1.0)


def test_wrong_then_help_then_right_is_with_help(client, learner, clock):
    item = practise(client, learner)
    right, wrong = answer_key(item["id"])
    r = answer(client, learner, item["id"], wrong).json()
    assert r["correct"] is False and r["resolved"] is False
    h = client.post(f"/api/learners/{learner}/items/{item['id']}/help", json={"opened": 0}).json()
    assert h["help_rung"] == 1 and h["help"][0]["kind"] == "key-idea"
    h = client.post(f"/api/learners/{learner}/items/{item['id']}/help", json={"opened": 1}).json()
    assert [x["kind"] for x in h["help"]] == ["key-idea", "walkthrough"]
    r = answer(client, learner, item["id"], right).json()
    assert r["outcome"] == "with-help" and r["next"] == "similar"
    c = concept(client, learner)
    assert [a["outcome"] for a in c["attempts"]] == ["not-yet", "with-help"]
    assert c["memory"]["stability_days"] == pytest.approx(1.18385)


def test_a_retried_answer_replays_its_decision_and_a_different_one_is_refused(client, learner):
    item = practise(client, learner)
    right, wrong = answer_key(item["id"])
    first = answer(client, learner, item["id"], right)
    again = answer(client, learner, item["id"], right)
    assert again.status_code == 200 and again.json() == first.json()
    r = answer(client, learner, item["id"], wrong)
    assert r.status_code == 409 and r.json()["code"] == "already-resolved"
    assert [a["outcome"] for a in concept(client, learner)["attempts"]] == ["alone"]


def test_check_needs_a_first_solve_and_a_day(client, learner, clock):
    r = client.post(f"/api/learners/{learner}/checks", json={"concept_id": "treble-notes"})
    assert r.status_code == 409 and r.json()["code"] == "not-started"
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    r = client.post(f"/api/learners/{learner}/checks", json={"concept_id": "treble-notes"})
    assert r.status_code == 409 and r.json()["code"] == "too-soon"
    clock.advance(1)
    r = client.post(f"/api/learners/{learner}/checks", json={"concept_id": "treble-notes"})
    assert r.status_code == 201


def test_check_is_unaided_and_uses_an_unseen_sibling(client, learner, clock):
    seen = set()
    for _ in range(3):
        item = practise(client, learner)
        session = next(db.get_session())
        seen.add(session.get(ServedItem, item["id"]).surface)
        session.close()
        answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(2)
    chk = client.post(f"/api/learners/{learner}/checks", json={"concept_id": "treble-notes"}).json()
    session = next(db.get_session())
    assert session.get(ServedItem, chk["id"]).surface not in seen
    session.close()
    r = client.post(f"/api/learners/{learner}/items/{chk['id']}/help", json={"opened": 0})
    assert r.status_code == 409 and r.json()["code"] == "check-no-help"
    # Asking again hands back the same open check: no re-rolling for an easier one.
    again = client.post(f"/api/learners/{learner}/checks", json={"concept_id": "treble-notes"}).json()
    assert again["id"] == chk["id"]


def test_passed_check_grows_memory_and_pushes_due_later(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(3.2)
    assert client.get(f"/api/learners/{learner}/garden").json()["due"][0]["concept_id"] == "treble-notes"
    chk = client.post(f"/api/learners/{learner}/checks", json={}).json()  # picks the most overdue
    r = answer(client, learner, chk["id"], answer_key(chk["id"])[0]).json()
    assert r["correct"] and r["outcome"] == "alone"
    assert r["stability_after"] > r["stability_before"] * 2
    c = concept(client, learner)
    assert c["memory"]["checks"] == 1 and c["due"] is False and c["recall"] == pytest.approx(1.0)
    assert client.get(f"/api/learners/{learner}/garden").json()["due"] == []


def test_failed_check_lowers_memory_and_keeps_health_from_last_success(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(10)
    before = concept(client, learner)["recall"]
    chk = client.post(f"/api/learners/{learner}/checks", json={"concept_id": "treble-notes"}).json()
    r = answer(client, learner, chk["id"], "dont-know").json()
    assert r["correct"] is False and r["next"] == "practise" and r["solution"]["kind"] == "solution"
    assert r["stability_after"] < r["stability_before"]
    c = concept(client, learner)
    assert c["memory"]["lapses"] == 1
    assert c["recall"] < before  # a failure is not a recall: the plant does not perk up
    # Next check comes sooner than a fresh Good memory would allow.
    clock.advance(1)
    assert concept(client, learner)["can_check"] is True


def test_practice_does_not_move_memory(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    s0 = concept(client, learner)["memory"]["stability_days"]
    clock.advance(2)
    for _ in range(4):
        item = practise(client, learner)
        answer(client, learner, item["id"], answer_key(item["id"])[0])
    assert concept(client, learner)["memory"]["stability_days"] == s0


def test_prerequisites_ready_after_first_solve(client, learner):
    item = practise(client, learner, "lines-spaces")
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    plot = client.get(f"/api/learners/{learner}/skills/{SKILL}").json()
    ready = {c["id"] for c in plot["concepts"] if c["ready"]}
    assert {"treble-notes", "bass-notes", "note-values"} <= ready
    assert "ledger-lines" not in ready
    assert plot["suggested"] == "treble-notes"


def test_learners_cannot_touch_each_others_items(client, learner):
    other = client.post("/api/learners", json={}).json()["id"]
    item = practise(client, learner)
    r = answer(client, other, item["id"], "a")
    assert r.status_code == 404


def test_bad_inputs(client, learner):
    assert client.post(f"/api/learners/{learner}/practice", json={"concept_id": "nope"}).status_code == 404
    assert client.post(f"/api/learners/{learner}/beds", json={"skill_id": "nope"}).status_code == 404
    assert client.get("/api/learners/missing/garden").status_code == 404
    item = practise(client, learner)
    assert answer(client, learner, item["id"], "z").status_code == 400
    assert answer(client, learner, item["id"], "dont-know").status_code == 400  # only checks allow it


def test_time_travel_is_demo_only(client, learner, monkeypatch):
    r = client.post(f"/api/learners/{learner}/clock", json={"days": 7})
    assert r.status_code == 200 and r.json()["offset_days"] == 7
    from learningto_api.config import get_settings

    monkeypatch.setenv("LEARNINGTO_ALLOW_TIME_TRAVEL", "false")
    get_settings.cache_clear()
    assert client.post(f"/api/learners/{learner}/clock", json={"days": 1}).status_code == 403


def test_a_season_of_checks_ripens_the_plant(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    stabilities = []
    for _ in range(4):
        c = concept(client, learner)
        due = c["memory"]["due_at"]
        clock.now = max(clock.now, __import__("datetime").datetime.fromisoformat(due))
        chk = client.post(f"/api/learners/{learner}/checks", json={"concept_id": "treble-notes"}).json()
        answer(client, learner, chk["id"], answer_key(chk["id"])[0])
        stabilities.append(concept(client, learner)["memory"]["stability_days"])
    assert stabilities == sorted(stabilities) and stabilities[-1] > 30


def test_a_solve_found_by_elimination_starts_no_memory(client, learner):
    item = practise(client, learner)
    right, _ = answer_key(item["id"])
    session = next(db.get_session())
    wrongs = [c["id"] for c in session.get(ServedItem, item["id"]).snapshot["choices"] if c["id"] != right]
    session.close()
    for w in wrongs[:2]:
        assert answer(client, learner, item["id"], w).json()["correct"] is False
    r = answer(client, learner, item["id"], right).json()
    assert r["correct"] and r["resolved"] and r["outcome"] == "not-yet"
    assert r["memory_started"] is False and r["next"] == "similar" and r["wrong_tries"] == 2
    c = concept(client, learner)
    assert c["memory"] is None and c["can_check"] is False
    assert [a["outcome"] for a in c["attempts"]] == ["not-yet", "not-yet", "not-yet"]


def test_one_slip_without_hints_is_with_help_but_says_no_help_was_used(client, learner):
    item = practise(client, learner)
    right, wrong = answer_key(item["id"])
    answer(client, learner, item["id"], wrong)
    r = answer(client, learner, item["id"], right).json()
    assert r["outcome"] == "with-help" and r["memory_started"] and r["help_used"] is False


def test_checks_fall_due_at_the_start_of_the_learners_day(client, clock):
    # T0 is 09:00 UTC, 04:00 in New York.
    lid = client.post("/api/learners", json={"timezone": "America/New_York"}).json()["id"]
    item = practise(client, lid)
    answer(client, lid, item["id"], answer_key(item["id"])[0])  # Good: about 3.2 days
    due = concept(client, lid)["memory"]["due_at"]
    assert due.startswith("2026-01-08T05:00:00")  # midnight in New York


def test_a_check_is_never_due_sooner_than_a_day_after_review(client, learner, clock):
    item = practise(client, learner)
    right, wrong = answer_key(item["id"])
    answer(client, learner, item["id"], wrong)
    answer(client, learner, item["id"], right)  # Hard: about 1.2 days
    due = concept(client, learner)["memory"]["due_at"]
    assert due.startswith("2026-01-06T09:00:00")  # the day's start would be too soon


def test_time_zone_is_kept_and_checked(client, learner):
    assert client.get(f"/api/learners/{learner}/garden").json()["learner"]["timezone"] == "UTC"
    r = client.post(f"/api/learners/{learner}/timezone", json={"timezone": "Asia/Kolkata"})
    assert r.status_code == 200
    assert client.get(f"/api/learners/{learner}/garden").json()["learner"]["timezone"] == "Asia/Kolkata"
    assert client.post(f"/api/learners/{learner}/timezone", json={"timezone": "Mars/Base"}).status_code == 400
    lid = client.post("/api/learners", json={"timezone": "Not/AZone"}).json()["id"]
    assert client.get(f"/api/learners/{lid}/garden").json()["learner"]["timezone"] == "UTC"


# ------------------------------------------------------------------ evidence gap from the last exposure


def days_between(later: str, earlier: str) -> float:
    from datetime import datetime

    return (datetime.fromisoformat(later) - datetime.fromisoformat(earlier)).total_seconds() / 86400


def test_practice_restarts_the_gap_before_a_check(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(3)
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[1])  # a wrong answer is an exposure too
    r = client.post(f"/api/learners/{learner}/checks", json={"concept_id": "treble-notes"})
    assert r.status_code == 409 and r.json()["code"] == "too-soon"
    assert "last practised or saw the answer" in r.json()["detail"]
    assert concept(client, learner)["can_check"] is False
    clock.advance(1)
    assert concept(client, learner)["can_check"] is True
    chk = client.post(f"/api/learners/{learner}/checks", json={"concept_id": "treble-notes"})
    assert chk.status_code == 201
    r = answer(client, learner, chk.json()["id"], answer_key(chk.json()["id"])[0]).json()
    assert r["gap_days"] == pytest.approx(1.0)
    attempts = concept(client, learner)["attempts"]
    assert attempts[-1]["kind"] == "check" and attempts[-1]["gap_days"] == pytest.approx(1.0)
    assert all(a["gap_days"] is None for a in attempts if a["kind"] == "practice")


def test_opening_help_without_answering_restarts_the_gap(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(3)
    item = practise(client, learner)
    assert help_(client, learner, item["id"], 0).status_code == 200
    memory = concept(client, learner)["memory"]
    assert memory["last_exposure_at"].startswith("2026-01-08T09:00:00")
    assert memory["last_review_at"].startswith("2026-01-05T09:00:00")  # scheduler maths is unchanged
    r = client.post(f"/api/learners/{learner}/checks", json={"concept_id": "treble-notes"})
    assert r.status_code == 409 and r.json()["code"] == "too-soon"


def test_practising_a_due_concept_takes_it_off_the_due_list(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(3.2)
    assert [d["concept_id"] for d in client.get(f"/api/learners/{learner}/garden").json()["due"]] == [
        "treble-notes"
    ]
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    assert client.get(f"/api/learners/{learner}/garden").json()["due"] == []
    memory = concept(client, learner)["memory"]
    assert days_between(memory["due_at"], memory["last_exposure_at"]) >= 1
    clock.advance(1)
    assert client.get(f"/api/learners/{learner}/garden").json()["due"][0]["concept_id"] == "treble-notes"


def test_a_second_check_measures_its_gap_from_the_first_checks_answer(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(3.2)
    first = client.post(f"/api/learners/{learner}/checks", json={"concept_id": "treble-notes"}).json()
    clock.advance(0.1)  # answered a while after it was served: the reveal is the exposure
    answer(client, learner, first["id"], answer_key(first["id"])[0])
    revealed = concept(client, learner)["memory"]["last_exposure_at"]
    assert revealed.startswith("2026-01-08T16:12:00")
    from datetime import datetime

    clock.now = datetime.fromisoformat(concept(client, learner)["memory"]["due_at"])
    second = client.post(f"/api/learners/{learner}/checks", json={"concept_id": "treble-notes"}).json()
    answer(client, learner, second["id"], answer_key(second["id"])[0])
    checks = [a for a in concept(client, learner)["attempts"] if a["kind"] == "check"]
    assert checks[0]["gap_days"] == pytest.approx(3.2)
    assert checks[1]["gap_days"] == pytest.approx(days_between(clock.now.isoformat(), revealed))


# ------------------------------------------------------------------ fresh checks, voided checks, retries


def surface_of(item_id: str) -> str:
    with next(db.get_session()) as session:
        return session.get(ServedItem, item_id).surface


def served_row(item_id: str) -> ServedItem:
    with next(db.get_session()) as session:
        row = session.get(ServedItem, item_id)
        session.expunge(row)
        return row


def check(client, learner, cid="treble-notes"):
    return client.post(f"/api/learners/{learner}/checks", json={"concept_id": cid})


def test_a_check_on_an_unseen_problem_is_fresh(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(3.2)
    chk = check(client, learner).json()
    assert chk["fresh"] is True and chk["gap_days"] == pytest.approx(3.2)
    r = answer(client, learner, chk["id"], answer_key(chk["id"])[0]).json()
    assert r["fresh"] is True and r["item"]["fresh"] is True
    attempts = concept(client, learner)["attempts"]
    assert [(a["kind"], a["fresh"]) for a in attempts] == [("practice", None), ("check", True)]


def test_a_check_in_an_exhausted_bank_still_schedules_but_is_not_fresh(client, learner, clock, five_rests):
    # With rests cut back to five surfaces, practise until every one has been seen.
    seen: set[str] = set()
    for _ in range(60):
        item = practise(client, learner, "rests")
        seen.add(surface_of(item["id"]))
        answer(client, learner, item["id"], answer_key(item["id"])[0])
        if len(seen) == 5:
            break
    assert len(seen) == 5
    clock.advance(4)
    chk = check(client, learner, "rests").json()
    assert surface_of(chk["id"]) in seen and chk["fresh"] is False
    r = answer(client, learner, chk["id"], answer_key(chk["id"])[0]).json()
    assert r["correct"] and r["fresh"] is False
    assert r["stability_after"] > r["stability_before"]  # the schedule still moves (founder default D1)
    c = concept(client, learner, "rests")
    assert c["attempts"][-1]["kind"] == "check" and c["attempts"][-1]["fresh"] is False


def test_a_check_finds_the_last_unseen_problem(client, learner, clock, five_rests):
    seen: set[str] = set()
    for _ in range(60):
        item = practise(client, learner, "rests")
        seen.add(surface_of(item["id"]))
        answer(client, learner, item["id"], answer_key(item["id"])[0])
        if len(seen) == 4:
            break
    clock.advance(4)
    chk = check(client, learner, "rests").json()
    assert surface_of(chk["id"]) not in seen and chk["fresh"] is True


def test_practice_after_a_check_opens_voids_it(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(4)
    chk = check(client, learner).json()
    before = concept(client, learner)["memory"]
    clock.advance(0.01)
    p = practise(client, learner)
    assert surface_of(p["id"]) != surface_of(chk["id"])  # practice never serves an open check's problem
    answer(client, learner, p["id"], answer_key(p["id"])[0])
    row = served_row(chk["id"])
    assert row.outcome == "void" and row.resolved_at is not None and row.decision is None
    # Answering the voided check records nothing and moves nothing.
    r = answer(client, learner, chk["id"], answer_key(chk["id"])[0])
    assert r.status_code == 409 and r.json()["code"] == "check-void"
    after = concept(client, learner)
    assert [a["kind"] for a in after["attempts"]] == ["practice", "practice"]
    assert after["memory"]["stability_days"] == before["stability_days"] and after["memory"]["checks"] == 0
    assert check(client, learner).json()["code"] == "too-soon"
    clock.advance(1)
    fresh = check(client, learner).json()
    assert fresh["id"] != chk["id"] and surface_of(fresh["id"]) != surface_of(chk["id"])


def test_opening_help_after_a_check_opens_voids_it(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(4)
    chk = check(client, learner).json()
    p = practise(client, learner)
    for opened in range(3):
        help_(client, learner, p["id"], opened)
    assert served_row(chk["id"]).outcome == "void"
    assert answer(client, learner, chk["id"], "dont-know").json()["code"] == "check-void"
    assert concept(client, learner)["memory"]["lapses"] == 0


def test_a_stale_open_check_from_before_voiding_is_not_handed_back(client, learner, clock):
    """Rows written before exposures voided checks: an open check older than the last exposure."""
    from datetime import timedelta

    from learningto_api.models import Memory

    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(4)
    chk = check(client, learner).json()
    with next(db.get_session()) as session:
        memory = session.query(Memory).one()
        memory.last_exposure_at = clock.now + timedelta(minutes=5)
        session.commit()
    clock.advance(0.01)
    r = answer(client, learner, chk["id"], answer_key(chk["id"])[0])
    assert r.status_code == 409 and r.json()["code"] == "check-void"
    assert concept(client, learner)["memory"]["checks"] == 0
    assert check(client, learner).json()["code"] == "too-soon"  # tested before any open check
    clock.advance(1)
    new = check(client, learner).json()
    assert new["id"] != chk["id"] and served_row(chk["id"]).outcome == "void"


def test_a_resent_wrong_answer_is_not_a_second_wrong_try(client, learner):
    item = practise(client, learner)
    right, wrong = answer_key(item["id"])
    first = answer(client, learner, item["id"], wrong).json()
    again = answer(client, learner, item["id"], wrong).json()
    assert again == first
    r = answer(client, learner, item["id"], right).json()
    assert r["outcome"] == "with-help" and r["memory_started"] and r["wrong_tries"] == 1
    assert [a["outcome"] for a in concept(client, learner)["attempts"]] == ["not-yet", "with-help"]


def test_help_on_a_finished_problem_shows_nothing_new_and_records_nothing(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    before = concept(client, learner)["memory"]
    clock.advance(5)
    r = help_(client, learner, item["id"], 0)
    assert r.status_code == 200 and r.json()["help_rung"] == 0 and r.json()["help"] == []
    after = concept(client, learner)["memory"]
    assert after["last_exposure_at"] == before["last_exposure_at"] and after["due_at"] == before["due_at"]


def test_rest_help_opens_one_rung_per_screen_state(client, learner):
    item = practise(client, learner)
    first = help_(client, learner, item["id"], 0).json()
    double_click = help_(client, learner, item["id"], 0).json()
    assert first["help_rung"] == double_click["help_rung"] == 1
    assert help_(client, learner, item["id"], 1).json()["help_rung"] == 2
    missing = client.post(f"/api/learners/{learner}/items/{item['id']}/help")
    assert missing.status_code == 422


def test_a_retried_check_answer_replays_the_same_body(client, learner, clock):
    item = practise(client, learner)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(4)
    chk = check(client, learner).json()
    first = answer(client, learner, chk["id"], "dont-know")
    clock.advance(2)  # the schedule moves on; the replay still shows the original decision
    again = answer(client, learner, chk["id"], "dont-know")
    assert again.status_code == 200 and again.json() == first.json()
    assert answer(client, learner, chk["id"], answer_key(chk["id"])[0]).json()["code"] == "already-resolved"
    c = concept(client, learner)
    assert c["memory"]["lapses"] == 1 and [a["kind"] for a in c["attempts"]] == ["practice", "check"]


def test_an_equivalent_spelling_of_the_answer_is_accepted(client, learner):
    """Accidentals items saved before G and G♮ stopped appearing together accept either."""
    item = practise(client, learner, "accidentals")
    with next(db.get_session()) as session:
        row = session.get(ServedItem, item["id"])
        snap = dict(row.snapshot)
        choices = [dict(c) for c in snap["choices"]]
        answer_choice = next(c for c in choices if c["id"] == snap["answer_id"])
        answer_choice["label"] = "G♮"
        plain = next(c for c in choices if c["id"] != snap["answer_id"])
        plain["label"] = "G"
        snap["choices"] = choices
        row.snapshot = snap
        session.commit()
    r = answer(client, learner, item["id"], plain["id"]).json()
    assert r["correct"] and r["outcome"] == "alone"
