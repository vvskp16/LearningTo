"""Wire-level tests for the Workbench JSON and AG-UI adapters."""

from __future__ import annotations

import json
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import httpx
import pytest
from sqlalchemy import func, select

from learningto_api import db
from learningto_api.config import get_settings
from learningto_api.models import Attempt, ServedItem
from learningto_api.services import practice_planner

ADDITION = "add-two-digit-numbers"


@pytest.fixture
def learner(client):
    return client.post("/api/learners", json={}).json()["id"]


def run(client, learner, command, run_id=None):
    run_id = run_id or uuid4().hex
    response = client.post(f"/api/learners/{learner}/workbench", json={
        "threadId": learner, "runId": run_id, "messages": [], "forwardedProps": command,
    })
    assert response.is_success, response.text
    assert response.headers["content-type"].startswith("text/event-stream")
    assert "no-store" in response.headers["cache-control"]
    events = [json.loads(line[6:]) for line in response.text.splitlines() if line.startswith("data: ")]
    assert events[0]["type"] == "RUN_STARTED" and events[0]["runId"] == run_id
    return events


def post_command(client, learner, command, key=None):
    return client.post(f"/api/learners/{learner}/workbench/commands", json=command, headers={
        "Idempotency-Key": key or uuid4().hex,
    })


def frame(events):
    assert events[-1]["type"] == "RUN_FINISHED", events[-1]
    assert events[-2]["type"] == "STATE_SNAPSHOT"
    assert all(e["type"] == "CUSTOM" and e["name"] == "a2ui" for e in events[1:-2])
    return events[-2]["snapshot"], [e["value"] for e in events[1:-2]]


def action(item_id, name, **context):
    help_action = name == "open-help"
    return {"operation": "action", "version": "1.0", "action": {
        "name": name, "surfaceId": f"{'help' if help_action else 'exercise'}-{item_id}",
        "sourceComponentId": "root" if help_action else "choices", "timestamp": "2026-01-05T09:00:00Z",
        "context": {"itemId": item_id, **context},
    }}


def error(events, code):
    assert len(events) == 2 and events[-1]["type"] == "RUN_ERROR"
    assert events[-1]["code"] == code


def option_ids(messages):
    components = messages[2]["updateComponents"]["components"]
    expression = next(c["text"] for c in components if c["component"] == "TextFigure")
    answer = str(sum(map(int, expression.split(" + "))))
    choices = next(c["choices"] for c in components if c["component"] == "AnswerChoices")
    right = next(choice["id"] for choice in choices if choice["label"] == answer)
    wrong = next(choice["id"] for choice in choices if choice["label"] != answer)
    return expression, right, wrong


@pytest.fixture
def model(monkeypatch):
    monkeypatch.setenv("LEARNINGTO_PRACTICE_MODEL", "mock-model")
    monkeypatch.setenv("LEARNINGTO_PRACTICE_MODEL_API_KEY", "fake")
    get_settings.cache_clear()
    calls = []

    def mock_response(request):
        assert request.url.path == "/v1/chat/completions"
        assert request.headers["Authorization"] == "Bearer fake"
        calls.append(json.loads(request.content))
        return httpx.Response(200, json={"choices": [{"message": {"content": '{"index":1}'}}]})

    with httpx.Client(transport=httpx.MockTransport(mock_response)) as transport:
        monkeypatch.setattr(practice_planner.httpx, "post", transport.post)
        yield calls
    get_settings.cache_clear()


