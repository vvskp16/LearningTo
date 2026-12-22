"""recall nudges: pause and remove

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-22 14:00:00

A recall nudge offers Recall, Pause and Remove (design-system "Nudge, never force", 2026-12-22). A
paused or removed concept is never due. Both columns are null for every existing memory, so nothing
changes for current learners until they choose.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0007"
down_revision: str | Sequence[str] | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("memories", sa.Column("paused_until", sa.DateTime(timezone=True), nullable=True))
    op.add_column("memories", sa.Column("removed_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("memories", "removed_at")
    op.drop_column("memories", "paused_until")
