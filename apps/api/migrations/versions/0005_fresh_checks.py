"""fresh checks and replayable decisions

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-16 18:00:00

A check counts as evidence only on a surface the learner has not seen for that concept. Each served
item records whether it was fresh (checks only) and the decision returned when it was resolved, so a
retried answer replays it. Key signatures with no sharps or flats drew the same C major staff under
two surfaces, `sharp0` and `flat0`; both become `none0` before freshness is backfilled. Existing
checks are fresh unless an earlier item for the same learner and concept had the same surface.
Decisions made before this revision were not kept: answering those items again still returns 409.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005"
down_revision: str | Sequence[str] | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

served = sa.table(
    "served_items",
    sa.column("id", sa.String),
    sa.column("learner_id", sa.String),
    sa.column("concept_id", sa.String),
    sa.column("surface", sa.String),
    sa.column("purpose", sa.String),
    sa.column("served_at", sa.DateTime(timezone=True)),
    sa.column("fresh", sa.Boolean),
)


def upgrade() -> None:
    op.add_column("served_items", sa.Column("fresh", sa.Boolean(), nullable=True))
    op.add_column("served_items", sa.Column("decision", sa.JSON(), nullable=True))
    op.execute(
        served.update()
        .where(served.c.concept_id == "key-signatures", served.c.surface.in_(["sharp0", "flat0"]))
        .values(surface="none0")
    )
    earlier = served.alias("earlier")
    seen_before = (
        sa.select(earlier.c.id)
        .where(
            earlier.c.learner_id == served.c.learner_id,
            earlier.c.concept_id == served.c.concept_id,
            earlier.c.surface == served.c.surface,
            earlier.c.served_at < served.c.served_at,
        )
        .exists()
    )
    op.execute(
        served.update()
        .where(served.c.purpose == "check")
        .values(fresh=sa.case((seen_before, sa.false()), else_=sa.true()))
    )


def downgrade() -> None:
    # Merged key-signature surfaces stay `none0`: earlier code reads any surface string.
    op.drop_column("served_items", "decision")
    op.drop_column("served_items", "fresh")
