"""Phase 6 food quality profiles & quality assessment persistence.

Revision ID: 0005_phase6_quality_assessments
Revises: 0004_phase5_batching_vrp
Create Date: 2026-12-25
"""
from __future__ import annotations

from alembic import op

revision = "0005_phase6_quality_assessments"
down_revision = "0004_phase5_batching_vrp"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE IF NOT EXISTS food_quality_profiles (
            category TEXT PRIMARY KEY,
            deterioration_k_per_min DOUBLE PRECISION NOT NULL,
            thermal_k_per_min DOUBLE PRECISION NOT NULL,
            initial_temp_c DOUBLE PRECISION NOT NULL,
            quality_threshold DOUBLE PRECISION NOT NULL,
            default_packaging TEXT NOT NULL,
            provenance TEXT NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS order_quality_assessments (
            assessment_id TEXT PRIMARY KEY,
            order_id TEXT NOT NULL,
            category TEXT NOT NULL,
            model_type TEXT NOT NULL,
            model_version TEXT NOT NULL,
            packaging TEXT NOT NULL,
            quality_at_pickup DOUBLE PRECISION NOT NULL,
            quality_at_delivery DOUBLE PRECISION NOT NULL,
            quality_loss DOUBLE PRECISION NOT NULL,
            threshold_violated BOOLEAN NOT NULL,
            risk_level TEXT NOT NULL,
            estimated_temp_c DOUBLE PRECISION NOT NULL,
            temp_is_simulated BOOLEAN NOT NULL DEFAULT TRUE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS idx_quality_assessments_order ON order_quality_assessments(order_id)")


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS order_quality_assessments CASCADE")
    op.execute("DROP TABLE IF EXISTS food_quality_profiles CASCADE")
