"""Export recent coach conversations for reading and labelling. Read-only; writes only to evals/out/.

    LEARNINGTO_DATABASE_URL=... uv run python -m evals.export_conversations --days 7 --limit 50

Writes evals/out/conversations-<date>.md (one section per sitting, model-written turns marked) and a matching
labels CSV with an empty pass/fail column. Learner ids are replaced by a short hash. The files hold learners'
own words: keep them out of git (evals/out/ is ignored) and delete them once the labels are done.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import select

from learningto_api import db
from learningto_api.models import CoachSession, CoachTurn

OUT = Path(__file__).parent / "out"


def line(turn: CoachTurn) -> str:
    body = turn.body or {}
    text = body.get("text") or body.get("title") or body.get("prompt") or ""
    mark = " [model]" if body.get("source") == "model" else ""
    return f"- **{turn.role}** ({turn.kind}){mark}: {text}".rstrip()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--days", type=int, default=7)
    parser.add_argument("--limit", type=int, default=50, help="most sittings to export, newest first")
    parser.add_argument("--all", action="store_true", help="include sittings where the model never wrote")
    args = parser.parse_args()

    db.configure()
    since = datetime.now(UTC) - timedelta(days=args.days)
    OUT.mkdir(exist_ok=True)
    stamp = f"{datetime.now(UTC):%Y-%m-%d}"
    md_path, csv_path = OUT / f"conversations-{stamp}.md", OUT / f"labels-{stamp}.csv"
    exported = 0
    session = next(db.get_session())
    with session, md_path.open("w") as md, csv_path.open("w", newline="") as out:
        labels = csv.writer(out)
        header = ["sitting", "learner", "concept", "model_turns", "label (pass/fail)", "what went wrong"]
        labels.writerow(header)
        recent = select(CoachSession).where(CoachSession.updated_at >= since)
        sittings = session.scalars(recent.order_by(CoachSession.updated_at.desc()))
        for sitting in sittings:
            turns = list(session.scalars(
                select(CoachTurn).where(CoachTurn.session_id == sitting.id).order_by(CoachTurn.id)
            ))
            model_turns = sum((t.body or {}).get("source") == "model" for t in turns)
            if not args.all and model_turns == 0:
                continue
            learner = hashlib.sha256(sitting.learner_id.encode()).hexdigest()[:8]
            md.write(f"## {sitting.id} · learner {learner} · {sitting.concept_id}\n\n")
            md.write("\n".join(line(t) for t in turns) + "\n\n")
            labels.writerow([sitting.id, learner, sitting.concept_id, model_turns, "", ""])
            exported += 1
            if exported >= args.limit:
                break
    print(f"Exported {exported} sittings to {md_path} and {csv_path}")


if __name__ == "__main__":
    main()
