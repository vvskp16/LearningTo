"""The daily ceiling on paid model calls, claim keys, and what a merge keeps."""

from __future__ import annotations

from sqlalchemy import text
from test_accounts import garden, new_learner, save, signin, solve  # noqa: F401

from learningto_api import db
from learningto_api.config import get_settings
from learningto_api.services import budget


def test_model_calls_stop_at_the_daily_ceiling(client, monkeypatch):
    monkeypatch.setenv("LEARNINGTO_MODEL_DAILY_CAP", "3")
    get_settings.cache_clear()
    assert [budget.take() for _ in range(5)] == [True, True, True, False, False]


def test_a_zero_ceiling_or_a_missing_table_means_no_calls(client, monkeypatch):
    with db.engine().begin() as conn:
        conn.execute(text("DROP TABLE model_calls"))
    assert budget.take() is False
    monkeypatch.setenv("LEARNINGTO_MODEL_DAILY_CAP", "0")
    get_settings.cache_clear()
    assert budget.take() is False


def test_only_the_browser_that_started_a_garden_can_save_it(client, signin):  # noqa: F811
    made = client.post("/api/learners", json={}).json()
    learner, key = made["id"], made["claim_key"]
    body = {"access_token": "tok-someone-elseabcdefgh"}
    for wrong in (body, {**body, "claim_key": "guess"}):
        r = client.post(f"/api/learners/{learner}/account", json=wrong)
        assert r.status_code == 403 and r.json()["code"] == "not-your-garden"
    assert garden(client, learner)  # nothing moved
    assert client.post(f"/api/learners/{learner}/claim-key").json() == {"claim_key": None}
    assert client.post(f"/api/learners/{learner}/account", json={**body, "claim_key": key}).status_code == 200


def test_an_older_garden_is_claimed_once(client, signin):  # noqa: F811
    learner = client.post("/api/learners", json={}).json()["id"]
    with db.engine().begin() as conn:
        conn.execute(text("DELETE FROM claim_keys"))
    key = client.post(f"/api/learners/{learner}/claim-key").json()["claim_key"]
    assert key and client.post(f"/api/learners/{learner}/claim-key").json() == {"claim_key": None}
    assert save(client, learner).status_code == 403


def test_signing_in_keeps_the_guests_own_map_links(client, signin):  # noqa: F811
    from learningto_api.content.catalog import SKILLS

    skill = SKILLS["read-sheet-music"]
    a, b, c = list(skill.by_id)[:3]

    def draw(learner, *links):
        client.post(f"/api/learners/{learner}/beds", json={"skill_id": skill.id})
        body = {"links": [{"concept": x, "builds_on": y} for x, y in links]}
        assert client.put(f"/api/learners/{learner}/skills/{skill.id}/map", json=body).status_code == 200

    def saved_as(learner, key):
        body = {"access_token": "tok-mapperabcdefgh", "claim_key": key}
        r = client.post(f"/api/learners/{learner}/account", json=body)
        return r.json()["learner_id"]

    def links(learner):
        plot = client.get(f"/api/learners/{learner}/skills/{skill.id}").json()
        return sorted((x["to"], x["from"]) for x in plot["my_links"])

    first = client.post("/api/learners", json={}).json()
    draw(first["id"], (b, a))
    account = saved_as(first["id"], first["claim_key"])
    assert links(account) == [(b, a)]

    second = client.post("/api/learners", json={}).json()
    draw(second["id"], (b, a), (c, a))
    assert saved_as(second["id"], second["claim_key"]) == account
    assert links(account) == sorted([(b, a), (c, a)])
