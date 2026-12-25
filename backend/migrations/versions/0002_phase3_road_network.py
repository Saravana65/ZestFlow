"""Phase 3 road-network & routing benchmark tables (PostgreSQL + PostGIS).

Revision ID: 0002_phase3_road_network
Revises: 0001_phase2_initial_postgis
Create Date: 2026-12-25
"""
from __future__ import annotations

from alembic import op

revision = "0002_phase3_road_network"
down_revision = "0001_phase2_initial_postgis"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE IF NOT EXISTS road_graphs (
            graph_version TEXT PRIMARY KEY,
            source_name TEXT NOT NULL,
            node_count INTEGER NOT NULL,
            edge_count INTEGER NOT NULL,
            bbox_json TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS road_nodes (
            graph_version TEXT NOT NULL REFERENCES road_graphs(graph_version) ON DELETE CASCADE,
            node_id TEXT NOT NULL,
            latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= -90.0 AND latitude <= 90.0),
            longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= -180.0 AND longitude <= 180.0),
            kind TEXT NOT NULL DEFAULT 'waypoint',
            label TEXT NOT NULL DEFAULT '',
            location_geog geography(Point, 4326) GENERATED ALWAYS AS (
                ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography
            ) STORED,
            PRIMARY KEY (graph_version, node_id)
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS road_edges (
            graph_version TEXT NOT NULL REFERENCES road_graphs(graph_version) ON DELETE CASCADE,
            edge_id TEXT NOT NULL,
            from_node TEXT NOT NULL,
            to_node TEXT NOT NULL,
            distance_meters DOUBLE PRECISION NOT NULL CHECK (distance_meters >= 0.0),
            base_duration_seconds DOUBLE PRECISION NOT NULL CHECK (base_duration_seconds >= 0.0),
            traffic_multiplier DOUBLE PRECISION NOT NULL DEFAULT 1.0 CHECK (traffic_multiplier >= 1.0),
            road_category TEXT NOT NULL DEFAULT 'secondary',
            one_way BOOLEAN NOT NULL DEFAULT TRUE,
            available BOOLEAN NOT NULL DEFAULT TRUE,
            road_name TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (graph_version, edge_id),
            FOREIGN KEY (graph_version, from_node) REFERENCES road_nodes(graph_version, node_id) ON DELETE CASCADE,
            FOREIGN KEY (graph_version, to_node) REFERENCES road_nodes(graph_version, node_id) ON DELETE CASCADE
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS routing_benchmarks (
            id SERIAL PRIMARY KEY,
            graph_version TEXT NOT NULL,
            algorithm TEXT NOT NULL,
            objective TEXT NOT NULL,
            node_count INTEGER NOT NULL,
            edge_count INTEGER NOT NULL,
            median_ms DOUBLE PRECISION NOT NULL,
            p95_ms DOUBLE PRECISION NOT NULL,
            mean_nodes_explored DOUBLE PRECISION NOT NULL,
            optimality_gap_pct DOUBLE PRECISION NOT NULL,
            recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)
    op.execute("CREATE INDEX IF NOT EXISTS idx_road_nodes_geog ON road_nodes USING GIST (location_geog)")
    op.execute("CREATE INDEX IF NOT EXISTS idx_road_edges_from ON road_edges(graph_version, from_node)")


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS routing_benchmarks CASCADE")
    op.execute("DROP TABLE IF EXISTS road_edges CASCADE")
    op.execute("DROP TABLE IF EXISTS road_nodes CASCADE")
    op.execute("DROP TABLE IF EXISTS road_graphs CASCADE")
