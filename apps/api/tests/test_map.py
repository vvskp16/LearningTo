"""The learner's own map of a skill (guided building, design-system 2026-12-22)."""

from __future__ import annotations

import pytest

SKILL = "read-sheet-music"


@pytest.fixture
def learner(client) -> str:
    return client.post("/api/learners", json={"name": "Sam"}).json()["id"]


def save(client, learner, links, block=None):
    body = {"block": block, "links": [{"concept": c, "builds_on": b} for c, b in links]}
    return client.put(f"/api/learners/{learner}/skills/{SKILL}/map", json=body)


def test_a_new_map_is_empty_and_links_are_kept_per_block(client, learner):
    plot = client.get(f"/api/learners/{learner}/skills/{SKILL}").json()
    assert plot["my_links"] == [] and {"from": "lines-spaces", "to": "treble-notes"} in plot["edges"]
    links = [("treble-notes", "lines-spaces"), ("ledger-lines", "bass-notes")]
    r = save(client, learner, links, block="staff")
    assert r.status_code == 200, r.text
    assert r.json()["my_links"] == [
        {"from": "bass-notes", "to": "ledger-lines"},
        {"from": "lines-spaces", "to": "treble-notes"},
    ]
    # Building another block leaves this one alone.
    save(client, learner, [("note-values", "lines-spaces")], block="rhythm")
    links = client.get(f"/api/learners/{learner}/skills/{SKILL}").json()["my_links"]
    assert len(links) == 3
    # Saving a block again replaces only that block's links.
    save(client, learner, [], block="staff")
    links = client.get(f"/api/learners/{learner}/skills/{SKILL}").json()["my_links"]
    assert links == [{"from": "lines-spaces", "to": "note-values"}]


def test_links_must_join_two_concepts_of_the_skill_inside_the_block(client, learner):
    assert save(client, learner, [("treble-notes", "treble-notes")]).json()["code"] == "bad-link"
    assert save(client, learner, [("treble-notes", "add-two-digit-numbers")]).json()["code"] == "bad-link"
    outside = save(client, learner, [("note-values", "lines-spaces")], block="staff")
    assert outside.json()["code"] == "bad-link"
    assert save(client, learner, [], block="nowhere").status_code == 404
    r = client.put(f"/api/learners/{learner}/skills/nope/map", json={"links": []})
    assert r.status_code == 404


def test_a_map_changes_no_evidence(client, learner):
    save(client, learner, [("treble-notes", "lines-spaces")])
    plot = client.get(f"/api/learners/{learner}/skills/{SKILL}").json()
    assert all(c["memory"] is None and c["attempts"] == [] for c in plot["concepts"])
