"""Runtime settings, read from the environment (prefix LEARNINGTO_) or a .env file."""

from __future__ import annotations

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="LEARNINGTO_", env_file=".env", extra="ignore")

    # SQLite for local runs and tests; postgresql+psycopg://… in production.
    database_url: str = "sqlite:///./learningto.db"
    # Create tables on start-up. Production runs `alembic upgrade head` instead.
    auto_create_schema: bool = True
    # A check falls due when predicted recall drops to this.
    desired_retention: float = Field(0.9, gt=0.5, lt=0.99)
    # Lets a learner fast-forward their own clock. Demo and test use only.
    allow_time_travel: bool = False
    cors_origins: list[str] = ["http://localhost:3000"]


@lru_cache
def get_settings() -> Settings:
    return Settings()