@pytest.mark.parametrize("base_url", ["https://api.openai.com/v1", "https://provider.example/v1"])
def test_luna_reuses_the_openai_key_only_on_openai(client, learner, monkeypatch, tmp_path, base_url):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("OPENAI_API_KEY", "fake-openai-key")
    monkeypatch.delenv("LEARNINGTO_PRACTICE_MODEL", raising=False)
    monkeypatch.delenv("LEARNINGTO_PRACTICE_MODEL_REASONING_EFFORT", raising=False)
    monkeypatch.setenv("LEARNINGTO_PRACTICE_MODEL_BASE_URL", base_url)
    get_settings.cache_clear()
    calls = []

    def mock_response(request):
        assert str(request.url) == "https://api.openai.com/v1/chat/completions"
        assert request.headers["Authorization"] == "Bearer fake-openai-key"
        calls.append(json.loads(request.content))
        return httpx.Response(200, json={"choices": [{"message": {"content": '{"index":1}'}}]})

    with httpx.Client(transport=httpx.MockTransport(mock_response)) as transport:
        monkeypatch.setattr(practice_planner.httpx, "post", transport.post)
        response = post_command(client, learner, {"operation": "practice", "conceptId": ADDITION})
    assert response.is_success, response.text
    exercise, _, _ = option_ids(response.json()["messages"])

    if base_url == "https://api.openai.com/v1":
        assert len(calls) == 1
        assert calls[0]["model"] == "gpt-6-luna"
        assert calls[0]["reasoning_effort"] == "high"
        variants = json.loads(calls[0]["messages"][1]["content"])["variants"]
        assert variants[1]["figure"]["text"] == exercise
    else:
        assert not calls


def test_model_selected_practice_to_delayed_check(client, learner, model):
    start = {"operation": "practice", "conceptId": ADDITION}
    run_id = uuid4().hex
    initial = run(client, learner, start, run_id)
    state, messages = frame(initial)
    expression, right, wrong = option_ids(messages)
    assert state["result"] is None and state["item"]["purpose"] == "practice"
    assert all(message["version"] == "1.0" for message in messages)
    assert "answer_id" not in json.dumps(initial) and "Walkthrough" not in json.dumps(initial)
    options = json.loads(model[0]["messages"][1]["content"])["variants"]
    assert "reasoning_effort" not in model[0]
    assert len(options) == 3 and options[1]["figure"]["text"] == expression
    assert all(set(option) == {"prompt", "figure"} for option in options)
    assert run(client, learner, start, run_id) == initial
    assert len(model) == 1
    error(run(client, learner, {"operation": "check"}, run_id), "run-conflict")

    item = state["item"]["id"]
    state, _ = frame(run(client, learner, action(item, "submit-answer", choiceId=wrong)))
    assert state["result"]["correct"] is False and state["ruledOut"] == [wrong]
    open_help = action(item, "open-help", opened=0)
    _, messages = frame(run(client, learner, open_help))
    assert messages[5]["updateComponents"]["components"][0]["rungs"][0]["kind"] == "key-idea"
    _, stale = frame(run(client, learner, open_help))
    assert stale == messages
    state, _ = frame(run(client, learner, action(item, "submit-answer", choiceId=right)))
    assert state["result"]["outcome"] == "with-help"
    error(run(client, learner, {"operation": "check", "conceptId": ADDITION}), "too-soon")

    clock_url = f"/api/learners/{learner}/clock"
    assert client.post(clock_url, json={"days": 3}).is_success
    state, check_messages = frame(run(client, learner, {"operation": "check"}))
    next_expression, next_right, _ = option_ids(check_messages)
    assert next_expression != expression and len(check_messages) == 3
    assert len(model) == 1
    check_id = state["item"]["id"]
    error(run(client, learner, action(check_id, "open-help", opened=0)), "check-no-help")
    answer = action(check_id, "submit-answer", choiceId=next_right)
    answered = frame(run(client, learner, answer))
    state = answered[0]
    assert state["result"]["outcome"] == "alone" and state["result"]["fresh"] is True
    assert state["result"]["stability_after"] > state["result"]["stability_before"]
    # A retry under a new run ID replays the original decision; a different answer is refused.
    assert frame(run(client, learner, answer)) == answered
    other = next(c for c in ("a", "b", "c", "d") if c != next_right)
    error(run(client, learner, action(check_id, "submit-answer", choiceId=other)), "already-resolved")
    plot = client.get(f"/api/learners/{learner}/skills/mental-addition").json()
    assert plot["concepts"][0]["memory"]["checks"] == 1


