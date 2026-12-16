"""last relevant exposure and check gap

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-16 12:00:00

A check counts only a day or more after the last relevant exposure (a practice answer, a hint or an
answer reveal), not the last scheduler review. Existing memories start from the later of their last
review and their latest recorded attempt. Hints opened before this revision left no timestamp.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004"
down_revision: str | Sequence[str] | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("memories", sa.Column("last_exposure_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("attempts", sa.Column("gap_days", sa.Float(), nullable=True))
    op.execute(
        """
        UPDATE memories SET last_exposure_at = (
            SELECT CASE
                WHEN MAX(a.at) IS NULL OR MAX(a.at) < memories.last_review_at THEN memories.last_review_at
                ELSE MAX(a.at)
            END
            FROM attempts a
            WHERE a.learner_id = memories.learner_id AND a.concept_id = memories.concept_id
        )
        """
    )


def downgrade() -> None:
    op.drop_column("attempts", "gap_days")
    op.drop_column("memories", "last_exposure_at")
