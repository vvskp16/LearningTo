"""whole-skill pause and remove

Revision ID: 0009
Revises: 0008
Create Date: 2026-12-23 10:30:00

A learner can pause a whole skill for a week or a month, or remove it from recall (design-system "Calm
check list", 2026-12-23). While it rests none of its concepts is due. Both columns are null for every
existing bed, so nothing changes for current learners until they choose.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0009"
down_revision: str | Sequence[str] | None = "0008"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("beds", sa.Column("paused_until", sa.DateTime(timezone=True), nullable=True))
    op.add_column("beds", sa.Column("removed_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("beds", "removed_at")
    op.drop_column("beds", "paused_until")