@pytest.mark.parametrize("failure", ["bad-json", "unlisted-index", "timeout"])
def test_provider_failures_serve_verified_fallback(client, learner, model, monkeypatch, failure):
    if failure == "timeout":
        def fail(*_args, **_kwargs):
            raise httpx.ReadTimeout("provider timeout")
    else:
        content = '{"index":88}' if failure == "unlisted-index" else "not JSON"

        def fail(*_args, **_kwargs):
            return httpx.Response(200, json={"choices": [{"message": {"content": content}}]},
                                  request=httpx.Request("POST", "https://example.com"))

    monkeypatch.setattr(practice_planner.httpx, "post", fail)
    state, messages = frame(run(client, learner, {"operation": "practice", "conceptId": ADDITION}))
    _, right, _ = option_ids(messages)
    item = state["item"]["id"]
    state, _ = frame(run(client, learner, action(item, "submit-answer", choiceId=right)))
    assert state["result"]["outcome"] == "alone"


def test_untrusted_and_cross_learner_actions(client, learner):
    state, _ = frame(run(client, learner, {"operation": "practice", "conceptId": ADDITION}))
    item = state["item"]["id"]
    other = client.post("/api/learners", json={}).json()["id"]
    answer = action(item, "submit-answer", choiceId="a")
    error(run(client, other, answer), "item-not-found")
    answer["action"]["surfaceId"] = "forged"
    error(run(client, learner, answer), "invalid-action")
    answer["action"]["context"]["grade"] = True
    error(run(client, learner, answer), "invalid-command")
    response = client.post(f"/api/learners/{learner}/workbench", json={
        "threadId": other, "runId": uuid4().hex, "messages": [],
    })
    assert response.status_code == 400


def test_concurrent_retries_are_atomic(client, learner):
    command = {"operation": "practice", "conceptId": ADDITION}
    run_id = uuid4().hex
    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(lambda _: run(client, learner, command, run_id), range(4)))
    assert all(response == responses[0] for response in responses)
    state, messages = frame(responses[0])
    _, right, _ = option_ids(messages)
    item = state["item"]["id"]
    answer = action(item, "submit-answer", choiceId=right)
    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(lambda _: run(client, learner, answer), range(4)))
    # One run decides; the others, under new run IDs, replay that decision without recording it.
    frames = [frame(response) for response in responses]
    assert all(f == frames[0] for f in frames) and frames[0][0]["result"]["outcome"] == "alone"
    with next(db.get_session()) as session:
        assert session.scalar(select(func.count()).select_from(ServedItem)) == 1
        assert session.scalar(select(func.count()).select_from(Attempt)) == 1


def test_legacy_snapshots_without_figure_kind_render_as_staff(client, learner):
    rest_item = client.post(f"/api/learners/{learner}/practice", json={"concept_id": "treble-notes"}).json()
    with next(db.get_session()) as session:
        stored = session.get(ServedItem, rest_item["id"])
        snapshot = dict(stored.snapshot)
        snapshot.pop("figure_kind")
        stored.snapshot = snapshot
        session.commit()

    _, messages = frame(run(client, learner, action(rest_item["id"], "open-help", opened=0)))
    figure = messages[2]["updateComponents"]["components"][2]
    assert figure["component"] == "StaffFigure" and figure["figure"] == rest_item["figure"]


