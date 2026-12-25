"""Phase 9 shared transactional assignment lock tables for cross-table exclusion."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0008_phase9_shared_assignment_locks"
down_revision: Union[str, Sequence[str], None] = "0007_phase8_des_runs"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "active_rider_locks",
        sa.Column("rider_id", sa.Text(), primary_key=True),
        sa.Column("owner_type", sa.Text(), nullable=False),
        sa.Column("owner_id", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        "active_order_locks",
        sa.Column("order_id", sa.Text(), primary_key=True),
        sa.Column("owner_type", sa.Text(), nullable=False),
        sa.Column("owner_id", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("active_order_locks")
    op.drop_table("active_rider_locks")
