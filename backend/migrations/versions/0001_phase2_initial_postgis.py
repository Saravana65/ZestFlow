"""Phase 2 initial PostgreSQL + PostGIS schema.

Mirrors the exact 13 tables from zestflow_cache.db (8), zestflow_reviews.db (2),
and zestflow_schedules.db (3), plus the PostGIS-enabled spatial_locations table
(WGS84 SRID 4326 geography(Point, 4326) with a GiST spatial index).

Revision ID: 0001_phase2_initial_postgis
Revises:
Create Date: 2026-12-25
"""
from __future__ import annotations

from alembic import op

revision = "0001_phase2_initial_postgis"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")

    # --- zestflow_cache.db (8 tables) ---
    op.execute("""
        CREATE TABLE IF NOT EXISTS geocoding_cache (
            cache_key TEXT PRIMARY KEY,
            normalized_query TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            provider_name TEXT NOT NULL,
            created_at DOUBLE PRECISION NOT NULL,
            expires_at DOUBLE PRECISION NOT NULL
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS route_cache (
            cache_key TEXT PRIMARY KEY,
            normalized_query TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            provider_name TEXT NOT NULL,
            created_at DOUBLE PRECISION NOT NULL,
            expires_at DOUBLE PRECISION NOT NULL
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS matrix_cache (
            cache_key TEXT PRIMARY KEY,
            normalized_query TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            provider_name TEXT NOT NULL,
            created_at DOUBLE PRECISION NOT NULL,
            expires_at DOUBLE PRECISION NOT NULL
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS food_intelligence_cache (
            cache_key TEXT PRIMARY KEY,
            restaurant_branch TEXT NOT NULL,
            normalized_dish TEXT NOT NULL,
            location TEXT NOT NULL,
            model_id TEXT NOT NULL,
            prompt_version TEXT NOT NULL,
            schema_version TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            data_source TEXT NOT NULL,
            is_estimate INTEGER NOT NULL,
            confidence TEXT NOT NULL,
            created_at DOUBLE PRECISION NOT NULL,
            expires_at DOUBLE PRECISION NOT NULL
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS review_sentiment_cache (
            cache_key TEXT PRIMARY KEY,
            model_id TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            created_at DOUBLE PRECISION NOT NULL,
            expires_at DOUBLE PRECISION NOT NULL
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS review_pulse_cache (
            cache_key TEXT PRIMARY KEY,
            restaurant_branch_id TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            created_at DOUBLE PRECISION NOT NULL,
            expires_at DOUBLE PRECISION NOT NULL
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS environment_cache (
            cache_key TEXT PRIMARY KEY,
            provider TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            created_at DOUBLE PRECISION NOT NULL,
            expires_at DOUBLE PRECISION NOT NULL
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS provider_request_metadata (
            id SERIAL PRIMARY KEY,
            provider_name TEXT NOT NULL,
            endpoint TEXT NOT NULL,
            cache_key TEXT NOT NULL,
            status_code INTEGER,
            cache_status TEXT NOT NULL,
            latency_ms DOUBLE PRECISION NOT NULL,
            created_at DOUBLE PRECISION NOT NULL
        )
    """)

    # --- zestflow_reviews.db (2 tables) ---
    op.execute("""
        CREATE TABLE IF NOT EXISTS order_telemetry (
            order_id TEXT PRIMARY KEY,
            restaurant_id TEXT NOT NULL,
            restaurant_name TEXT NOT NULL,
            food_item TEXT NOT NULL,
            estimated_kpt_mins DOUBLE PRECISION NOT NULL,
            actual_kpt_mins DOUBLE PRECISION NOT NULL,
            kitchen_delay_mins DOUBLE PRECISION NOT NULL,
            estimated_delivery_mins DOUBLE PRECISION NOT NULL,
            actual_delivery_mins DOUBLE PRECISION NOT NULL,
            freshness_violated INTEGER NOT NULL,
            pooling_delay_mins DOUBLE PRECISION NOT NULL,
            was_pooled INTEGER NOT NULL,
            scheduled_on_time INTEGER,
            sim_hour_ist INTEGER NOT NULL,
            completed_at TEXT NOT NULL
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS reviews (
            review_id TEXT PRIMARY KEY,
            restaurant_id TEXT NOT NULL,
            restaurant_name TEXT NOT NULL,
            restaurant_branch_id TEXT NOT NULL,
            food_item TEXT NOT NULL,
            normalized_food_item TEXT NOT NULL,
            order_id TEXT,
            content_hash TEXT NOT NULL,
            rating DOUBLE PRECISION NOT NULL,
            review_text TEXT NOT NULL,
            created_at TEXT NOT NULL,
            created_at_ts DOUBLE PRECISION NOT NULL,
            retrieved_at TEXT NOT NULL,
            source_type TEXT NOT NULL,
            source_url TEXT,
            verified_order INTEGER NOT NULL,
            verification_status TEXT NOT NULL,
            is_demo INTEGER NOT NULL,
            sentiment_score DOUBLE PRECISION NOT NULL,
            aspect_tags_json TEXT NOT NULL,
            menu_item_id TEXT,
            review_scope TEXT NOT NULL DEFAULT 'FOOD_ITEM',
            customer_session_id TEXT,
            reviewer_display_name TEXT NOT NULL DEFAULT 'Verified Campus Diner',
            quality_tags_json TEXT NOT NULL DEFAULT '[]',
            updated_at TEXT,
            structured_ratings_json TEXT,
            order_uid TEXT
        )
    """)

    # --- zestflow_schedules.db (3 tables) ---
    op.execute("""
        CREATE TABLE IF NOT EXISTS scheduled_orders (
            order_id TEXT PRIMARY KEY,
            restaurant_id TEXT NOT NULL,
            restaurant_name TEXT NOT NULL,
            restaurant_branch_id TEXT NOT NULL,
            food_item TEXT NOT NULL,
            location TEXT NOT NULL,
            created_at TEXT NOT NULL,
            target_time TEXT,
            kot_trigger_time TEXT NOT NULL,
            planned_rider_dispatch_time TEXT NOT NULL,
            predicted_delivery_time TEXT NOT NULL,
            freshness_deadline TEXT NOT NULL,
            kitchen_slot_key TEXT NOT NULL,
            delivery_slot_key TEXT NOT NULL,
            planned_pool_id TEXT,
            assigned_rider_id TEXT,
            kot_fired INTEGER NOT NULL,
            schedule_status TEXT NOT NULL,
            revision INTEGER NOT NULL,
            payload_json TEXT NOT NULL
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS schedule_revisions (
            id SERIAL PRIMARY KEY,
            order_id TEXT NOT NULL REFERENCES scheduled_orders(order_id) ON DELETE CASCADE,
            revision INTEGER NOT NULL,
            kot_trigger_time TEXT NOT NULL,
            predicted_delivery_time TEXT NOT NULL,
            schedule_status TEXT NOT NULL,
            reason TEXT NOT NULL,
            recorded_at TEXT NOT NULL
        )
    """)
    op.execute("""
        CREATE TABLE IF NOT EXISTS kot_events (
            order_id TEXT PRIMARY KEY,
            fired_at TEXT NOT NULL,
            slot_key TEXT NOT NULL
        )
    """)

    # --- PostGIS Spatial Locations (SRID 4326 geography(Point, 4326)) ---
    op.execute("""
        CREATE TABLE IF NOT EXISTS spatial_locations (
            id TEXT PRIMARY KEY,
            entity_type TEXT NOT NULL CHECK (entity_type IN ('restaurant', 'rider', 'delivery_point', 'campus_gate')),
            name TEXT NOT NULL,
            latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= -90.0 AND latitude <= 90.0),
            longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= -180.0 AND longitude <= 180.0),
            location_geog geography(Point, 4326) GENERATED ALWAYS AS (
                ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography
            ) STORED,
            status TEXT NOT NULL DEFAULT 'active',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)

    # Relational & spatial indexes
    op.execute("CREATE INDEX IF NOT EXISTS idx_reviews_restaurant_id ON reviews(restaurant_id)")
    op.execute("CREATE INDEX IF NOT EXISTS idx_reviews_created_at_ts ON reviews(created_at_ts)")
    op.execute("CREATE INDEX IF NOT EXISTS idx_scheduled_orders_status ON scheduled_orders(schedule_status)")
    op.execute("CREATE INDEX IF NOT EXISTS idx_scheduled_orders_restaurant_id ON scheduled_orders(restaurant_id)")
    op.execute("CREATE INDEX IF NOT EXISTS idx_schedule_revisions_order_id ON schedule_revisions(order_id)")
    op.execute("CREATE INDEX IF NOT EXISTS idx_spatial_locations_geog ON spatial_locations USING GIST (location_geog)")
    op.execute("CREATE INDEX IF NOT EXISTS idx_spatial_locations_type_status ON spatial_locations(entity_type, status)")


def downgrade() -> None:
    for tbl in (
        "spatial_locations",
        "kot_events",
        "schedule_revisions",
        "scheduled_orders",
        "reviews",
        "order_telemetry",
        "provider_request_metadata",
        "environment_cache",
        "review_pulse_cache",
        "review_sentiment_cache",
        "food_intelligence_cache",
        "matrix_cache",
        "route_cache",
        "geocoding_cache",
    ):
        op.execute(f"DROP TABLE IF EXISTS {tbl} CASCADE")