def test_json_commands_share_a2ui_state_and_receipts_with_streaming(client, learner, model):
    command = {"operation": "practice", "conceptId": ADDITION}
    key = uuid4().hex
    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(lambda _: post_command(client, learner, command, key), range(4)))
    assert all(response.status_code == 200 for response in responses)
    initial = responses[0]
    assert initial.headers["content-type"] == "application/json"
    assert initial.headers["cache-control"] == "no-store"
    payload = initial.json()
    assert all(response.json() == payload for response in responses)
    assert set(payload) == {"state", "messages"} and "answer_id" not in initial.text
    assert frame(run(client, learner, command, key)) == (payload["state"], payload["messages"])
    conflict = post_command(client, learner, {"operation": "check"}, key)
    assert conflict.status_code == 409 and conflict.json()["code"] == "run-conflict"

    expression, right, _ = option_ids(payload["messages"])
    assert any(
        json.loads(call["messages"][1]["content"])["variants"][1]["figure"]["text"] == expression
        for call in model
    )
    item = payload["state"]["item"]["id"]
    attempt = action(item, "submit-answer", choiceId=right)
    answer_key = uuid4().hex
    outcome = post_command(client, learner, attempt, answer_key).json()
    assert outcome["state"]["result"]["outcome"] == "alone"
    assert post_command(client, learner, attempt, answer_key).json() == outcome
    with next(db.get_session()) as session:
        assert session.scalar(select(func.count()).select_from(ServedItem)) == 1
        assert session.scalar(select(func.count()).select_from(Attempt)) == 1


def test_json_commands_report_validation_and_learning_errors(client, learner):
    path = f"/api/learners/{learner}/workbench/commands"
    check = {"operation": "check"}
    assert client.post(path, json=check).status_code == 422
    assert post_command(client, learner, check, "not a valid key").status_code == 422
    assert post_command(client, learner, {"operation": "unknown"}).status_code == 422
    response = post_command(client, learner, check)
    assert response.status_code == 409 and response.json()["code"] == "nothing-due"
    missing = post_command(client, uuid4().hex, check)
    assert missing.status_code == 404 and missing.json() == {"detail": "No such learner."}


# Copied from the strict Zod `result` schema in apps/web/lib/api/workbench.ts, on purpose not imported.
WEB_RESULT_KEYS = {
    "correct", "resolved", "outcome", "why", "memory_started", "wrong_tries", "help_used", "solution",
    "answer_id", "stability_before", "stability_after", "next_due_at", "next", "fresh", "gap_days",
}
WEB_ITEM_KEYS = {"id", "skill_id", "concept_title", "concept_id", "purpose", "resolved", "fresh", "gap_days"}


def test_workbench_state_keeps_to_the_web_schema(client, learner, clock):
    state, messages = frame(run(client, learner, {"operation": "practice", "conceptId": ADDITION}))
    _, right, wrong = option_ids(messages)
    item = state["item"]["id"]
    results = [frame(run(client, learner, action(item, "submit-answer", choiceId=wrong)))[0]]
    results.append(frame(run(client, learner, action(item, "submit-answer", choiceId=right)))[0])
    clock.advance(3)
    check_state, messages = frame(run(client, learner, {"operation": "check"}))
    _, right, _ = option_ids(messages)
    check = action(check_state["item"]["id"], "submit-answer", choiceId=right)
    results.append(frame(run(client, learner, check))[0])
    for state in [check_state, *results]:
        assert set(state) == {"item", "result", "ruledOut"}
        assert set(state["item"]) <= WEB_ITEM_KEYS
        assert state["result"] is None or set(state["result"]) <= WEB_RESULT_KEYS
        # The web takes `fresh` only as a boolean and `gap_days` only as a number or null.
        for part in (state["item"], state["result"] or {}):
            assert "fresh" not in part or isinstance(part["fresh"], bool)
            assert "gap_days" not in part or part["gap_days"] is None or isinstance(part["gap_days"], float)
    # Practice states carry neither; check states carry both.
    for state in results[:2]:
        assert not {"fresh", "gap_days"} & (set(state["item"]) | set(state["result"]))
    assert check_state["item"]["fresh"] is True and check_state["item"]["gap_days"] == pytest.approx(3.0)
    check_result = results[-1]["result"]
    assert check_result["outcome"] == "alone" and check_result["fresh"] is True
    assert check_result["gap_days"] == pytest.approx(3.0)
    assert results[-1]["item"]["fresh"] is True and results[-1]["item"]["gap_days"] == pytest.approx(3.0)
    plot = client.get(f"/api/learners/{learner}/skills/mental-addition").json()
    assert plot["concepts"][0]["attempts"][-1]["gap_days"] == pytest.approx(3.0)
