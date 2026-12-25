"""map links: the learner's own map of a skill

Revision ID: 0008
Revises: 0007
Create Date: 2026-12-22 15:00:00

Guided building (design-system "Agreed product decisions", 2026-12-22): a learner links a skill map's
parts ("this builds on that") and compares with the skill's map. One row per link they kept.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0008"
down_revision: str | Sequence[str] | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "map_links",
        sa.Column(
            "learner_id", sa.String(32), sa.ForeignKey("learners.id", ondelete="CASCADE"), primary_key=True
        ),
        sa.Column("skill_id", sa.String(64), primary_key=True),
        sa.Column("concept_id", sa.String(64), primary_key=True),
        sa.Column("builds_on", sa.String(64), primary_key=True),
        sa.Column("at", sa.DateTime(timezone=True), nullable=False),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE map_links ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("map_links")
