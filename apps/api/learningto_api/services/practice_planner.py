"""An optional model ranks practice variants already checked by domain code."""

from __future__ import annotations

import json
import logging
import secrets
from typing import Literal

import httpx
from pydantic import BaseModel, ConfigDict

from ..config import DEFAULT_PRACTICE_MODEL, get_settings
from ..content.items import ConceptSpec, Item, UnverifiedItem, generate_verified
from . import budget

logger = logging.getLogger(__name__)


class Selection(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    index: Literal[0, 1, 2]


def preferred_practice_seed(spec: ConceptSpec) -> int | None:
    settings = get_settings()
    api_key = settings.practice_api_key
    if not api_key:
        return None

    candidates: dict[str, Item] = {}
    for _ in range(12):
        try:
            item = generate_verified(spec, secrets.randbits(31))
        except UnverifiedItem:
            continue
        candidates.setdefault(item.surface, item)
        if len(candidates) == 3:
            break
    if len(candidates) != 3:
        return None
    items = list(candidates.values())
    options = [{"prompt": i.prompt, "figure": i.figure} for i in items]

    effort = settings.practice_model_reasoning_effort
    if effort is None and settings.practice_model == DEFAULT_PRACTICE_MODEL:
        effort = "high"
    uses_reasoning = effort not in (None, "none")
    payload = {
        "model": settings.practice_model,
        "messages": [
            {"role": "system", "content": "Choose the most approachable exercise. Return its index."},
            {"role": "user", "content": json.dumps({"concept": spec.title, "variants": options})},
        ],
        "max_completion_tokens": 2048 if uses_reasoning else 128,
        "response_format": {"type": "json_schema", "json_schema": {
            "name": "practice_variant", "strict": True, "schema": Selection.model_json_schema(),
        }},
    }
    if effort is not None:
        payload["reasoning_effort"] = effort

    if not budget.take():
        return None
    try:
        response = httpx.post(
            f"{str(settings.practice_model_base_url).rstrip('/')}/chat/completions",
            headers={"Authorization": f"Bearer {api_key.get_secret_value()}"},
            timeout=8.0 if uses_reasoning else 3.0,
            json=payload,
        )
        response.raise_for_status()
        content = response.json()["choices"][0]["message"]["content"]
        return items[Selection.model_validate_json(content).index].seed
    except (httpx.HTTPError, ValueError, TypeError, KeyError, IndexError) as exc:
        logger.warning("Practice model unavailable, using a verified fallback (%s)", type(exc).__name__)
        return None
