"""Phase 4 rider allocation & concurrency-safe assignment tables.

Revision ID: 0003_phase4_allocation
Revises: 0002_phase3_road_network
Create Date: 2026-12-25
"""
from __future__ import annotations

from alembic import op

revision = "0003_phase4_allocation"
down_revision = "0002_phase3_road_network"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE IF NOT EXISTS allocation_batches (
            batch_id TEXT PRIMARY KEY,
            strategy TEXT NOT NULL,
            profile TEXT NOT NULL,
            assigned_count INTEGER NOT NULL,
            unassigned_count INTEGER NOT NULL,
            total_cost DOUBLE PRECISION NOT NULL,
            total_pickup_mins DOUBLE PRECISION NOT NULL,
            jains_fairness DOUBLE PRECISION NOT NULL,
            solver_ms DOUBLE PRECISION NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS rider_assignments (
            assignment_id TEXT PRIMARY KEY,
            batch_id TEXT NOT NULL REFERENCES allocation_batches(batch_id) ON DELETE CASCADE,
            rider_id TEXT NOT NULL,
            order_id TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'ASSIGNED'
                CHECK (status IN ('ASSIGNED', 'PICKED_UP', 'DELIVERED', 'CANCELLED', 'REASSIGNED')),
            total_cost DOUBLE PRECISION NOT NULL,
            pickup_travel_mins DOUBLE PRECISION NOT NULL,
            cost_breakdown_json TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)
    # Concurrency & duplicate-assignment protection: at most one active assignment per order or rider
    op.execute("""
        CREATE UNIQUE INDEX IF NOT EXISTS uq_active_assignment_order
        ON rider_assignments(order_id)
        WHERE status IN ('ASSIGNED', 'PICKED_UP')
    """)
    op.execute("""
        CREATE UNIQUE INDEX IF NOT EXISTS uq_active_assignment_rider
        ON rider_assignments(rider_id)
        WHERE status IN ('ASSIGNED', 'PICKED_UP')
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS assignment_events (
            id SERIAL PRIMARY KEY,
            assignment_id TEXT NOT NULL REFERENCES rider_assignments(assignment_id) ON DELETE CASCADE,
            event_type TEXT NOT NULL,
            detail TEXT NOT NULL DEFAULT '',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS idx_rider_assignments_batch ON rider_assignments(batch_id)")


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS assignment_events CASCADE")
    op.execute("DROP TABLE IF EXISTS rider_assignments CASCADE")
    op.execute("DROP TABLE IF EXISTS allocation_batches CASCADE")
