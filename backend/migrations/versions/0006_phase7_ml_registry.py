"""Phase 7 ML model registry and prediction log tables."""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0006_phase7_ml_registry"
down_revision: Union[str, Sequence[str], None] = "0005_phase6_quality_assessments"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "ml_model_registry",
        sa.Column("model_id", sa.Text(), primary_key=True),
        sa.Column("model_version", sa.Text(), nullable=False),
        sa.Column("prediction_task", sa.Text(), nullable=False),
        sa.Column("algorithm", sa.Text(), nullable=False),
        sa.Column("dataset_version", sa.Text(), nullable=False),
        sa.Column("dataset_provenance", sa.Text(), nullable=False),
        sa.Column("is_synthetic", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("artifact_sha256", sa.Text(), nullable=False),
        sa.Column("metrics_json", sa.Text(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_ml_model_registry_task_active", "ml_model_registry", ["prediction_task", "is_active"])

    op.create_table(
        "ml_prediction_logs",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("order_id", sa.Text(), nullable=True),
        sa.Column("model_version", sa.Text(), nullable=False),
        sa.Column("prediction_source", sa.Text(), nullable=False),
        sa.Column("predicted_eta_mins", sa.Float(), nullable=False),
        sa.Column("eta_lower_mins", sa.Float(), nullable=False),
        sa.Column("eta_upper_mins", sa.Float(), nullable=False),
        sa.Column("predicted_prep_mins", sa.Float(), nullable=False),
        sa.Column("delay_risk_prob", sa.Float(), nullable=False),
        sa.Column("delay_risk_label", sa.Text(), nullable=False),
        sa.Column("rule_based_eta_mins", sa.Float(), nullable=False),
        sa.Column("fallback_used", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("latency_ms", sa.Float(), nullable=False),
        sa.Column("is_synthetic_trained", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_ml_prediction_logs_created_at", "ml_prediction_logs", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_ml_prediction_logs_created_at", table_name="ml_prediction_logs")
    op.drop_table("ml_prediction_logs")
    op.drop_index("ix_ml_model_registry_task_active", table_name="ml_model_registry")
    op.drop_table("ml_model_registry")
