from __future__ import annotations

import math

import pytest

from database.postgres_config import load_database_settings
from database.spatial_repository import (
    SRID_WGS84,
    build_nearest_query,
    build_within_radius_query,
    make_radius_params,
    validate_lon_lat,
)
from scripts.migrate_sqlite_to_postgres import main as migrate_main


def test_default_database_settings_sqlite(monkeypatch):
    monkeypatch.delenv("DATABASE_BACKEND", raising=False)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    cfg = load_database_settings()
    assert cfg.backend == "sqlite"
    assert cfg.is_postgres is False
    assert cfg.postgis_enabled is False


def test_postgres_requires_explicit_database_url(monkeypatch):
    monkeypatch.setenv("DATABASE_BACKEND", "postgresql")
    monkeypatch.delenv("DATABASE_URL", raising=False)
    with pytest.raises(ValueError, match="DATABASE_URL must be explicitly set"):
        load_database_settings()


def test_postgres_settings_valid(monkeypatch):
    monkeypatch.setenv("DATABASE_BACKEND", "postgresql")
    monkeypatch.setenv("DATABASE_URL", "postgresql+asyncpg://zestflow:pass@127.0.0.1:5433/zestflow3")
    cfg = load_database_settings()
    assert cfg.is_postgres is True
    assert cfg.postgis_enabled is True
    assert cfg.pool_size >= 1


def test_invalid_database_backend_rejected(monkeypatch):
    monkeypatch.setenv("DATABASE_BACKEND", "mysql")
    with pytest.raises(ValueError, match="Unsupported DATABASE_BACKEND"):
        load_database_settings()


def test_spatial_coordinate_validation():
    assert validate_lon_lat(78.6272, 17.5165) == (78.6272, 17.5165)
    with pytest.raises(ValueError):
        validate_lon_lat(181.0, 17.5)
    with pytest.raises(ValueError):
        validate_lon_lat(78.6, 91.0)
    with pytest.raises(ValueError):
        validate_lon_lat(math.nan, 17.5)
    with pytest.raises(ValueError):
        validate_lon_lat(78.6, math.inf)


def test_spatial_queries_use_lon_lat_order_and_srid_4326():
    q_radius = build_within_radius_query("restaurants")
    assert f"ST_SetSRID(ST_MakePoint(:lon, :lat), {SRID_WGS84})::geography" in q_radius
    assert "ST_DWithin" in q_radius
    assert "ST_Distance" in q_radius

    q_nearest = build_nearest_query("riders")
    assert "<->" in q_nearest
    assert f"ST_SetSRID(ST_MakePoint(:lon, :lat), {SRID_WGS84})::geography" in q_nearest

    params = make_radius_params(78.6272, 17.5165, 500.0, limit=10)
    assert params == {"lon": 78.6272, "lat": 17.5165, "radius_meters": 500.0, "limit": 10}


def test_migration_script_dry_run_succeeds():
    assert migrate_main(["--dry-run"]) == 0
