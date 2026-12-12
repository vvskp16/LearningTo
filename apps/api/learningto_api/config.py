"""Runtime settings, read from the environment (prefix LEARNINGTO_) or a .env file."""

from __future__ import annotations

from functools import lru_cache

from pydantic import AnyHttpUrl, Field, SecretStr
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
    # Optional. Only verified practice candidates are offered to this model.
    practice_model: str = ""
    practice_model_api_key: SecretStr | None = None
    practice_model_base_url: AnyHttpUrl = AnyHttpUrl("https://api.openai.com/v1/")


@lru_cache
def get_settings() -> Settings:
    return Settings()
