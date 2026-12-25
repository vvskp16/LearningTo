"""accounts and phone reminders

Revision ID: 0010
Revises: 0009
Create Date: 2026-12-23 12:00:00

Bringing learners back (design-system, founder's decision 2026-12-23): a garden can be saved to a Google
sign-in, and a device can get a phone reminder at most once a day when a check is ready. Two new tables;
nothing existing changes.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0010"
down_revision: str | Sequence[str] | None = "0009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "accounts",
        sa.Column("id", sa.String(length=64), primary_key=True),
        sa.Column(
            "learner_id",
            sa.String(length=32),
            sa.ForeignKey("learners.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "push_subscriptions",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "learner_id",
            sa.String(length=32),
            sa.ForeignKey("learners.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("endpoint", sa.String(length=1024), nullable=False, unique=True),
        sa.Column("p256dh", sa.String(length=256), nullable=False),
        sa.Column("auth", sa.String(length=64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("last_sent_on", sa.String(length=10), nullable=True),
    )
    op.create_index("ix_push_subscriptions_learner_id", "push_subscriptions", ["learner_id"])


def downgrade() -> None:
    op.drop_index("ix_push_subscriptions_learner_id", "push_subscriptions")
    op.drop_table("push_subscriptions")
    op.drop_table("accounts")
