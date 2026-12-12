"""Persist successful workbench commands for safe AG-UI retries."""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "workbench_runs",
        sa.Column("learner_id", sa.String(32), nullable=False),
        sa.Column("run_id", sa.String(64), nullable=False),
        sa.Column("command", sa.JSON(), nullable=False),
        sa.Column("response", sa.JSON(), nullable=False),
        sa.ForeignKeyConstraint(["learner_id"], ["learners.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("learner_id", "run_id"),
    )
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE workbench_runs ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("workbench_runs")
