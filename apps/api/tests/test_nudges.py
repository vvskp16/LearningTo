"""Recall nudges (design-system "Agreed product decisions", 2026-12-22): Recall, Pause or Remove, a warning
before removing something recalled at most once, and a recall aimed at the learner's last named slip."""

from __future__ import annotations

import random
from datetime import datetime

import pytest
from test_loop import SKILL, answer, answer_key, concept, practise

from learningto_api import db
from learningto_api.content.catalog import SKILLS
from learningto_api.content.items import Item, UnverifiedItem, generate_verified
from learningto_api.content.slips import SLIPS, offers, slip_for
from learningto_api.models import ServedItem
from learningto_api.services.loop import pick_item

CONCEPT = "lines-spaces"


@pytest.fixture
def learner(client) -> str:
    return client.post("/api/learners", json={"name": "Sam"}).json()["id"]


def solve_then_wait(client, learner, clock, days=4):
    item = practise(client, learner, CONCEPT)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    clock.advance(days)


def nudge(client, learner, action, confirm=False, cid=CONCEPT):
    body = {"action": action, "confirm": confirm}
    return client.post(f"/api/learners/{learner}/concepts/{cid}/nudge", json=body)


def due_ids(client, learner):
    return [d["concept_id"] for d in client.get(f"/api/learners/{learner}/garden").json()["due"]]


def snapshot(item_id):
    session = next(db.get_session())
    snap = session.get(ServedItem, item_id).snapshot
    session.close()
    return snap


def test_pause_holds_the_nudge_back_for_a_week_then_it_returns(client, learner, clock):
    solve_then_wait(client, learner, clock)
    assert due_ids(client, learner) == [CONCEPT]
    r = nudge(client, learner, "pause")
    assert r.status_code == 200, r.text
    c = next(c for c in r.json()["concepts"] if c["id"] == CONCEPT)
    assert c["due"] is False and c["paused_until"] is not None and c["removed"] is False
    assert due_ids(client, learner) == []
    # The check list skips it too: starting "the next check" finds nothing.
    assert client.post(f"/api/learners/{learner}/checks", json={}).json()["code"] == "nothing-due"
    clock.advance(7)
    assert due_ids(client, learner) == [CONCEPT]
    assert concept(client, learner, CONCEPT)["paused_until"] is None


def test_remove_warns_until_two_checks_have_held_and_keeps_the_evidence(client, learner, clock):
    solve_then_wait(client, learner, clock)
    r = nudge(client, learner, "remove")
    assert r.status_code == 409 and r.json()["code"] == "confirm-remove"
    assert "remember it less well later" in r.json()["detail"]
    assert due_ids(client, learner) == [CONCEPT]  # nothing changed
    r = nudge(client, learner, "remove", confirm=True)
    c = next(c for c in r.json()["concepts"] if c["id"] == CONCEPT)
    assert c["removed"] is True and c["due"] is False
    assert c["memory"] is not None and len(c["attempts"]) == 1  # evidence kept
    assert due_ids(client, learner) == []
    clock.advance(60)
    assert due_ids(client, learner) == []  # removed stays removed
    r = nudge(client, learner, "resume")
    assert next(c for c in r.json()["concepts"] if c["id"] == CONCEPT)["removed"] is False
    assert due_ids(client, learner) == [CONCEPT]


def test_remove_needs_no_warning_after_two_held_checks(client, learner, clock):
    solve_then_wait(client, learner, clock)
    for _ in range(2):
        chk = client.post(f"/api/learners/{learner}/checks", json={"concept_id": CONCEPT}).json()
        answer(client, learner, chk["id"], answer_key(chk["id"])[0])
        due_at = concept(client, learner, CONCEPT)["memory"]["due_at"]
        clock.now = max(clock.now, datetime.fromisoformat(due_at))
    assert concept(client, learner, CONCEPT)["remove_needs_confirm"] is False
    assert nudge(client, learner, "remove").status_code == 200


def test_choosing_recall_brings_a_paused_concept_back(client, learner, clock):
    solve_then_wait(client, learner, clock)
    nudge(client, learner, "pause")
    r = client.post(f"/api/learners/{learner}/checks", json={"concept_id": CONCEPT})
    assert r.status_code == 201
    assert concept(client, learner, CONCEPT)["paused_until"] is None


def test_nudge_needs_a_started_concept(client, learner):
    practise(client, learner, CONCEPT)
    assert nudge(client, learner, "pause").json()["code"] == "not-started"
    assert nudge(client, learner, "pause", cid="nope").status_code == 404
    assert nudge(client, learner, "sleep").status_code == 422


def wrong_with_slip(snap):
    """A wrong choice whose feedback names a slip, as (choice id, slip id)."""
    for c in snap["choices"]:
        if c["id"] != snap["answer_id"] and (s := slip_for(snap["concept_id"], c["why"])):
            return c["id"], s.id
    return None


def test_recall_names_the_last_slip_and_the_check_offers_the_same_trap(client, learner, clock):
    # Practise until a problem offers a named slip, pick it, then solve.
    for _ in range(20):
        item = practise(client, learner, CONCEPT)
        found = wrong_with_slip(snapshot(item["id"]))
        if found:
            break
    else:
        pytest.fail("no problem offered a named slip")
    choice, slip_id = found
    answer(client, learner, item["id"], choice)
    answer(client, learner, item["id"], answer_key(item["id"])[0])
    c = concept(client, learner, CONCEPT)
    assert c["slip"]["id"] == slip_id and c["slip"]["did"] and c["slip"]["rule"]
    clock.advance(4)
    chk = client.post(f"/api/learners/{learner}/checks", json={"concept_id": CONCEPT}).json()
    snap = snapshot(chk["id"])
    assert offers(Item.from_snapshot(snap), slip_id)
    # A held check clears the slip: the next nudge no longer names it.
    answer(client, learner, chk["id"], snap["answer_id"])
    assert concept(client, learner, CONCEPT)["slip"] is None


def test_the_slip_never_reaches_the_problem_screen(client, learner):
    item = practise(client, learner, CONCEPT)
    assert all(set(c) == {"id", "label"} for c in item["choices"])


def test_an_aim_no_problem_can_meet_still_serves_an_unseen_problem():
    spec = SKILLS[SKILL].by_id[CONCEPT]
    rng = random.Random(3)
    item = pick_item(spec, set(), {}, rng, aim="no-such-slip")
    assert item is not None  # falls back to an unseen item without the aim


def test_every_feedback_line_names_a_slip():
    """A wrong choice's `why` must map to a named slip, so a nudge can aim at it. Add a pattern to
    content/slips.py when a generator gains a new kind of feedback."""
    unmatched = set()
    for skill in SKILLS.values():
        for spec in skill.concepts:
            for seed in range(150):
                try:
                    item = generate_verified(spec, seed)
                except UnverifiedItem:
                    continue
                unmatched |= {
                    (spec.id, c.why) for c in item.choices if c.why and not slip_for(spec.id, c.why)
                }
    assert not unmatched, sorted(unmatched)[:5]
    assert len({s.id for s in SLIPS}) == len(SLIPS)
