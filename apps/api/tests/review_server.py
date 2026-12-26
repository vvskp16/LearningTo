"""Serve the real API on a throwaway database with seeded learners, for UI review screenshots.

Usage: uv run python tests/review_server.py [--port 3311] [--ids /path/learners.json]

Nothing touches apps/api/learningto.db: the database lives in a temporary folder that is deleted on exit.
Each scenario is a learner whose history is written through the real learning services, backdated, so
plants, due checks and fading look the way they would for a real learner today. The learner ids are
written to the --ids file so scripts/ui-shot.mjs can open the app as that learner.
"""

from __future__ import annotations

import argparse
import json
import os
import random
from datetime import UTC, datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory

# One concept history step: (concept id, days ago, how it went).
# "alone" = right first time without help, "help" = opened one rung of help first,
# "tried" = one wrong try first.
History = list[tuple[str, float, str]]

MUSIC = ("lines-spaces", "treble-notes", "bass-notes", "ledger-lines", "note-values")

SCENARIOS: dict[str, dict] = {
    # A first visit: nothing planted yet.
    "new": {"plant": [], "history": []},
    # A learner a couple of weeks in: one skill well under way, checks due today, one concept fading.
    "growing": {
        "plant": ["read-sheet-music", "mental-addition"],
        "history": [
            ("lines-spaces", 16, "alone"),
            ("lines-spaces", 9, "check-right"),
            ("treble-notes", 14, "help"),
            ("treble-notes", 6, "check-right"),
            ("bass-notes", 5, "alone"),
            ("note-values", 3, "tried"),
            ("ledger-lines", 2, "alone"),
            ("add-two-digit-numbers", 40, "alone"),
        ],
    },
    # Day 30 (calm check list, 2026-12-23): Mental addition tried once and left 25 days ago, Read sheet music
    # in use with five checks ready, so Home offers three, counts two and shows one away row.
    "day30": {
        "plant": ["mental-addition", "read-sheet-music"],
        "history": [
            ("add-two-digit-numbers", 25, "alone"),
            ("lines-spaces", 5, "alone"),
            ("treble-notes", 5, "alone"),
            ("bass-notes", 5, "alone"),
            ("ledger-lines", 5, "alone"),
            ("note-values", 5, "alone"),
        ],
    },
    # Calm check list A5's second learner: every Read sheet music concept held two checks, so removing
    # the skill needs no early-drop warning.
    "held": {
        "plant": ["read-sheet-music"],
        "history": [
            *[(c, 40, "alone") for c in MUSIC],
            *[(c, 30, "check-right") for c in MUSIC],
            *[(c, 12, "check-right") for c in MUSIC],
        ],
    },
    # A returning learner after two months away: everything due, most plants wilting.
    "lapsed": {
        "plant": ["read-sheet-music"],
        "history": [
            ("lines-spaces", 75, "alone"),
            ("lines-spaces", 68, "check-right"),
            ("treble-notes", 72, "alone"),
            ("bass-notes", 70, "help"),
            ("note-values", 66, "alone"),
        ],
    },
}


def seed(session, loop, Learner, scenario: dict, now: datetime) -> str:
    rng = random.Random(7)  # same problems on every run, so screenshots compare cleanly
    learner = Learner(name="", timezone="UTC")
    session.add(learner)
    session.flush()
    oldest = max([days for _, days, _ in scenario["history"]], default=0) + 1
    for skill_id in scenario["plant"]:
        loop.plant_skill(session, learner, skill_id, now - timedelta(days=oldest))
    for concept_id, days_ago, how in scenario["history"]:
        t = now - timedelta(days=days_ago)
        if how == "check-right":
            item = loop.start_check(session, learner, concept_id, t, rng)
        else:
            item = loop.start_practice(session, learner, concept_id, t, rng)
            if how == "help":
                loop.open_help(session, learner, item["id"], t)
        served = loop._load(session, learner, item["id"])
        answer = loop._rebuild(served).answer_id
        if how == "tried":
            # A wrong choice with feedback when there is one, so the slip shows on a recall nudge.
            choices = loop._rebuild(served).choices
            wrong = next((c.id for c in choices if c.id != answer and c.why), None) or next(
                c.id for c in choices if c.id != answer
            )
            loop.submit_answer(session, learner, item["id"], wrong, t)
        loop.submit_answer(session, learner, item["id"], answer, t + timedelta(minutes=2))
    session.commit()
    return learner.id


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=3311)
    default_ids = Path(__file__).resolve().parents[3] / ".ui-shots" / "learners.json"
    parser.add_argument("--ids", default=str(default_ids))
    args = parser.parse_args()

    with TemporaryDirectory(prefix="learningto-review-") as directory:
        os.environ.update({
            "LEARNINGTO_DATABASE_URL": f"sqlite:///{Path(directory) / 'review.sqlite'}",
            "LEARNINGTO_AUTO_CREATE_SCHEMA": "true",
            # Sign-in against the browser suite's stand-in for Supabase Auth and Google, so the review
            # journeys can save a garden (founder's decision 2026-12-23). No real account is touched.
            "LEARNINGTO_SUPABASE_URL": f"http://127.0.0.1:{args.port + 1}",
            "LEARNINGTO_SUPABASE_PUBLISHABLE_KEY": "review-stack",
            "LEARNINGTO_SUPABASE_SECRET_KEY": "review-stack",
        })
        from http.server import ThreadingHTTPServer
        from threading import Thread

        from workbench_server import ModelDouble

        auth = ThreadingHTTPServer(("127.0.0.1", args.port + 1), ModelDouble)
        Thread(target=auth.serve_forever, daemon=True).start()
        import uvicorn

        from learningto_api import db, models
        from learningto_api.models import Learner
        from learningto_api.services import loop

        db.Base.metadata.create_all(db.engine())
        _ = models
        now = datetime.now(UTC)
        ids = {}
        with next(db.get_session()) as session:
            for name, scenario in SCENARIOS.items():
                ids[name] = seed(session, loop, Learner, scenario, now)
        Path(args.ids).parent.mkdir(parents=True, exist_ok=True)
        Path(args.ids).write_text(json.dumps(ids, indent=2))
        print(f"seeded {', '.join(ids)} -> {args.ids}", flush=True)
        import skip_clock

        from learningto_api.main import app

        skip_clock.install(app)

        @app.post("/test/seed/{name}")
        def fresh(name: str) -> dict[str, str]:
            """A new learner in a named scenario, for a break journey that changes what it is given."""
            with next(db.get_session()) as session:
                return {"id": seed(session, loop, Learner, SCENARIOS[name], datetime.now(UTC))}

        uvicorn.run(app, host="127.0.0.1", port=args.port)


if __name__ == "__main__":
    main()
