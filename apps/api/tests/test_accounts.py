"""Bringing learners back (design-system, founder's decision 2026-12-23): a guest garden saved to a Google
sign-in, merged across devices, and phone reminders at most once a day when a check is ready."""

from __future__ import annotations

import pytest
from test_loop import answer, answer_key, practise

from learningto_api.config import get_settings
from learningto_api.services import accounts

SUM = "add-two-digit-numbers"
MUSIC = ["lines-spaces", "treble-notes", "bass-notes"]
SECRET = "test-reminder-secret"


@pytest.fixture
def signin(monkeypatch):
    """Sign-in switched on, with Supabase's answer stubbed: a token "tok-<user>" belongs to <user>."""
    monkeypatch.setenv("LEARNINGTO_SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("LEARNINGTO_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
    monkeypatch.setenv("LEARNINGTO_SUPABASE_SECRET_KEY", "sb_secret_test")
    monkeypatch.setenv("LEARNINGTO_REMINDER_SECRET", SECRET)
    get_settings.cache_clear()
    deleted: list[str] = []

    class Gone:
        status_code = 200

    def admin_delete(url: str, **_: object) -> Gone:
        deleted.append(url.rsplit("/", 1)[-1])
        return Gone()

    monkeypatch.setattr(accounts.httpx, "delete", admin_delete)

    def user_id_for(token: str) -> str:
        if not token.startswith("tok-"):
            raise accounts.SignInError("That sign-in didn't work. Try again.", "sign-in-invalid")
        return token[4:]

    monkeypatch.setattr(accounts, "user_id_for", user_id_for)
    yield deleted
    get_settings.cache_clear()


def new_learner(client) -> str:
    made = client.post("/api/learners", json={"name": ""}).json()
    KEYS[made["id"]] = made.get("claim_key")
    return made["id"]


def solve(client, learner, concept):
    item = practise(client, learner, concept)
    assert answer(client, learner, item["id"], answer_key(item["id"])[0]).status_code == 200


KEYS: dict[str, str | None] = {}


def save(client, learner, user="user-1"):
    body = {"access_token": f"tok-{user}abcdefgh", "claim_key": KEYS.get(learner)}
    return client.post(f"/api/learners/{learner}/account", json=body)


def garden(client, learner):
    return client.get(f"/api/learners/{learner}/garden").json()


def attempts(g):
    return sum(len(c["attempts"]) for b in g["beds"] for c in b["concepts"])


def test_sign_in_is_off_until_supabase_is_set_up(client):
    assert client.get("/api/sign-in").json() == {"enabled": False}
    learner = new_learner(client)
    r = client.post(f"/api/learners/{learner}/account", json={"access_token": "tok-someoneabcdef"})
    assert r.status_code == 409 and r.json()["code"] == "sign-in-off"


def test_sign_in_config_names_only_public_values(client, signin):
    body = client.get("/api/sign-in").json()
    assert body == {
        "enabled": True,
        "supabase_url": "https://example.supabase.co",
        "publishable_key": "sb_publishable_test",
    }


def test_saving_keeps_everything_and_the_old_link_stops_working(client, signin):
    guest = new_learner(client)
    for c in MUSIC:
        solve(client, guest, c)
    before = garden(client, guest)
    r = save(client, guest)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["new_account"] is True and body["learner_id"] != guest
    after = garden(client, body["learner_id"])
    assert attempts(after) == attempts(before) == 3
    assert [b["skill"]["id"] for b in after["beds"]] == [b["skill"]["id"] for b in before["beds"]]
    assert client.get(f"/api/learners/{guest}/garden").status_code == 404  # the old private link is dead


def test_saving_again_from_the_same_device_changes_nothing(client, signin):
    guest = new_learner(client)
    solve(client, guest, SUM)
    first = save(client, guest).json()
    again = save(client, first["learner_id"]).json()
    assert again == {"learner_id": first["learner_id"], "merged": False, "new_account": False}


def test_a_second_device_merges_its_guest_work_into_the_account(client, signin, clock):
    laptop = new_learner(client)
    for c in MUSIC:
        solve(client, laptop, c)
    saved = save(client, laptop).json()["learner_id"]
    phone = new_learner(client)
    solve(client, phone, SUM)
    solve(client, phone, MUSIC[0])  # practised on both devices
    r = save(client, phone).json()
    assert r == {"learner_id": saved, "merged": True, "new_account": False}
    g = garden(client, saved)
    assert sorted(b["skill"]["id"] for b in g["beds"]) == ["mental-addition", "read-sheet-music"]
    music = next(b for b in g["beds"] if b["skill"]["id"] == "read-sheet-music")
    overlap = next(c for c in music["concepts"] if c["id"] == MUSIC[0])
    assert len(overlap["attempts"]) == 2  # both devices' answers kept, the concept shown once
    assert attempts(g) == 5
    assert client.get(f"/api/learners/{phone}/garden").status_code == 404


def test_an_empty_device_signing_in_merges_nothing(client, signin):
    laptop = new_learner(client)
    solve(client, laptop, SUM)
    saved = save(client, laptop).json()["learner_id"]
    r = save(client, new_learner(client)).json()
    assert r == {"learner_id": saved, "merged": False, "new_account": False}


def test_a_garden_saved_to_one_account_cannot_be_taken_by_another(client, signin):
    guest = new_learner(client)
    saved = save(client, guest, "user-1").json()["learner_id"]
    r = save(client, saved, "user-2")
    assert r.status_code == 409 and r.json()["code"] == "other-account"


def test_a_bad_token_saves_nothing(client, signin):
    guest = new_learner(client)
    r = client.post(f"/api/learners/{guest}/account", json={"access_token": "forged-token-xyz"})
    assert r.status_code == 401
    assert client.get(f"/api/learners/{guest}/garden").status_code == 200


SUB = {"endpoint": "https://fcm.googleapis.com/fcm/send/abc123", "p256dh": "key", "auth": "auth"}


def due_devices(client):
    r = client.get("/api/internal/reminders", headers={"X-Reminder-Secret": SECRET})
    assert r.status_code == 200, r.text
    return r.json()["devices"]


def report(client, sent=(), gone=()):
    body = {"sent": list(sent), "gone": list(gone)}
    r = client.post("/api/internal/reminders/sent", json=body, headers={"X-Reminder-Secret": SECRET})
    assert r.status_code == 200, r.text


def reminders_on(client, learner):
    return client.get(f"/api/learners/{learner}/reminders", params={"endpoint": SUB["endpoint"]}).json()


def test_reminders_need_a_saved_garden(client, signin):
    guest = new_learner(client)
    r = client.post(f"/api/learners/{guest}/reminders", json=SUB)
    assert r.status_code == 409 and r.json()["code"] == "save-first"


def test_the_reminder_job_needs_the_secret(client, signin):
    assert client.get("/api/internal/reminders").status_code == 404
    assert client.get("/api/internal/reminders", headers={"X-Reminder-Secret": "wrong"}).status_code == 404


def test_one_reminder_a_day_only_when_a_check_is_ready(client, signin, clock):
    guest = new_learner(client)
    solve(client, guest, SUM)
    learner = save(client, guest).json()["learner_id"]
    assert client.post(f"/api/learners/{learner}/reminders", json=SUB).json() == {"on": True}
    again = client.post(f"/api/learners/{learner}/reminders", json=SUB).json()
    assert again == {"on": True}  # twice: still one device
    assert reminders_on(client, learner) == {"on": True, "saved": True}
    assert due_devices(client) == []  # nothing ready yet
    clock.advance(5)
    devices = due_devices(client)
    assert [d["endpoint"] for d in devices] == [SUB["endpoint"]]
    assert set(devices[0]) == {"id", "endpoint", "p256dh", "auth"}  # nothing about the learner or skills
    report(client, sent=[devices[0]["id"]])
    assert due_devices(client) == []  # at most one a day
    clock.advance(1)
    assert len(due_devices(client)) == 1  # still ready the next day


def test_a_paused_skill_brings_no_reminder_and_off_stops_them(client, signin, clock):
    guest = new_learner(client)
    solve(client, guest, SUM)
    learner = save(client, guest).json()["learner_id"]
    client.post(f"/api/learners/{learner}/reminders", json=SUB)
    clock.advance(5)
    pause = {"action": "pause", "length": "week"}
    client.post(f"/api/learners/{learner}/skills/mental-addition/nudge", json=pause)
    assert due_devices(client) == []
    client.post(f"/api/learners/{learner}/skills/mental-addition/nudge", json={"action": "resume"})
    assert len(due_devices(client)) == 1
    assert client.post(f"/api/learners/{learner}/reminders/off", json=SUB).json() == {"on": False}
    assert due_devices(client) == []


def test_a_gone_device_is_forgotten(client, signin, clock):
    guest = new_learner(client)
    solve(client, guest, SUM)
    learner = save(client, guest).json()["learner_id"]
    client.post(f"/api/learners/{learner}/reminders", json=SUB)
    clock.advance(5)
    device = due_devices(client)[0]
    report(client, gone=[device["id"]])
    assert reminders_on(client, learner)["on"] is False


def test_a_device_moving_with_its_garden_keeps_its_reminders(client, signin, clock):
    laptop = new_learner(client)
    solve(client, laptop, SUM)
    saved = save(client, laptop).json()["learner_id"]
    client.post(f"/api/learners/{saved}/reminders", json=SUB)
    phone = new_learner(client)
    save(client, phone)
    clock.advance(5)
    assert len(due_devices(client)) == 1


def test_deleting_the_account_deletes_the_garden_everywhere(client, signin, clock):
    guest = new_learner(client)
    solve(client, guest, SUM)
    saved = save(client, guest).json()["learner_id"]
    client.post(f"/api/learners/{saved}/reminders", json=SUB)
    # The bare garden id can't delete it, nor another Google account: only this account's fresh sign-in.
    assert client.delete(f"/api/learners/{saved}/account").status_code in (404, 405)
    assert client.post(f"/api/learners/{saved}/account/delete", json={}).status_code == 422
    r = client.post(f"/api/learners/{saved}/account/delete", json={"access_token": "tok-intruderabcdef"})
    assert r.status_code == 409 and r.json()["code"] == "other-account"
    assert client.get(f"/api/learners/{saved}/garden").status_code == 200
    assert signin == ["intruderabcdef"]  # the mistaken sign-in, which holds no garden, is removed (N1)
    other = save(client, new_learner(client), user="other").json()["learner_id"]
    r = client.post(f"/api/learners/{saved}/account/delete", json={"access_token": "tok-otherabcdefgh"})
    assert r.status_code == 409 and signin == ["intruderabcdef"]  # an account with its own garden is kept
    assert client.get(f"/api/learners/{other}/garden").status_code == 200
    r = client.post(f"/api/learners/{saved}/account/delete", json={"access_token": "tok-user-1abcdefgh"})
    assert r.status_code == 200 and r.json() == {"deleted": True, "sign_in_deleted": True}
    assert signin[-1] == "user-1abcdefgh"  # the sign-in itself is deleted from Supabase too
    assert client.get(f"/api/learners/{saved}/garden").status_code == 404
    clock.advance(5)
    assert due_devices(client) == []
    # Signing in again starts a new, empty account.
    again = save(client, new_learner(client)).json()
    assert again["new_account"] is True


def test_a_guest_has_no_account_to_delete(client, signin):
    guest = new_learner(client)
    r = client.post(f"/api/learners/{guest}/account/delete", json={"access_token": "tok-user-1abcdefgh"})
    assert r.status_code == 409 and r.json()["code"] == "no-account"


def test_sign_in_stays_off_without_the_secret_key(client, signin, monkeypatch):
    # Without it a deleted account would keep its sign-in and email in Supabase (review F5).
    monkeypatch.delenv("LEARNINGTO_SUPABASE_SECRET_KEY")
    get_settings.cache_clear()
    assert client.get("/api/sign-in").json() == {"enabled": False}


def test_only_real_push_services_are_accepted(client, signin):
    saved = save(client, new_learner(client)).json()["learner_id"]
    for endpoint in ("https://169.254.169.254/latest/meta-data/x", "https://push.example.com/send/abc123"):
        r = client.post(f"/api/learners/{saved}/reminders", json={**SUB, "endpoint": endpoint})
        assert r.status_code == 422, endpoint


def test_a_strange_reminder_secret_is_refused_quietly(client, signin):
    r = client.get("/api/internal/reminders", headers={"X-Reminder-Secret": "s\u00e9cret".encode()})
    assert r.status_code == 404
