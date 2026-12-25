"""Reusable PostGIS coordinate validation and parameterized spatial queries.

All geographic points use WGS84 (SRID 4326) with longitude as X and latitude as Y:
    ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography

Distances returned by ST_Distance / ST_DWithin on geography(Point, 4326) are in meters.
These proximity queries represent straight-line (geodesic) distance and do NOT replace
OSRM, A*, Dijkstra, or GBFS road-network routing.
"""
from __future__ import annotations

import math
from typing import Any, Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

SRID_WGS84 = 4326


def validate_lon_lat(lon: float, lat: float) -> tuple[float, float]:
    """Validate finite WGS84 longitude [-180, 180] and latitude [-90, 90]."""
    if not (math.isfinite(lon) and math.isfinite(lat)):
        raise ValueError(f"Coordinates must be finite numbers: lon={lon!r}, lat={lat!r}")
    if not (-180.0 <= lon <= 180.0):
        raise ValueError(f"Longitude out of range [-180, 180]: {lon}")
    if not (-90.0 <= lat <= 90.0):
        raise ValueError(f"Latitude out of range [-90, 90]: {lat}")
    return float(lon), float(lat)


def build_within_radius_query(
    table_name: str,
    geom_column: str = "location_geog",
    id_column: str = "id",
) -> str:
    """Return parameterized SQL for ST_DWithin radius search (distance in meters)."""
    return (
        f"SELECT {id_column}, "
        f"ST_Distance({geom_column}, ST_SetSRID(ST_MakePoint(:lon, :lat), {SRID_WGS84})::geography) AS distance_meters "
        f"FROM {table_name} "
        f"WHERE {geom_column} IS NOT NULL "
        f"AND ST_DWithin({geom_column}, ST_SetSRID(ST_MakePoint(:lon, :lat), {SRID_WGS84})::geography, :radius_meters) "
        f"ORDER BY distance_meters ASC "
        f"LIMIT :limit"
    )


def build_nearest_query(
    table_name: str,
    geom_column: str = "location_geog",
    id_column: str = "id",
) -> str:
    """Return parameterized SQL for index-assisted nearest-neighbor search (meters)."""
    return (
        f"SELECT {id_column}, "
        f"ST_Distance({geom_column}, ST_SetSRID(ST_MakePoint(:lon, :lat), {SRID_WGS84})::geography) AS distance_meters "
        f"FROM {table_name} "
        f"WHERE {geom_column} IS NOT NULL "
        f"ORDER BY {geom_column} <-> ST_SetSRID(ST_MakePoint(:lon, :lat), {SRID_WGS84})::geography "
        f"LIMIT :limit"
    )


def make_radius_params(lon: float, lat: float, radius_meters: float, limit: int = 20) -> dict[str, Any]:
    """Validate and pack parameters for build_within_radius_query."""
    v_lon, v_lat = validate_lon_lat(lon, lat)
    if not math.isfinite(radius_meters) or radius_meters <= 0:
        raise ValueError(f"radius_meters must be finite and positive: {radius_meters!r}")
    if limit <= 0:
        raise ValueError(f"limit must be positive: {limit!r}")
    return {"lon": v_lon, "lat": v_lat, "radius_meters": float(radius_meters), "limit": int(limit)}


class PostGISSpatialRepository:
    """Async repository for WGS84 (SRID 4326) spatial_locations queries."""

    def __init__(self, table_name: str = "spatial_locations") -> None:
        self.table_name = table_name

    async def upsert_location(
        self,
        session: AsyncSession,
        *,
        location_id: str,
        entity_type: str,
        name: str,
        lon: float,
        lat: float,
        status: str = "active",
    ) -> None:
        v_lon, v_lat = validate_lon_lat(lon, lat)
        sql = text(
            f"""
            INSERT INTO {self.table_name} (id, entity_type, name, latitude, longitude, status)
            VALUES (:id, :entity_type, :name, :lat, :lon, :status)
            ON CONFLICT (id) DO UPDATE SET
                entity_type = EXCLUDED.entity_type,
                name = EXCLUDED.name,
                latitude = EXCLUDED.latitude,
                longitude = EXCLUDED.longitude,
                status = EXCLUDED.status
            """
        )
        await session.execute(
            sql,
            {
                "id": location_id,
                "entity_type": entity_type,
                "name": name,
                "lat": v_lat,
                "lon": v_lon,
                "status": status,
            },
        )

    async def find_within_radius(
        self,
        session: AsyncSession,
        *,
        lon: float,
        lat: float,
        radius_meters: float,
        entity_type: Optional[str] = None,
        status: Optional[str] = "active",
        limit: int = 20,
    ) -> list[dict[str, Any]]:
        params = make_radius_params(lon, lat, radius_meters, limit)
        filters = ["location_geog IS NOT NULL"]
        if entity_type is not None:
            filters.append("entity_type = :entity_type")
            params["entity_type"] = entity_type
        if status is not None:
            filters.append("status = :status")
            params["status"] = status
        where_clause = " AND ".join(filters)
        sql = text(
            f"""
            SELECT id, entity_type, name, latitude, longitude, status,
                   ST_Distance(location_geog, ST_SetSRID(ST_MakePoint(:lon, :lat), {SRID_WGS84})::geography) AS distance_meters
            FROM {self.table_name}
            WHERE {where_clause}
              AND ST_DWithin(location_geog, ST_SetSRID(ST_MakePoint(:lon, :lat), {SRID_WGS84})::geography, :radius_meters)
            ORDER BY distance_meters ASC
            LIMIT :limit
            """
        )
        rows = (await session.execute(sql, params)).mappings().all()
        return [dict(r) for r in rows]

    async def find_nearest(
        self,
        session: AsyncSession,
        *,
        lon: float,
        lat: float,
        entity_type: Optional[str] = None,
        status: Optional[str] = "active",
        limit: int = 5,
    ) -> list[dict[str, Any]]:
        v_lon, v_lat = validate_lon_lat(lon, lat)
        if limit <= 0:
            raise ValueError(f"limit must be positive: {limit!r}")
        params: dict[str, Any] = {"lon": v_lon, "lat": v_lat, "limit": int(limit)}
        filters = ["location_geog IS NOT NULL"]
        if entity_type is not None:
            filters.append("entity_type = :entity_type")
            params["entity_type"] = entity_type
        if status is not None:
            filters.append("status = :status")
            params["status"] = status
        where_clause = " AND ".join(filters)
        sql = text(
            f"""
            SELECT id, entity_type, name, latitude, longitude, status,
                   ST_Distance(location_geog, ST_SetSRID(ST_MakePoint(:lon, :lat), {SRID_WGS84})::geography) AS distance_meters
            FROM {self.table_name}
            WHERE {where_clause}
            ORDER BY location_geog <-> ST_SetSRID(ST_MakePoint(:lon, :lat), {SRID_WGS84})::geography
            LIMIT :limit
            """
        )
        rows = (await session.execute(sql, params)).mappings().all()
        return [dict(r) for r in rows]
