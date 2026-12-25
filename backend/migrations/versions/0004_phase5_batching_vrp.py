"""Phase 5 multi-order delivery batches, routes, and stops.

Revision ID: 0004_phase5_batching_vrp
Revises: 0003_phase4_allocation
Create Date: 2026-12-25
"""
from __future__ import annotations

from alembic import op

revision = "0004_phase5_batching_vrp"
down_revision = "0003_phase4_allocation"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE IF NOT EXISTS delivery_batches (
            batch_id TEXT PRIMARY KEY,
            strategy TEXT NOT NULL,
            rider_id TEXT NOT NULL,
            route_version INTEGER NOT NULL DEFAULT 1,
            status TEXT NOT NULL DEFAULT 'ACTIVE'
                CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELLED')),
            order_count INTEGER NOT NULL,
            total_distance_meters DOUBLE PRECISION NOT NULL,
            total_duration_mins DOUBLE PRECISION NOT NULL,
            solver_ms DOUBLE PRECISION NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)
    # One active multi-order route/batch per rider
    op.execute("""
        CREATE UNIQUE INDEX IF NOT EXISTS uq_active_delivery_batch_rider
        ON delivery_batches(rider_id)
        WHERE status = 'ACTIVE'
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS delivery_batch_orders (
            batch_id TEXT NOT NULL REFERENCES delivery_batches(batch_id) ON DELETE CASCADE,
            order_id TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'ACTIVE'
                CHECK (status IN ('ACTIVE', 'PICKED_UP', 'DELIVERED', 'CANCELLED')),
            PRIMARY KEY (batch_id, order_id)
        )
    """)
    # One active batch membership per order
    op.execute("""
        CREATE UNIQUE INDEX IF NOT EXISTS uq_active_delivery_batch_order
        ON delivery_batch_orders(order_id)
        WHERE status IN ('ACTIVE', 'PICKED_UP')
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS delivery_route_stops (
            id SERIAL PRIMARY KEY,
            batch_id TEXT NOT NULL REFERENCES delivery_batches(batch_id) ON DELETE CASCADE,
            stop_sequence INTEGER NOT NULL,
            order_id TEXT NOT NULL,
            stop_type TEXT NOT NULL CHECK (stop_type IN ('PICKUP', 'DROP')),
            latitude DOUBLE PRECISION NOT NULL,
            longitude DOUBLE PRECISION NOT NULL,
            arrival_mins DOUBLE PRECISION NOT NULL
        )
    """)


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS delivery_route_stops CASCADE")
    op.execute("DROP TABLE IF EXISTS delivery_batch_orders CASCADE")
    op.execute("DROP TABLE IF EXISTS delivery_batches CASCADE")
