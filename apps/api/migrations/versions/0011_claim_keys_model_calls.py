"""Claim keys for gardens, and a daily count of paid model calls.

Revision ID: 0011
Revises: 0010
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0011"
down_revision: str | Sequence[str] | None = "0010"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "claim_keys",
        sa.Column(
            "learner_id",
            sa.String(length=32),
            sa.ForeignKey("learners.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("key_hash", sa.String(length=64), nullable=False),
    )
    op.create_table(
        "model_calls",
        sa.Column("day", sa.String(length=10), primary_key=True),
        sa.Column("calls", sa.Integer(), nullable=False),
    )
    if op.get_bind().dialect.name == "postgresql":
        op.execute("ALTER TABLE claim_keys ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE model_calls ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("model_calls")
    op.drop_table("claim_keys")
