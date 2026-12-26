"""Phase 11B additive distributed state schema: revoked access tokens and simulation jobs."""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0010_phase11b_distributed_state"
down_revision = "0009_phase11a_security_auth"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "zf_revoked_access_tokens",
        sa.Column("jti", sa.String(length=64), primary_key=True),
        sa.Column("expires_at", sa.BigInteger(), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("NOW()")),
    )
    op.create_index("ix_zf_revoked_access_tokens_expires_at", "zf_revoked_access_tokens", ["expires_at"])

    op.create_table(
        "zf_sim_jobs",
        sa.Column("run_id", sa.String(length=64), primary_key=True),
        sa.Column("idempotency_key", sa.String(length=128), nullable=True, unique=True),
        sa.Column("scenario_id", sa.String(length=64), nullable=False),
        sa.Column("strategy", sa.String(length=64), nullable=False),
        sa.Column("seed", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("owner_replica", sa.String(length=64), nullable=False),
        sa.Column("lease_expires_at", sa.BigInteger(), nullable=True),
        sa.Column("checkpoint_json", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("NOW()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("NOW()")),
    )
    op.create_index("ix_zf_sim_jobs_status", "zf_sim_jobs", ["status"])


def downgrade() -> None:
    op.drop_index("ix_zf_sim_jobs_status", table_name="zf_sim_jobs")
    op.drop_table("zf_sim_jobs")
    op.drop_index("ix_zf_revoked_access_tokens_expires_at", table_name="zf_revoked_access_tokens")
    op.drop_table("zf_revoked_access_tokens")
