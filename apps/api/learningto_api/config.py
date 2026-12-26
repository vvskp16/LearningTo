"""Runtime settings, read from the environment (prefix LEARNINGTO_) or a .env file."""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import AnyHttpUrl, Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

OPENAI_API_BASE_URL = "https://api.openai.com/v1"
DEFAULT_PRACTICE_MODEL = "gpt-6-luna"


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
    practice_model: str = DEFAULT_PRACTICE_MODEL
    practice_model_reasoning_effort: Literal[
        "none", "minimal", "low", "medium", "high", "xhigh", "max"
    ] | None = None
    practice_model_api_key: SecretStr | None = None
    practice_model_base_url: AnyHttpUrl = AnyHttpUrl(f"{OPENAI_API_BASE_URL}/")
    # The most paid model calls the whole app may make in one UTC day. Past it, the app uses its own words.
    model_daily_cap: int = Field(500, ge=0)
    openai_api_key: SecretStr | None = Field(default=None, validation_alias="OPENAI_API_KEY")
    # Google sign-in through Supabase Auth (design-system "Bringing learners back"). Unset: sign-in is off.
    supabase_url: AnyHttpUrl | None = None
    supabase_publishable_key: SecretStr | None = None
    # Lets "Delete my account" also delete the Google sign-in from Supabase Auth. Server only, never sent out.
    supabase_secret_key: SecretStr | None = None
    # Shared with the web app's daily reminder job; unset turns the reminder endpoints off.
    reminder_secret: SecretStr | None = None

    @property
    def practice_api_key(self) -> SecretStr | None:
        if not self.practice_model:
            return None
        if self.practice_model_api_key:
            return self.practice_model_api_key
        if str(self.practice_model_base_url).rstrip("/") == OPENAI_API_BASE_URL:
            return self.openai_api_key
        return None


@lru_cache
def get_settings() -> Settings:
    return Settings()
