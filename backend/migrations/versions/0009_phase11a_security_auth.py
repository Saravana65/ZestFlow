"""Phase 11A additive security schema: users, refresh tokens, and audit logs."""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0009_phase11a_security_auth"
down_revision = "0008_phase9_shared_locks"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "zf_users",
        sa.Column("user_id", sa.String(length=64), primary_key=True),
        sa.Column("email", sa.String(length=255), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", sa.String(length=64), nullable=False),
        sa.Column("entity_id", sa.String(length=64), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("NOW()")),
    )
    op.create_index("ix_zf_users_role", "zf_users", ["role"])

    op.create_table(
        "zf_refresh_tokens",
        sa.Column("jti", sa.String(length=64), primary_key=True),
        sa.Column("user_id", sa.String(length=64), sa.ForeignKey("zf_users.user_id", ondelete="CASCADE"), nullable=False),
        sa.Column("expires_at", sa.BigInteger(), nullable=False),
        sa.Column("revoked", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("replaced_by", sa.String(length=64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("NOW()")),
    )
    op.create_index("ix_zf_refresh_tokens_user_id", "zf_refresh_tokens", ["user_id"])

    op.create_table(
        "zf_audit_logs",
        sa.Column("audit_id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("correlation_id", sa.String(length=64), nullable=False),
        sa.Column("user_id", sa.String(length=64), nullable=True),
        sa.Column("role", sa.String(length=64), nullable=True),
        sa.Column("action", sa.String(length=128), nullable=False),
        sa.Column("resource", sa.String(length=255), nullable=False),
        sa.Column("status_code", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("NOW()")),
    )
    op.create_index("ix_zf_audit_logs_created_at", "zf_audit_logs", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_zf_audit_logs_created_at", table_name="zf_audit_logs")
    op.drop_table("zf_audit_logs")
    op.drop_index("ix_zf_refresh_tokens_user_id", table_name="zf_refresh_tokens")
    op.drop_table("zf_refresh_tokens")
    op.drop_index("ix_zf_users_role", table_name="zf_users")
    op.drop_table("zf_users")
