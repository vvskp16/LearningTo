"""Coach conversations: sittings and their turns."""

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "coach_sessions",
        sa.Column("id", sa.String(32), primary_key=True),
        sa.Column(
            "learner_id", sa.String(32), sa.ForeignKey("learners.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("concept_id", sa.String(64), nullable=True),
        sa.Column(
            "active_item_id",
            sa.String(32),
            sa.ForeignKey("served_items.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("support", sa.JSON(), nullable=False),
        sa.Column("moves", sa.JSON(), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_coach_session_learner", "coach_sessions", ["learner_id", "updated_at"])
    op.create_table(
        "coach_turns",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "session_id",
            sa.String(32),
            sa.ForeignKey("coach_sessions.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("concept_id", sa.String(64), nullable=True),
        sa.Column("role", sa.String(8), nullable=False),
        sa.Column("kind", sa.String(16), nullable=False),
        sa.Column("body", sa.JSON(), nullable=False),
        sa.Column("at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_coach_turn_session", "coach_turns", ["session_id", "id"])
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE coach_sessions ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE coach_turns ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("coach_turns")
    op.drop_table("coach_sessions")
