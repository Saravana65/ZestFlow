from __future__ import annotations

import asyncio
import json
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Awaitable, Callable, Optional, TypeVar

import aiosqlite

T = TypeVar("T")

CACHE_TABLES: dict[str, str] = {
    "geocoding": "geocoding_cache",
    "route": "route_cache",
    "matrix": "matrix_cache",
}


@dataclass
class CacheStats:
    hits: int = 0
    misses: int = 0
    expirations: int = 0
    deduplicated: int = 0


class SQLiteCacheManager:
    """Asynchronous SQLite cache backed by aiosqlite with TTL, stats, and request coalescing."""

    def __init__(
        self,
        db_path: Path,
        geocoding_ttl_seconds: int = 2_592_000,
        route_ttl_seconds: int = 86_400,
        matrix_ttl_seconds: int = 86_400,
        food_intelligence_ttl_seconds: int = 86_400,
        review_ttl_seconds: int = 300,
    ) -> None:
        self.db_path = Path(db_path)
        self.ttls: dict[str, int] = {
            "geocoding": geocoding_ttl_seconds,
            "route": route_ttl_seconds,
            "matrix": matrix_ttl_seconds,
            "food_intelligence": food_intelligence_ttl_seconds,
            "review": review_ttl_seconds,
        }
        self._conn: Optional[aiosqlite.Connection] = None
        self._db_lock = asyncio.Lock()
        self._inflight_lock = asyncio.Lock()
        self._inflight: dict[str, asyncio.Future[Any]] = {}
        self.stats = CacheStats()

    async def initialize(self) -> None:
        async with self._db_lock:
            if self._conn is not None:
                return
            self.db_path.parent.mkdir(parents=True, exist_ok=True)
            self._conn = await aiosqlite.connect(self.db_path, timeout=15.0)
            await self._conn.execute("PRAGMA busy_timeout=5000;")
            await self._conn.execute("PRAGMA journal_mode=WAL;")
            await self._conn.execute("PRAGMA synchronous=NORMAL;")

            for table in CACHE_TABLES.values():
                await self._conn.execute(
                    f"""
                    CREATE TABLE IF NOT EXISTS {table} (
                        cache_key TEXT PRIMARY KEY,
                        normalized_query TEXT NOT NULL,
                        payload_json TEXT NOT NULL,
                        provider_name TEXT NOT NULL,
                        created_at REAL NOT NULL,
                        expires_at REAL NOT NULL
                    )
                    """
                )
                await self._conn.execute(
                    f"CREATE INDEX IF NOT EXISTS idx_{table}_expires ON {table}(expires_at)"
                )

            await self._conn.execute(
                """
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
                    created_at REAL NOT NULL,
                    expires_at REAL NOT NULL
                )
                """
            )
            await self._conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_food_intel_expires ON food_intelligence_cache(expires_at)"
            )

            await self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS review_pulse_cache (
                    cache_key TEXT PRIMARY KEY,
                    restaurant_branch_id TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at REAL NOT NULL,
                    expires_at REAL NOT NULL
                )
                """
            )
            await self._conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_review_pulse_branch ON review_pulse_cache(restaurant_branch_id)"
            )

            await self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS review_sentiment_cache (
                    cache_key TEXT PRIMARY KEY,
                    model_id TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at REAL NOT NULL,
                    expires_at REAL NOT NULL
                )
                """
            )

            await self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS environment_cache (
                    cache_key TEXT PRIMARY KEY,
                    provider TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at REAL NOT NULL,
                    expires_at REAL NOT NULL
                )
                """
            )
            await self._conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_env_cache_expires ON environment_cache(expires_at)"
            )

            await self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS provider_request_metadata (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    provider_name TEXT NOT NULL,
                    endpoint TEXT NOT NULL,
                    cache_key TEXT NOT NULL,
                    status_code INTEGER,
                    cache_status TEXT NOT NULL,
                    latency_ms REAL NOT NULL,
                    created_at REAL NOT NULL
                )
                """
            )
            await self._conn.commit()

    async def close(self) -> None:
        async with self._db_lock:
            if self._conn is not None:
                await self._conn.close()
                self._conn = None

    async def _ensure_initialized(self) -> aiosqlite.Connection:
        if self._conn is None:
            await self.initialize()
        assert self._conn is not None
        return self._conn

    async def _get(self, kind: str, cache_key: str) -> Optional[dict[str, Any]]:
        table = CACHE_TABLES[kind]
        conn = await self._ensure_initialized()
        now = time.time()
        async with self._db_lock:
            cursor = await conn.execute(
                f"""
                SELECT payload_json, expires_at
                FROM {table}
                WHERE cache_key = ?
                """,
                (cache_key,),
            )
            row = await cursor.fetchone()
            await cursor.close()

            if row is None:
                self.stats.misses += 1
                return None

            payload_json, expires_at = row
            if expires_at <= now:
                await conn.execute(f"DELETE FROM {table} WHERE cache_key = ?", (cache_key,))
                await conn.commit()
                self.stats.expirations += 1
                self.stats.misses += 1
                return None

            self.stats.hits += 1
            return json.loads(payload_json)

    async def _set(
        self,
        kind: str,
        cache_key: str,
        normalized_query: str,
        payload: dict[str, Any],
        provider_name: str,
        ttl_seconds: Optional[int] = None,
    ) -> None:
        table = CACHE_TABLES[kind]
        conn = await self._ensure_initialized()
        now = time.time()
        ttl = self.ttls[kind] if ttl_seconds is None else ttl_seconds
        expires_at = now + max(0, ttl)
        serialized = json.dumps(payload)

        async with self._db_lock:
            await conn.execute(
                f"""
                INSERT INTO {table} (
                    cache_key, normalized_query, payload_json, provider_name, created_at, expires_at
                ) VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(cache_key) DO UPDATE SET
                    normalized_query = excluded.normalized_query,
                    payload_json = excluded.payload_json,
                    provider_name = excluded.provider_name,
                    created_at = excluded.created_at,
                    expires_at = excluded.expires_at
                """,
                (cache_key, normalized_query, serialized, provider_name, now, expires_at),
            )
            await conn.commit()

    async def get_geocoding(self, cache_key: str) -> Optional[dict[str, Any]]:
        return await self._get("geocoding", cache_key)

    async def set_geocoding(
        self,
        cache_key: str,
        normalized_query: str,
        payload: dict[str, Any],
        provider_name: str = "nominatim",
        ttl_seconds: Optional[int] = None,
    ) -> None:
        await self._set("geocoding", cache_key, normalized_query, payload, provider_name, ttl_seconds)

    async def get_route(self, cache_key: str) -> Optional[dict[str, Any]]:
        return await self._get("route", cache_key)

    async def set_route(
        self,
        cache_key: str,
        normalized_query: str,
        payload: dict[str, Any],
        provider_name: str = "osrm",
        ttl_seconds: Optional[int] = None,
    ) -> None:
        await self._set("route", cache_key, normalized_query, payload, provider_name, ttl_seconds)

    async def get_matrix(self, cache_key: str) -> Optional[dict[str, Any]]:
        return await self._get("matrix", cache_key)

    async def set_matrix(
        self,
        cache_key: str,
        normalized_query: str,
        payload: dict[str, Any],
        provider_name: str = "osrm_table",
        ttl_seconds: Optional[int] = None,
    ) -> None:
        await self._set("matrix", cache_key, normalized_query, payload, provider_name, ttl_seconds)

    @staticmethod
    def build_food_intelligence_key(
        restaurant_branch: str,
        dish_name: str,
        location: str,
        model_id: str,
        prompt_version: str,
        schema_version: str,
    ) -> str:
        norm = lambda s: " ".join((s or "").strip().lower().split())
        return "|".join(
            [
                norm(restaurant_branch),
                norm(dish_name),
                norm(location),
                norm(model_id),
                norm(prompt_version),
                norm(schema_version),
            ]
        )

    async def get_food_intelligence(
        self, cache_key: str, expected_schema_version: str
    ) -> Optional[dict[str, Any]]:
        conn = await self._ensure_initialized()
        now = time.time()
        async with self._db_lock:
            cursor = await conn.execute(
                """
                SELECT payload_json, schema_version, expires_at
                FROM food_intelligence_cache
                WHERE cache_key = ?
                """,
                (cache_key,),
            )
            row = await cursor.fetchone()
            await cursor.close()

            if row is None:
                self.stats.misses += 1
                return None

            payload_json, schema_version, expires_at = row
            if schema_version != expected_schema_version or expires_at <= now:
                await conn.execute(
                    "DELETE FROM food_intelligence_cache WHERE cache_key = ?",
                    (cache_key,),
                )
                await conn.commit()
                self.stats.expirations += 1
                self.stats.misses += 1
                return None

            self.stats.hits += 1
            return json.loads(payload_json)

    async def set_food_intelligence(
        self,
        cache_key: str,
        restaurant_branch: str,
        normalized_dish: str,
        location: str,
        model_id: str,
        prompt_version: str,
        schema_version: str,
        payload: dict[str, Any],
        data_source: str,
        is_estimate: bool,
        confidence: str,
        ttl_seconds: Optional[int] = None,
    ) -> None:
        conn = await self._ensure_initialized()
        now = time.time()
        ttl = self.ttls["food_intelligence"] if ttl_seconds is None else ttl_seconds
        expires_at = now + max(0, ttl)
        serialized = json.dumps(payload)

        async with self._db_lock:
            await conn.execute(
                """
                INSERT INTO food_intelligence_cache (
                    cache_key, restaurant_branch, normalized_dish, location,
                    model_id, prompt_version, schema_version, payload_json,
                    data_source, is_estimate, confidence, created_at, expires_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(cache_key) DO UPDATE SET
                    payload_json = excluded.payload_json,
                    data_source = excluded.data_source,
                    is_estimate = excluded.is_estimate,
                    confidence = excluded.confidence,
                    created_at = excluded.created_at,
                    expires_at = excluded.expires_at
                """,
                (
                    cache_key,
                    restaurant_branch,
                    normalized_dish,
                    location,
                    model_id,
                    prompt_version,
                    schema_version,
                    serialized,
                    data_source,
                    1 if is_estimate else 0,
                    confidence,
                    now,
                    expires_at,
                ),
            )
            await conn.commit()

    async def record_provider_request(
        self,
        provider_name: str,
        endpoint: str,
        cache_key: str,
        status_code: Optional[int],
        cache_status: str,
        latency_ms: float,
    ) -> None:
        conn = await self._ensure_initialized()
        async with self._db_lock:
            await conn.execute(
                """
                INSERT INTO provider_request_metadata (
                    provider_name, endpoint, cache_key, status_code, cache_status, latency_ms, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    provider_name,
                    endpoint,
                    cache_key,
                    status_code,
                    cache_status,
                    round(latency_ms, 2),
                    time.time(),
                ),
            )
            await conn.commit()

    async def coalesce(
        self, dedup_key: str, coro_factory: Callable[[], Awaitable[T]]
    ) -> T:
        """Prevent duplicate concurrent external requests for the same key."""
        loop = asyncio.get_running_loop()
        async with self._inflight_lock:
            existing = self._inflight.get(dedup_key)
            if existing is not None:
                self.stats.deduplicated += 1
                is_owner = False
                future = existing
            else:
                future = loop.create_future()
                self._inflight[dedup_key] = future
                is_owner = True

        if not is_owner:
            return await asyncio.shield(future)

        try:
            result = await coro_factory()
            if not future.done():
                future.set_result(result)
            return result
        except BaseException as exc:
            if not future.done():
                future.set_exception(exc)
                # Mark retrieved on owner path so single-caller errors don't emit GC warnings
                future.exception()
            raise
        finally:
            async with self._inflight_lock:
                self._inflight.pop(dedup_key, None)

    async def get_review_pulse(self, cache_key: str) -> Optional[dict[str, Any]]:
        conn = await self._ensure_initialized()
        now = time.time()
        async with self._db_lock:
            cursor = await conn.execute(
                "SELECT payload_json, expires_at FROM review_pulse_cache WHERE cache_key = ?",
                (cache_key,),
            )
            row = await cursor.fetchone()
            await cursor.close()
            if row is None:
                self.stats.misses += 1
                return None
            payload_json, expires_at = row
            if expires_at <= now:
                await conn.execute("DELETE FROM review_pulse_cache WHERE cache_key = ?", (cache_key,))
                await conn.commit()
                self.stats.expirations += 1
                self.stats.misses += 1
                return None
            self.stats.hits += 1
            return json.loads(payload_json)

    async def set_review_pulse(
        self,
        cache_key: str,
        restaurant_branch_id: str,
        payload: dict[str, Any],
        ttl_seconds: Optional[int] = None,
    ) -> None:
        conn = await self._ensure_initialized()
        now = time.time()
        ttl = self.ttls["review"] if ttl_seconds is None else ttl_seconds
        expires_at = now + max(0, ttl)
        serialized = json.dumps(payload)
        async with self._db_lock:
            await conn.execute(
                """
                INSERT INTO review_pulse_cache (
                    cache_key, restaurant_branch_id, payload_json, created_at, expires_at
                ) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(cache_key) DO UPDATE SET
                    restaurant_branch_id = excluded.restaurant_branch_id,
                    payload_json = excluded.payload_json,
                    created_at = excluded.created_at,
                    expires_at = excluded.expires_at
                """,
                (cache_key, restaurant_branch_id, serialized, now, expires_at),
            )
            await conn.commit()

    async def invalidate_review_pulse(self, restaurant_branch_id: str) -> int:
        conn = await self._ensure_initialized()
        async with self._db_lock:
            cursor = await conn.execute(
                "DELETE FROM review_pulse_cache WHERE restaurant_branch_id = ?",
                (restaurant_branch_id,),
            )
            await conn.commit()
            return cursor.rowcount

    async def get_review_sentiment(self, cache_key: str) -> Optional[dict[str, Any]]:
        conn = await self._ensure_initialized()
        now = time.time()
        async with self._db_lock:
            cursor = await conn.execute(
                "SELECT payload_json, expires_at FROM review_sentiment_cache WHERE cache_key = ?",
                (cache_key,),
            )
            row = await cursor.fetchone()
            await cursor.close()
            if row is None:
                self.stats.misses += 1
                return None
            payload_json, expires_at = row
            if expires_at <= now:
                await conn.execute(
                    "DELETE FROM review_sentiment_cache WHERE cache_key = ?", (cache_key,)
                )
                await conn.commit()
                self.stats.expirations += 1
                self.stats.misses += 1
                return None
            self.stats.hits += 1
            return json.loads(payload_json)

    async def set_review_sentiment(
        self,
        cache_key: str,
        payload: dict[str, Any],
        model_id: str,
        ttl_seconds: int = 86_400,
    ) -> None:
        conn = await self._ensure_initialized()
        now = time.time()
        expires_at = now + max(0, ttl_seconds)
        async with self._db_lock:
            await conn.execute(
                """
                INSERT INTO review_sentiment_cache (
                    cache_key, model_id, payload_json, created_at, expires_at
                ) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(cache_key) DO UPDATE SET
                    model_id = excluded.model_id,
                    payload_json = excluded.payload_json,
                    created_at = excluded.created_at,
                    expires_at = excluded.expires_at
                """,
                (cache_key, model_id, json.dumps(payload), now, expires_at),
            )
            await conn.commit()

    async def get_environment(self, cache_key: str) -> Optional[dict[str, Any]]:
        conn = await self._ensure_initialized()
        now = time.time()
        async with self._db_lock:
            cursor = await conn.execute(
                "SELECT payload_json, expires_at FROM environment_cache WHERE cache_key = ?",
                (cache_key,),
            )
            row = await cursor.fetchone()
            await cursor.close()
            if row is None:
                self.stats.misses += 1
                return None
            payload_json, expires_at = row
            if expires_at <= now:
                await conn.execute("DELETE FROM environment_cache WHERE cache_key = ?", (cache_key,))
                await conn.commit()
                self.stats.expirations += 1
                self.stats.misses += 1
                return None
            self.stats.hits += 1
            return json.loads(payload_json)

    async def set_environment(
        self,
        cache_key: str,
        provider: str,
        payload: dict[str, Any],
        ttl_seconds: int = 120,
    ) -> None:
        conn = await self._ensure_initialized()
        now = time.time()
        expires_at = now + max(0, ttl_seconds)
        async with self._db_lock:
            await conn.execute(
                """
                INSERT INTO environment_cache (
                    cache_key, provider, payload_json, created_at, expires_at
                ) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(cache_key) DO UPDATE SET
                    provider = excluded.provider,
                    payload_json = excluded.payload_json,
                    created_at = excluded.created_at,
                    expires_at = excluded.expires_at
                """,
                (cache_key, provider, json.dumps(payload), now, expires_at),
            )
            await conn.commit()

    async def purge_expired(self) -> int:
        conn = await self._ensure_initialized()
        now = time.time()
        removed = 0
        async with self._db_lock:
            for table in list(CACHE_TABLES.values()) + [
                "food_intelligence_cache",
                "review_pulse_cache",
                "review_sentiment_cache",
                "environment_cache",
            ]:
                cursor = await conn.execute(
                    f"DELETE FROM {table} WHERE expires_at <= ?", (now,)
                )
                removed += cursor.rowcount
            await conn.commit()
        return removed

    async def get_stats(self) -> dict[str, Any]:
        conn = await self._ensure_initialized()
        counts: dict[str, int] = {}
        async with self._db_lock:
            for kind, table in CACHE_TABLES.items():
                cursor = await conn.execute(f"SELECT COUNT(*) FROM {table}")
                row = await cursor.fetchone()
                await cursor.close()
                counts[kind] = int(row[0]) if row else 0

            cursor = await conn.execute("SELECT COUNT(*) FROM food_intelligence_cache")
            ai_row = await cursor.fetchone()
            await cursor.close()
            ai_count = int(ai_row[0]) if ai_row else 0

            cursor = await conn.execute("SELECT COUNT(*) FROM provider_request_metadata")
            meta_row = await cursor.fetchone()
            await cursor.close()
            metadata_count = int(meta_row[0]) if meta_row else 0

        return {
            "hits": self.stats.hits,
            "misses": self.stats.misses,
            "expirations": self.stats.expirations,
            "deduplicated": self.stats.deduplicated,
            "entries": counts,
            "food_intelligence_entries": ai_count,
            "provider_requests_logged": metadata_count,
        }
