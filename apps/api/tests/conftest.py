from __future__ import annotations

import os
from collections.abc import Iterator
from dataclasses import replace
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from learningto_api import db, models  # noqa: F401
from learningto_api.config import get_settings
from learningto_api.content.catalog import SKILLS
from learningto_api.content.sheet_music import gen_rest_length
from learningto_api.main import app, real_now

T0 = datetime(2026, 1, 5, 9, tzinfo=UTC)


class Clock:
    def __init__(self) -> None:
        self.now = T0

    def advance(self, days: float) -> None:
        self.now += timedelta(days=days)


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def five_rests(monkeypatch) -> None:
    """Cut rests back to its original five problems, so practice can use the whole bank up.

    Every real concept now has at least MIN_SURFACES problems, too many to exhaust in a test.
    """
    skill = SKILLS["read-sheet-music"]
    monkeypatch.setitem(skill.by_id, "rests", replace(skill.by_id["rests"], generate=gen_rest_length))


@pytest.fixture
def client(tmp_path, clock: Clock, monkeypatch) -> Iterator[TestClient]:
    # LEARNINGTO_TEST_DATABASE_URL runs the suite against Postgres.
    url = os.environ.get("LEARNINGTO_TEST_DATABASE_URL") or f"sqlite:///{tmp_path / 'test.db'}"
    monkeypatch.setenv("LEARNINGTO_DATABASE_URL", url)
    monkeypatch.setenv("LEARNINGTO_ALLOW_TIME_TRAVEL", "true")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    monkeypatch.setenv("LEARNINGTO_PRACTICE_MODEL_API_KEY", "")
    get_settings.cache_clear()
    engine = db.configure(url)
    db.Base.metadata.drop_all(engine)
    db.Base.metadata.create_all(engine)
    app.dependency_overrides[real_now] = lambda: clock.now
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    db.Base.metadata.drop_all(engine)
    if engine.dialect.name == "postgresql":
        with engine.begin() as conn:
            conn.execute(text("select 1"))
    engine.dispose()
    get_settings.cache_clear()
