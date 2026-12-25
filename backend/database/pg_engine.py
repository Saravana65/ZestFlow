"""Asynchronous SQLAlchemy 2.x / asyncpg engine and session management.

Used when DATABASE_BACKEND=postgresql. Explicitly raises on misconfiguration or
connection failure — never silently falls back to SQLite.
"""
from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Optional

from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from database.postgres_config import DatabaseSettings, load_database_settings


class PostgresEngineManager:
    """Owns the lifecycle of the SQLAlchemy AsyncEngine and session factory."""

    def __init__(self, settings: Optional[DatabaseSettings] = None) -> None:
        self.settings = settings or load_database_settings()
        self._engine: Optional[AsyncEngine] = None
        self._session_factory: Optional[async_sessionmaker[AsyncSession]] = None

    @property
    def engine(self) -> AsyncEngine:
        if self._engine is None:
            if not self.settings.is_postgres:
                raise RuntimeError("PostgresEngineManager requires DATABASE_BACKEND=postgresql")
            self._engine = create_async_engine(
                self.settings.database_url,
                echo=self.settings.echo_sql,
                pool_size=self.settings.pool_size,
                max_overflow=self.settings.max_overflow,
                pool_timeout=self.settings.pool_timeout_seconds,
                pool_recycle=self.settings.pool_recycle_seconds,
                pool_pre_ping=True,
                connect_args={"timeout": self.settings.connect_timeout_seconds},
            )
            self._session_factory = async_sessionmaker(
                self._engine,
                class_=AsyncSession,
                expire_on_commit=False,
                autoflush=False,
            )
        return self._engine

    @property
    def session_factory(self) -> async_sessionmaker[AsyncSession]:
        _ = self.engine
        assert self._session_factory is not None
        return self._session_factory

    async def verify_connectivity(self) -> dict[str, str]:
        """Verify PostgreSQL connectivity and PostGIS availability."""
        async with self.engine.connect() as conn:
            ver = (await conn.execute(text("SELECT version()"))).scalar_one()
            db_name = (await conn.execute(text("SELECT current_database()"))).scalar_one()
            result = {"database": str(db_name), "version": str(ver)}
            if self.settings.postgis_enabled:
                postgis_ver = (
                    await conn.execute(text("SELECT PostGIS_Full_Version()"))
                ).scalar_one()
                result["postgis_version"] = str(postgis_ver)
            return result

    async def get_session(self) -> AsyncIterator[AsyncSession]:
        """Yield a scoped AsyncSession with automatic rollback on exception."""
        async with self.session_factory() as session:
            try:
                yield session
            except Exception:
                await session.rollback()
                raise

    async def dispose(self) -> None:
        """Gracefully dispose the connection pool and release all sockets."""
        if self._engine is not None:
            await self._engine.dispose()
            self._engine = None
            self._session_factory = None
