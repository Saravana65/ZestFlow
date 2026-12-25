"""SQLAlchemy 2.x ORM models for ZestFlow 3.0 PostgreSQL + PostGIS schema.

Mirrors the 13 persisted tables across zestflow_cache.db (8), zestflow_reviews.db (2),
and zestflow_schedules.db (3), plus the PostGIS spatial_locations table.
"""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from geoalchemy2 import Geography
from sqlalchemy import (
    CheckConstraint,
    Computed,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Text,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class GeocodingCache(Base):
    __tablename__ = "geocoding_cache"
    cache_key: Mapped[str] = mapped_column(Text, primary_key=True)
    normalized_query: Mapped[str] = mapped_column(Text, nullable=False)
    payload_json: Mapped[str] = mapped_column(Text, nullable=False)
    provider_name: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[float] = mapped_column(Float, nullable=False)
    expires_at: Mapped[float] = mapped_column(Float, nullable=False)


class RouteCache(Base):
    __tablename__ = "route_cache"
    cache_key: Mapped[str] = mapped_column(Text, primary_key=True)
    normalized_query: Mapped[str] = mapped_column(Text, nullable=False)
    payload_json: Mapped[str] = mapped_column(Text, nullable=False)
    provider_name: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[float] = mapped_column(Float, nullable=False)
    expires_at: Mapped[float] = mapped_column(Float, nullable=False)


class MatrixCache(Base):
    __tablename__ = "matrix_cache"
    cache_key: Mapped[str] = mapped_column(Text, primary_key=True)
    normalized_query: Mapped[str] = mapped_column(Text, nullable=False)
    payload_json: Mapped[str] = mapped_column(Text, nullable=False)
    provider_name: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[float] = mapped_column(Float, nullable=False)
    expires_at: Mapped[float] = mapped_column(Float, nullable=False)


class FoodIntelligenceCache(Base):
    __tablename__ = "food_intelligence_cache"
    cache_key: Mapped[str] = mapped_column(Text, primary_key=True)
    restaurant_branch: Mapped[str] = mapped_column(Text, nullable=False)
    normalized_dish: Mapped[str] = mapped_column(Text, nullable=False)
    location: Mapped[str] = mapped_column(Text, nullable=False)
    model_id: Mapped[str] = mapped_column(Text, nullable=False)
    prompt_version: Mapped[str] = mapped_column(Text, nullable=False)
    schema_version: Mapped[str] = mapped_column(Text, nullable=False)
    payload_json: Mapped[str] = mapped_column(Text, nullable=False)
    data_source: Mapped[str] = mapped_column(Text, nullable=False)
    is_estimate: Mapped[int] = mapped_column(Integer, nullable=False)
    confidence: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[float] = mapped_column(Float, nullable=False)
    expires_at: Mapped[float] = mapped_column(Float, nullable=False)


class ReviewSentimentCache(Base):
    __tablename__ = "review_sentiment_cache"
    cache_key: Mapped[str] = mapped_column(Text, primary_key=True)
    model_id: Mapped[str] = mapped_column(Text, nullable=False)
    payload_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[float] = mapped_column(Float, nullable=False)
    expires_at: Mapped[float] = mapped_column(Float, nullable=False)


class ReviewPulseCache(Base):
    __tablename__ = "review_pulse_cache"
    cache_key: Mapped[str] = mapped_column(Text, primary_key=True)
    restaurant_branch_id: Mapped[str] = mapped_column(Text, nullable=False)
    payload_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[float] = mapped_column(Float, nullable=False)
    expires_at: Mapped[float] = mapped_column(Float, nullable=False)


class EnvironmentCache(Base):
    __tablename__ = "environment_cache"
    cache_key: Mapped[str] = mapped_column(Text, primary_key=True)
    provider: Mapped[str] = mapped_column(Text, nullable=False)
    payload_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[float] = mapped_column(Float, nullable=False)
    expires_at: Mapped[float] = mapped_column(Float, nullable=False)


class ProviderRequestMetadata(Base):
    __tablename__ = "provider_request_metadata"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    provider_name: Mapped[str] = mapped_column(Text, nullable=False)
    endpoint: Mapped[str] = mapped_column(Text, nullable=False)
    cache_key: Mapped[str] = mapped_column(Text, nullable=False)
    status_code: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    cache_status: Mapped[str] = mapped_column(Text, nullable=False)
    latency_ms: Mapped[float] = mapped_column(Float, nullable=False)
    created_at: Mapped[float] = mapped_column(Float, nullable=False)


class OrderTelemetry(Base):
    __tablename__ = "order_telemetry"
    order_id: Mapped[str] = mapped_column(Text, primary_key=True)
    restaurant_id: Mapped[str] = mapped_column(Text, nullable=False)
    restaurant_name: Mapped[str] = mapped_column(Text, nullable=False)
    food_item: Mapped[str] = mapped_column(Text, nullable=False)
    estimated_kpt_mins: Mapped[float] = mapped_column(Float, nullable=False)
    actual_kpt_mins: Mapped[float] = mapped_column(Float, nullable=False)
    kitchen_delay_mins: Mapped[float] = mapped_column(Float, nullable=False)
    estimated_delivery_mins: Mapped[float] = mapped_column(Float, nullable=False)
    actual_delivery_mins: Mapped[float] = mapped_column(Float, nullable=False)
    freshness_violated: Mapped[int] = mapped_column(Integer, nullable=False)
    pooling_delay_mins: Mapped[float] = mapped_column(Float, nullable=False)
    was_pooled: Mapped[int] = mapped_column(Integer, nullable=False)
    scheduled_on_time: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    sim_hour_ist: Mapped[int] = mapped_column(Integer, nullable=False)
    completed_at: Mapped[str] = mapped_column(Text, nullable=False)


class Review(Base):
    __tablename__ = "reviews"
    review_id: Mapped[str] = mapped_column(Text, primary_key=True)
    restaurant_id: Mapped[str] = mapped_column(Text, nullable=False, index=True)
    restaurant_name: Mapped[str] = mapped_column(Text, nullable=False)
    restaurant_branch_id: Mapped[str] = mapped_column(Text, nullable=False)
    food_item: Mapped[str] = mapped_column(Text, nullable=False)
    normalized_food_item: Mapped[str] = mapped_column(Text, nullable=False)
    order_id: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    content_hash: Mapped[str] = mapped_column(Text, nullable=False)
    rating: Mapped[float] = mapped_column(Float, nullable=False)
    review_text: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    created_at_ts: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    retrieved_at: Mapped[str] = mapped_column(Text, nullable=False)
    source_type: Mapped[str] = mapped_column(Text, nullable=False)
    source_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    verified_order: Mapped[int] = mapped_column(Integer, nullable=False)
    verification_status: Mapped[str] = mapped_column(Text, nullable=False)
    is_demo: Mapped[int] = mapped_column(Integer, nullable=False)
    sentiment_score: Mapped[float] = mapped_column(Float, nullable=False)
    aspect_tags_json: Mapped[str] = mapped_column(Text, nullable=False)
    menu_item_id: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    review_scope: Mapped[str] = mapped_column(Text, nullable=False, server_default="FOOD_ITEM")
    customer_session_id: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reviewer_display_name: Mapped[str] = mapped_column(
        Text, nullable=False, server_default="Verified Campus Diner"
    )
    quality_tags_json: Mapped[str] = mapped_column(Text, nullable=False, server_default="[]")
    updated_at: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    structured_ratings_json: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    order_uid: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class ScheduledOrder(Base):
    __tablename__ = "scheduled_orders"
    order_id: Mapped[str] = mapped_column(Text, primary_key=True)
    restaurant_id: Mapped[str] = mapped_column(Text, nullable=False, index=True)
    restaurant_name: Mapped[str] = mapped_column(Text, nullable=False)
    restaurant_branch_id: Mapped[str] = mapped_column(Text, nullable=False)
    food_item: Mapped[str] = mapped_column(Text, nullable=False)
    location: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    target_time: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    kot_trigger_time: Mapped[str] = mapped_column(Text, nullable=False)
    planned_rider_dispatch_time: Mapped[str] = mapped_column(Text, nullable=False)
    predicted_delivery_time: Mapped[str] = mapped_column(Text, nullable=False)
    freshness_deadline: Mapped[str] = mapped_column(Text, nullable=False)
    kitchen_slot_key: Mapped[str] = mapped_column(Text, nullable=False)
    delivery_slot_key: Mapped[str] = mapped_column(Text, nullable=False)
    planned_pool_id: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    assigned_rider_id: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    kot_fired: Mapped[int] = mapped_column(Integer, nullable=False)
    schedule_status: Mapped[str] = mapped_column(Text, nullable=False, index=True)
    revision: Mapped[int] = mapped_column(Integer, nullable=False)
    payload_json: Mapped[str] = mapped_column(Text, nullable=False)


class ScheduleRevision(Base):
    __tablename__ = "schedule_revisions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_id: Mapped[str] = mapped_column(
        Text, ForeignKey("scheduled_orders.order_id", ondelete="CASCADE"), nullable=False, index=True
    )
    revision: Mapped[int] = mapped_column(Integer, nullable=False)
    kot_trigger_time: Mapped[str] = mapped_column(Text, nullable=False)
    predicted_delivery_time: Mapped[str] = mapped_column(Text, nullable=False)
    schedule_status: Mapped[str] = mapped_column(Text, nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    recorded_at: Mapped[str] = mapped_column(Text, nullable=False)


class KotEvent(Base):
    __tablename__ = "kot_events"
    order_id: Mapped[str] = mapped_column(Text, primary_key=True)
    fired_at: Mapped[str] = mapped_column(Text, nullable=False)
    slot_key: Mapped[str] = mapped_column(Text, nullable=False)


class SpatialLocation(Base):
    __tablename__ = "spatial_locations"
    __table_args__ = (
        CheckConstraint(
            "entity_type IN ('restaurant', 'rider', 'delivery_point', 'campus_gate')",
            name="ck_spatial_entity_type",
        ),
        CheckConstraint("latitude >= -90.0 AND latitude <= 90.0", name="ck_spatial_lat"),
        CheckConstraint("longitude >= -180.0 AND longitude <= 180.0", name="ck_spatial_lon"),
        Index("idx_spatial_locations_geog", "location_geog", postgresql_using="gist"),
        Index("idx_spatial_locations_type_status", "entity_type", "status"),
    )

    id: Mapped[str] = mapped_column(Text, primary_key=True)
    entity_type: Mapped[str] = mapped_column(Text, nullable=False)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    location_geog: Mapped[object] = mapped_column(
        Geography(geometry_type="POINT", srid=4326),
        Computed("ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography", persisted=True),
    )
    status: Mapped[str] = mapped_column(Text, nullable=False, server_default="active")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
