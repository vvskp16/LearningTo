"""The daily ceiling on paid model calls, claim keys, and what a merge keeps."""

from __future__ import annotations

from sqlalchemy import text
from test_accounts import garden, new_learner, save, signin, solve  # noqa: F401

from learningto_api import db
from learningto_api.config import get_settings
from learningto_api.services import accounts, budget

REAL_USER_ID_FOR = accounts.user_id_for  # before the signin fixture stubs it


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


KEY = "k" * 43


def started(client, **body):
    return client.post("/api/learners", json=body).json()["id"]


def sign_in(client, learner, **extra):
    body = {"access_token": "tok-someoneabcdefgh", **extra}
    return client.post(f"/api/learners/{learner}/account", json=body)


def claim(client, learner, key):
    return client.post(f"/api/learners/{learner}/claim-key", json={"claim_key": key}).json()["kept"]


def test_only_the_browser_that_started_a_garden_can_save_it(client, signin):  # noqa: F811
    learner = started(client, claim_key=KEY)
    for wrong in ({}, {"claim_key": "guess"}):
        r = sign_in(client, learner, **wrong)
        assert r.status_code == 403 and r.json()["code"] == "not-your-garden"
    assert garden(client, learner)  # nothing moved
    assert claim(client, learner, "x" * 43) is False
    assert sign_in(client, learner, claim_key=KEY).status_code == 200


def test_a_claim_sent_again_after_a_lost_reply_still_holds(client, signin):  # noqa: F811
    learner = started(client)
    assert claim(client, learner, KEY) and claim(client, learner, KEY)
    assert sign_in(client, learner, claim_key=KEY).status_code == 200


def test_a_borrowed_garden_without_a_key_is_not_saved(client, signin):  # noqa: F811
    learner = started(client)  # as an older page makes it: no key
    assert sign_in(client, learner, borrowed=True).status_code == 403
    saved = sign_in(client, learner).json()["learner_id"]
    # Once it is this account's garden, another browser that opened it by link signs in as usual.
    assert sign_in(client, saved, borrowed=True).status_code == 200


def test_saving_works_before_the_migration_is_applied(client, signin):  # noqa: F811
    with db.engine().begin() as conn:
        conn.execute(text("DROP TABLE claim_keys"))
    learner = started(client, claim_key=KEY)
    r = client.post(f"/api/learners/{learner}/claim-key", json={"claim_key": KEY})
    assert r.status_code == 503  # the browser keeps its key and sends it again
    assert sign_in(client, learner, claim_key=KEY).status_code == 200


def test_signing_in_keeps_the_guests_own_map_links(client, signin):  # noqa: F811
    from learningto_api.content.catalog import SKILLS

    skill = SKILLS["read-sheet-music"]
    a, b, c = list(skill.by_id)[:3]

    def draw(learner, *links):
        client.post(f"/api/learners/{learner}/beds", json={"skill_id": skill.id})
        body = {"links": [{"concept": x, "builds_on": y} for x, y in links]}
        assert client.put(f"/api/learners/{learner}/skills/{skill.id}/map", json=body).status_code == 200

    def saved_as(learner):
        body = {"access_token": "tok-mapperabcdefgh", "claim_key": KEY}
        r = client.post(f"/api/learners/{learner}/account", json=body)
        return r.json()["learner_id"]

    def links(learner):
        plot = client.get(f"/api/learners/{learner}/skills/{skill.id}").json()
        return sorted((x["to"], x["from"]) for x in plot["my_links"])

    first = started(client, claim_key=KEY)
    draw(first, (b, a))
    account = saved_as(first)
    assert links(account) == [(b, a)]

    second = started(client, claim_key=KEY)
    draw(second, (b, a), (c, a))
    assert saved_as(second) == account
    assert links(account) == sorted([(b, a), (c, a)])


def test_only_a_google_sign_in_is_accepted(client, signin, monkeypatch):  # noqa: F811
    class Reply:
        status_code = 200

        def __init__(self, providers):
            self.providers = providers

        def json(self):
            return {"id": "someone", "app_metadata": {"providers": self.providers}}

    monkeypatch.setattr(accounts, "user_id_for", REAL_USER_ID_FOR)
    cases = ((["google"], True), (["email"], False), (["email", "google"], False), ([], False))
    for providers, allowed in cases:
        monkeypatch.setattr(accounts.httpx, "get", lambda *a, _p=providers, **k: Reply(_p))
        r = sign_in(client, started(client), access_token="any-token-abcdefgh")
        assert (r.status_code == 200) is allowed, providers
        assert allowed or r.json()["code"] == "google-only"
