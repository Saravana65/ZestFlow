"""Centralized PostgreSQL/PostGIS configuration for ZestFlow 3.0 Phase 2.

Preserves explicit SQLite compatibility when DATABASE_BACKEND is 'sqlite' (default
for existing regression tests). Never silently falls back to SQLite when
DATABASE_BACKEND is explicitly set to 'postgresql'.
"""
from __future__ import annotations

import os
from dataclasses import dataclass


def _parse_bool(raw: str | None, default: bool) -> bool:
    if raw is None:
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


@dataclass(frozen=True)
class DatabaseSettings:
    backend: str
    database_url: str
    test_database_url: str
    pool_size: int
    max_overflow: int
    pool_timeout_seconds: float
    pool_recycle_seconds: int
    connect_timeout_seconds: float
    echo_sql: bool
    postgis_enabled: bool

    @property
    def is_postgres(self) -> bool:
        return self.backend == "postgresql"


def load_database_settings() -> DatabaseSettings:
    backend = os.getenv("DATABASE_BACKEND", "sqlite").strip().lower()
    if backend not in ("sqlite", "postgresql"):
        raise ValueError(f"Unsupported DATABASE_BACKEND={backend!r}; expected 'sqlite' or 'postgresql'")

    database_url = os.getenv("DATABASE_URL", "").strip()
    if backend == "postgresql" and not database_url:
        raise ValueError(
            "DATABASE_URL must be explicitly set when DATABASE_BACKEND=postgresql "
            "(silent fallback to SQLite is disabled)"
        )

    return DatabaseSettings(
        backend=backend,
        database_url=database_url,
        test_database_url=os.getenv("TEST_DATABASE_URL", "").strip(),
        pool_size=max(1, int(os.getenv("DB_POOL_SIZE", "5"))),
        max_overflow=max(0, int(os.getenv("DB_MAX_OVERFLOW", "10"))),
        pool_timeout_seconds=max(1.0, float(os.getenv("DB_POOL_TIMEOUT_SECONDS", "30"))),
        pool_recycle_seconds=max(60, int(os.getenv("DB_POOL_RECYCLE_SECONDS", "1800"))),
        connect_timeout_seconds=max(1.0, float(os.getenv("DB_CONNECT_TIMEOUT_SECONDS", "10"))),
        echo_sql=_parse_bool(os.getenv("DB_ECHO_SQL"), False),
        postgis_enabled=_parse_bool(os.getenv("POSTGIS_ENABLED"), backend == "postgresql"),
    )
