"""Phase 8 discrete-event simulation runs and batched event log tables."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0007_phase8_des_runs"
down_revision: Union[str, Sequence[str], None] = "0006_phase7_ml_registry"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "des_simulation_runs",
        sa.Column("run_id", sa.Text(), primary_key=True),
        sa.Column("scenario_id", sa.Text(), nullable=False),
        sa.Column("strategy", sa.Text(), nullable=False),
        sa.Column("seed", sa.Integer(), nullable=False),
        sa.Column("config_json", sa.Text(), nullable=False),
        sa.Column("metrics_json", sa.Text(), nullable=False),
        sa.Column("result_checksum", sa.Text(), nullable=False),
        sa.Column("is_synthetic", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_des_simulation_runs_created_at", "des_simulation_runs", ["created_at"])

    op.create_table(
        "des_simulation_events",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "run_id",
            sa.Text(),
            sa.ForeignKey("des_simulation_runs.run_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("seq", sa.Integer(), nullable=False),
        sa.Column("ts_mins", sa.Float(), nullable=False),
        sa.Column("event_type", sa.Text(), nullable=False),
        sa.Column("order_id", sa.Text(), nullable=True),
        sa.Column("rider_id", sa.Text(), nullable=True),
        sa.Column("restaurant_id", sa.Text(), nullable=True),
    )
    op.create_index("ix_des_simulation_events_run_seq", "des_simulation_events", ["run_id", "seq"])


def downgrade() -> None:
    op.drop_index("ix_des_simulation_events_run_seq", table_name="des_simulation_events")
    op.drop_table("des_simulation_events")
    op.drop_index("ix_des_simulation_runs_created_at", table_name="des_simulation_runs")
    op.drop_table("des_simulation_runs")
