"""Reusable PostGIS coordinate validation and parameterized spatial queries.

All geographic points use WGS84 (SRID 4326) with longitude as X and latitude as Y:
    ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography

Distances returned by ST_Distance / ST_DWithin on geography(Point, 4326) are in meters.
These proximity queries represent straight-line (geodesic) distance and do NOT replace
OSRM, A*, Dijkstra, or GBFS road-network routing.
"""
from __future__ import annotations

import math
from typing import Any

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
