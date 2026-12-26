"""PostgreSQL-backed application repositories for ZestFlow 3.0.

Implements the same async contracts as SQLiteCacheManager, ReviewRepository,
and ScheduledOrderRepository using SQLAlchemy AsyncSession + asyncpg.
"""
from __future__ import annotations

import asyncio
import json
import time
from typing import Any, Awaitable, Callable, Optional, TypeVar

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from database.cache import CACHE_TABLES, CacheStats
from database.pg_engine import PostgresEngineManager
from database.review_repository import (
    DuplicateExternalReviewError,
    DuplicateOrderReviewError,
    _parse_iso_ts,
    compute_content_hash,
)
from models.reviews import (
    AspectSentiment,
    OrderTelemetryRecord,
    ReviewScope,
    ReviewSentimentFilter,
    ReviewSortOption,
    ReviewSourceType,
    StoredReviewRecord,
    StructuredRatings,
)
from models.scheduling import ScheduledOrderPlan

T = TypeVar("T")


class PostgresCacheManager:
    """Async PostgreSQL cache matching SQLiteCacheManager's public interface."""

    def __init__(
        self,
        engine_manager: PostgresEngineManager,
        geocoding_ttl_seconds: int = 2_592_000,
        route_ttl_seconds: int = 86_400,
        matrix_ttl_seconds: int = 86_400,
        food_intelligence_ttl_seconds: int = 86_400,
        review_ttl_seconds: int = 300,
    ) -> None:
        self.engine_manager = engine_manager
        self.ttls: dict[str, int] = {
            "geocoding": geocoding_ttl_seconds,
            "route": route_ttl_seconds,
            "matrix": matrix_ttl_seconds,
            "food_intelligence": food_intelligence_ttl_seconds,
            "review": review_ttl_seconds,
        }
        self._inflight_lock = asyncio.Lock()
        self._inflight: dict[str, asyncio.Future[Any]] = {}
        self.stats = CacheStats()

    async def initialize(self) -> None:
        await self.engine_manager.verify_connectivity()

    async def close(self) -> None:
        # Engine disposal is owned by PostgresEngineManager in FastAPI lifespan
        return None

    async def _get(self, kind: str, cache_key: str) -> Optional[dict[str, Any]]:
        table = CACHE_TABLES[kind]
        now = time.time()
        async with self.engine_manager.session_factory() as session:
            row = (
                await session.execute(
                    text(f"SELECT payload_json, expires_at FROM {table} WHERE cache_key = :k"),
                    {"k": cache_key},
                )
            ).first()
            if row is None:
                self.stats.misses += 1
                return None
            payload_json, expires_at = row
            if expires_at <= now:
                await session.execute(
                    text(f"DELETE FROM {table} WHERE cache_key = :k"), {"k": cache_key}
                )
                await session.commit()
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
        now = time.time()
        ttl = ttl_seconds if ttl_seconds is not None else self.ttls[kind]
        async with self.engine_manager.session_factory() as session:
            await session.execute(
                text(
                    f"""
                    INSERT INTO {table} (
                        cache_key, normalized_query, payload_json, provider_name, created_at, expires_at
                    ) VALUES (:k, :q, :p, :prov, :ca, :ea)
                    ON CONFLICT (cache_key) DO UPDATE SET
                        normalized_query = EXCLUDED.normalized_query,
                        payload_json = EXCLUDED.payload_json,
                        provider_name = EXCLUDED.provider_name,
                        created_at = EXCLUDED.created_at,
                        expires_at = EXCLUDED.expires_at
                    """
                ),
                {
                    "k": cache_key,
                    "q": normalized_query,
                    "p": json.dumps(payload),
                    "prov": provider_name,
                    "ca": now,
                    "ea": now + max(1, ttl),
                },
            )
            await session.commit()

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
        provider_name: str = "osrm",
        ttl_seconds: Optional[int] = None,
    ) -> None:
        await self._set("matrix", cache_key, normalized_query, payload, provider_name, ttl_seconds)

    async def get_food_intelligence(
        self, cache_key: str, expected_schema_version: Optional[str] = None
    ) -> Optional[dict[str, Any]]:
        now = time.time()
        async with self.engine_manager.session_factory() as session:
            row = (
                await session.execute(
                    text(
                        "SELECT payload_json, schema_version, expires_at "
                        "FROM food_intelligence_cache WHERE cache_key = :k"
                    ),
                    {"k": cache_key},
                )
            ).first()
            if row is None:
                self.stats.misses += 1
                return None
            payload_json, schema_ver, expires_at = row
            if expires_at <= now or (
                expected_schema_version is not None and schema_ver != expected_schema_version
            ):
                await session.execute(
                    text("DELETE FROM food_intelligence_cache WHERE cache_key = :k"),
                    {"k": cache_key},
                )
                await session.commit()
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
        now = time.time()
        ttl = ttl_seconds if ttl_seconds is not None else self.ttls["food_intelligence"]
        async with self.engine_manager.session_factory() as session:
            await session.execute(
                text(
                    """
                    INSERT INTO food_intelligence_cache (
                        cache_key, restaurant_branch, normalized_dish, location,
                        model_id, prompt_version, schema_version, payload_json,
                        data_source, is_estimate, confidence, created_at, expires_at
                    ) VALUES (:k, :rb, :nd, :loc, :m, :pv, :sv, :p, :ds, :est, :conf, :ca, :ea)
                    ON CONFLICT (cache_key) DO UPDATE SET
                        payload_json = EXCLUDED.payload_json,
                        data_source = EXCLUDED.data_source,
                        is_estimate = EXCLUDED.is_estimate,
                        confidence = EXCLUDED.confidence,
                        created_at = EXCLUDED.created_at,
                        expires_at = EXCLUDED.expires_at
                    """
                ),
                {
                    "k": cache_key,
                    "rb": restaurant_branch,
                    "nd": normalized_dish,
                    "loc": location,
                    "m": model_id,
                    "pv": prompt_version,
                    "sv": schema_version,
                    "p": json.dumps(payload),
                    "ds": data_source,
                    "est": 1 if is_estimate else 0,
                    "conf": confidence,
                    "ca": now,
                    "ea": now + max(1, ttl),
                },
            )
            await session.commit()

    async def record_provider_request(
        self,
        provider_name: str,
        endpoint: str,
        cache_key: str,
        status_code: Optional[int],
        cache_status: str,
        latency_ms: float,
    ) -> None:
        async with self.engine_manager.session_factory() as session:
            await session.execute(
                text(
                    """
                    INSERT INTO provider_request_metadata (
                        provider_name, endpoint, cache_key, status_code, cache_status, latency_ms, created_at
                    ) VALUES (:pn, :ep, :ck, :sc, :cs, :lm, :ca)
                    """
                ),
                {
                    "pn": provider_name,
                    "ep": endpoint,
                    "ck": cache_key,
                    "sc": status_code,
                    "cs": cache_status,
                    "lm": latency_ms,
                    "ca": time.time(),
                },
            )
            await session.commit()

    async def coalesce(self, inflight_key: str, producer: Callable[[], Awaitable[T]]) -> T:
        loop = asyncio.get_running_loop()
        async with self._inflight_lock:
            existing = self._inflight.get(inflight_key)
            if existing is not None:
                self.stats.deduplicated += 1
                owner = False
            else:
                existing = loop.create_future()
                self._inflight[inflight_key] = existing
                owner = True

        if not owner:
            return await existing

        try:
            result = await producer()
            if not existing.done():
                existing.set_result(result)
            return result
        except BaseException as exc:
            if not existing.done():
                existing.set_exception(exc)
            raise
        finally:
            async with self._inflight_lock:
                if self._inflight.get(inflight_key) is existing:
                    self._inflight.pop(inflight_key, None)

    async def get_review_pulse(self, cache_key: str) -> Optional[dict[str, Any]]:
        now = time.time()
        async with self.engine_manager.session_factory() as session:
            row = (
                await session.execute(
                    text("SELECT payload_json, expires_at FROM review_pulse_cache WHERE cache_key = :k"),
                    {"k": cache_key},
                )
            ).first()
            if row is None:
                self.stats.misses += 1
                return None
            payload_json, expires_at = row
            if expires_at <= now:
                await session.execute(
                    text("DELETE FROM review_pulse_cache WHERE cache_key = :k"), {"k": cache_key}
                )
                await session.commit()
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
        now = time.time()
        ttl = ttl_seconds if ttl_seconds is not None else self.ttls["review"]
        async with self.engine_manager.session_factory() as session:
            await session.execute(
                text(
                    """
                    INSERT INTO review_pulse_cache (
                        cache_key, restaurant_branch_id, payload_json, created_at, expires_at
                    ) VALUES (:k, :rb, :p, :ca, :ea)
                    ON CONFLICT (cache_key) DO UPDATE SET
                        payload_json = EXCLUDED.payload_json,
                        created_at = EXCLUDED.created_at,
                        expires_at = EXCLUDED.expires_at
                    """
                ),
                {"k": cache_key, "rb": restaurant_branch_id, "p": json.dumps(payload), "ca": now, "ea": now + max(1, ttl)},
            )
            await session.commit()

    async def invalidate_review_pulse(self, restaurant_branch_id: str) -> int:
        async with self.engine_manager.session_factory() as session:
            res = await session.execute(
                text("DELETE FROM review_pulse_cache WHERE restaurant_branch_id = :rb"),
                {"rb": restaurant_branch_id},
            )
            await session.commit()
            return int(res.rowcount or 0)

    async def get_review_sentiment(self, cache_key: str) -> Optional[dict[str, Any]]:
        now = time.time()
        async with self.engine_manager.session_factory() as session:
            row = (
                await session.execute(
                    text("SELECT payload_json, expires_at FROM review_sentiment_cache WHERE cache_key = :k"),
                    {"k": cache_key},
                )
            ).first()
            if row is None:
                self.stats.misses += 1
                return None
            payload_json, expires_at = row
            if expires_at <= now:
                await session.execute(
                    text("DELETE FROM review_sentiment_cache WHERE cache_key = :k"), {"k": cache_key}
                )
                await session.commit()
                self.stats.expirations += 1
                self.stats.misses += 1
                return None
            self.stats.hits += 1
            return json.loads(payload_json)

    async def set_review_sentiment(
        self,
        cache_key: str,
        model_id: str,
        payload: dict[str, Any],
        ttl_seconds: Optional[int] = None,
    ) -> None:
        now = time.time()
        ttl = ttl_seconds if ttl_seconds is not None else self.ttls["review"]
        async with self.engine_manager.session_factory() as session:
            await session.execute(
                text(
                    """
                    INSERT INTO review_sentiment_cache (
                        cache_key, model_id, payload_json, created_at, expires_at
                    ) VALUES (:k, :m, :p, :ca, :ea)
                    ON CONFLICT (cache_key) DO UPDATE SET
                        payload_json = EXCLUDED.payload_json,
                        created_at = EXCLUDED.created_at,
                        expires_at = EXCLUDED.expires_at
                    """
                ),
                {"k": cache_key, "m": model_id, "p": json.dumps(payload), "ca": now, "ea": now + max(1, ttl)},
            )
            await session.commit()

    async def get_environment(self, cache_key: str) -> Optional[dict[str, Any]]:
        now = time.time()
        async with self.engine_manager.session_factory() as session:
            row = (
                await session.execute(
                    text("SELECT payload_json, expires_at FROM environment_cache WHERE cache_key = :k"),
                    {"k": cache_key},
                )
            ).first()
            if row is None:
                self.stats.misses += 1
                return None
            payload_json, expires_at = row
            if expires_at <= now:
                await session.execute(
                    text("DELETE FROM environment_cache WHERE cache_key = :k"), {"k": cache_key}
                )
                await session.commit()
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
        now = time.time()
        async with self.engine_manager.session_factory() as session:
            await session.execute(
                text(
                    """
                    INSERT INTO environment_cache (
                        cache_key, provider, payload_json, created_at, expires_at
                    ) VALUES (:k, :prov, :p, :ca, :ea)
                    ON CONFLICT (cache_key) DO UPDATE SET
                        payload_json = EXCLUDED.payload_json,
                        created_at = EXCLUDED.created_at,
                        expires_at = EXCLUDED.expires_at
                    """
                ),
                {"k": cache_key, "prov": provider, "p": json.dumps(payload), "ca": now, "ea": now + max(1, ttl_seconds)},
            )
            await session.commit()

    async def purge_expired(self) -> int:
        now = time.time()
        removed = 0
        async with self.engine_manager.session_factory() as session:
            for tbl in (
                *CACHE_TABLES.values(),
                "food_intelligence_cache",
                "review_pulse_cache",
                "review_sentiment_cache",
                "environment_cache",
            ):
                res = await session.execute(text(f"DELETE FROM {tbl} WHERE expires_at <= :now"), {"now": now})
                removed += int(res.rowcount or 0)
            await session.commit()
        return removed

    async def get_stats(self) -> dict[str, Any]:
        counts: dict[str, int] = {}
        async with self.engine_manager.session_factory() as session:
            for kind, tbl in CACHE_TABLES.items():
                counts[f"{kind}_entries"] = int(
                    (await session.execute(text(f"SELECT COUNT(*) FROM {tbl}"))).scalar_one()
                )
            counts["provider_requests_logged"] = int(
                (await session.execute(text("SELECT COUNT(*) FROM provider_request_metadata"))).scalar_one()
            )
        return {
            "backend": "postgresql",
            "hits": self.stats.hits,
            "misses": self.stats.misses,
            "expirations": self.stats.expirations,
            "deduplicated": self.stats.deduplicated,
            **counts,
        }


class PostgresReviewRepository:
    """Async PostgreSQL review & telemetry repository matching ReviewRepository."""

    _REVIEW_SELECT_COLS = """
        review_id, restaurant_id, restaurant_name, restaurant_branch_id,
        food_item, normalized_food_item, order_id, rating, review_text,
        created_at, retrieved_at, source_type, source_url, verified_order,
        verification_status, is_demo, sentiment_score, aspect_tags_json,
        menu_item_id, review_scope, customer_session_id, reviewer_display_name,
        quality_tags_json, updated_at, structured_ratings_json
    """

    def __init__(self, engine_manager: PostgresEngineManager) -> None:
        self.engine_manager = engine_manager

    async def initialize(self) -> None:
        await self.engine_manager.verify_connectivity()

    async def close(self) -> None:
        return None

    @staticmethod
    def _row_to_record(row: Any) -> StoredReviewRecord:
        aspects_raw = json.loads(row[17] or "[]")
        aspects = [AspectSentiment.model_validate(a) for a in aspects_raw]
        quality_tags = list(json.loads(row[22] or "[]"))
        structured_raw = row[24]
        structured = (
            StructuredRatings.model_validate(json.loads(structured_raw))
            if structured_raw
            else None
        )
        return StoredReviewRecord(
            review_id=row[0],
            restaurant_id=row[1],
            restaurant_name=row[2],
            restaurant_branch_id=row[3],
            food_item=row[4],
            normalized_food_item=row[5],
            order_id=row[6],
            rating=float(row[7]),
            review_text=row[8],
            created_at=row[9],
            retrieved_at=row[10],
            source_type=row[11],
            source_url=row[12],
            verified_order=bool(row[13]),
            verification_status=row[14],
            is_demo=bool(row[15]),
            sentiment_score=float(row[16]),
            aspect_tags=aspects,
            menu_item_id=row[18],
            review_scope=row[19] or "FOOD_ITEM",
            customer_session_id=row[20],
            reviewer_display_name=row[21] or "Verified Campus Diner",
            quality_tags=quality_tags,
            updated_at=row[23],
            structured_ratings=structured,
        )

    async def insert_review(
        self,
        record: StoredReviewRecord,
        customer_session_id: Optional[str] = None,
        order_uid: Optional[str] = None,
    ) -> StoredReviewRecord:
        created_ts = _parse_iso_ts(record.created_at)
        content_hash = compute_content_hash(
            record.restaurant_branch_id,
            record.normalized_food_item,
            record.review_text,
            record.source_type,
        )
        aspects_json = json.dumps([a.model_dump(mode="json") for a in record.aspect_tags])
        quality_tags_json = json.dumps(list(record.quality_tags))
        structured_json = (
            json.dumps(record.structured_ratings.model_dump(mode="json"))
            if record.structured_ratings is not None
            else None
        )
        async with self.engine_manager.session_factory() as session:
            if record.source_type == "EXTERNAL_PUBLIC":
                dup = (
                    await session.execute(
                        text(
                            "SELECT 1 FROM reviews WHERE content_hash = :ch AND source_type = 'EXTERNAL_PUBLIC' LIMIT 1"
                        ),
                        {"ch": content_hash},
                    )
                ).first()
                if dup is not None:
                    raise DuplicateExternalReviewError(
                        "Duplicate external review detected for this branch and dish"
                    )
            try:
                await session.execute(
                    text(
                        """
                        INSERT INTO reviews (
                            review_id, restaurant_id, restaurant_name, restaurant_branch_id,
                            food_item, normalized_food_item, order_id, content_hash,
                            rating, review_text, created_at, created_at_ts, retrieved_at,
                            source_type, source_url, verified_order, verification_status,
                            is_demo, sentiment_score, aspect_tags_json,
                            menu_item_id, review_scope, customer_session_id,
                            reviewer_display_name, quality_tags_json, updated_at, structured_ratings_json,
                            order_uid
                        ) VALUES (
                            :review_id, :restaurant_id, :restaurant_name, :restaurant_branch_id,
                            :food_item, :normalized_food_item, :order_id, :content_hash,
                            :rating, :review_text, :created_at, :created_at_ts, :retrieved_at,
                            :source_type, :source_url, :verified_order, :verification_status,
                            :is_demo, :sentiment_score, :aspect_tags_json,
                            :menu_item_id, :review_scope, :customer_session_id,
                            :reviewer_display_name, :quality_tags_json, :updated_at, :structured_ratings_json,
                            :order_uid
                        )
                        """
                    ),
                    {
                        "review_id": record.review_id,
                        "restaurant_id": record.restaurant_id,
                        "restaurant_name": record.restaurant_name,
                        "restaurant_branch_id": record.restaurant_branch_id,
                        "food_item": record.food_item,
                        "normalized_food_item": record.normalized_food_item,
                        "order_id": record.order_id,
                        "content_hash": content_hash,
                        "rating": record.rating,
                        "review_text": record.review_text,
                        "created_at": record.created_at,
                        "created_at_ts": created_ts,
                        "retrieved_at": record.retrieved_at,
                        "source_type": record.source_type,
                        "source_url": record.source_url,
                        "verified_order": 1 if record.verified_order else 0,
                        "verification_status": record.verification_status,
                        "is_demo": 1 if record.is_demo else 0,
                        "sentiment_score": record.sentiment_score,
                        "aspect_tags_json": aspects_json,
                        "menu_item_id": record.menu_item_id,
                        "review_scope": record.review_scope,
                        "customer_session_id": customer_session_id,
                        "reviewer_display_name": record.reviewer_display_name,
                        "quality_tags_json": quality_tags_json,
                        "updated_at": record.updated_at or record.created_at,
                        "structured_ratings_json": structured_json,
                        "order_uid": order_uid,
                    },
                )
                await session.commit()
            except IntegrityError as exc:
                await session.rollback()
                raise DuplicateOrderReviewError(
                    f"Order {record.order_id} already has a verified {record.review_scope} review"
                ) from exc
        return record

    async def get_review_by_order_id(self, order_id: str) -> Optional[StoredReviewRecord]:
        async with self.engine_manager.session_factory() as session:
            row = (
                await session.execute(
                    text(
                        f"SELECT {self._REVIEW_SELECT_COLS} FROM reviews "
                        "WHERE order_id = :oid AND source_type = 'VERIFIED_SIM_ORDER' LIMIT 1"
                    ),
                    {"oid": order_id},
                )
            ).first()
            return self._row_to_record(row) if row else None

    async def get_order_reviews_by_scope(
        self, order_id: str, order_uid: Optional[str] = None
    ) -> dict[str, StoredReviewRecord]:
        async with self.engine_manager.session_factory() as session:
            if order_uid:
                rows = (
                    await session.execute(
                        text(
                            f"SELECT {self._REVIEW_SELECT_COLS} FROM reviews "
                            "WHERE order_uid = :ouid AND source_type = 'VERIFIED_SIM_ORDER'"
                        ),
                        {"ouid": order_uid},
                    )
                ).all()
            else:
                rows = (
                    await session.execute(
                        text(
                            f"SELECT {self._REVIEW_SELECT_COLS} FROM reviews "
                            "WHERE order_id = :oid AND source_type = 'VERIFIED_SIM_ORDER'"
                        ),
                        {"oid": order_id},
                    )
                ).all()
        result: dict[str, StoredReviewRecord] = {}
        for row in rows:
            rec = self._row_to_record(row)
            result[rec.review_scope] = rec
        return result

    async def has_duplicate_text(
        self,
        restaurant_branch_id: str,
        normalized_food_item: str,
        review_text: str,
        source_type: ReviewSourceType,
        since_ts: float,
    ) -> bool:
        content_hash = compute_content_hash(
            restaurant_branch_id, normalized_food_item, review_text, source_type
        )
        async with self.engine_manager.session_factory() as session:
            row = (
                await session.execute(
                    text(
                        "SELECT 1 FROM reviews WHERE content_hash = :ch AND created_at_ts >= :sts LIMIT 1"
                    ),
                    {"ch": content_hash, "sts": since_ts},
                )
            ).first()
            return row is not None

    async def query_reviews(
        self,
        restaurant_branch_id: Optional[str] = None,
        normalized_food_item: Optional[str] = None,
        since_ts: Optional[float] = None,
        include_demo: bool = True,
        limit: Optional[int] = None,
        restaurant_id: Optional[str] = None,
    ) -> list[StoredReviewRecord]:
        clauses: list[str] = []
        params: dict[str, Any] = {}
        if restaurant_branch_id is not None:
            clauses.append("restaurant_branch_id = :rb")
            params["rb"] = restaurant_branch_id
        if restaurant_id is not None:
            clauses.append("restaurant_id = :rid")
            params["rid"] = restaurant_id
        if normalized_food_item is not None:
            clauses.append("normalized_food_item = :nfi")
            params["nfi"] = normalized_food_item
        if since_ts is not None:
            clauses.append("created_at_ts >= :sts")
            params["sts"] = since_ts
        if not include_demo:
            clauses.append("is_demo = 0")
        where_sql = f"WHERE {' AND '.join(clauses)} " if clauses else ""
        limit_sql = f" LIMIT {int(limit)}" if limit is not None else ""
        sql = (
            f"SELECT {self._REVIEW_SELECT_COLS} FROM reviews "
            f"{where_sql}ORDER BY created_at_ts DESC{limit_sql}"
        )
        async with self.engine_manager.session_factory() as session:
            rows = (await session.execute(text(sql), params)).all()
        return [self._row_to_record(r) for r in rows]

    async def query_customer_reviews(
        self,
        restaurant_id: str,
        scope: Optional[ReviewScope] = None,
        menu_item_id: Optional[str] = None,
        sentiment: Optional[ReviewSentimentFilter] = None,
        sort: ReviewSortOption = "RECENT",
        page: int = 1,
        page_size: int = 10,
        include_demo: bool = False,
    ) -> tuple[list[StoredReviewRecord], int]:
        clauses = ["restaurant_id = :rid"]
        params: dict[str, Any] = {"rid": restaurant_id}
        if not include_demo:
            clauses.append("is_demo = 0")
        if scope is not None:
            clauses.append("review_scope = :scope")
            params["scope"] = scope
        if menu_item_id is not None:
            clauses.append("menu_item_id = :mid")
            params["mid"] = menu_item_id
        if sentiment == "POSITIVE":
            clauses.append("rating >= 4.0")
        elif sentiment == "CRITICAL":
            clauses.append("rating <= 3.0")

        order_by = "created_at_ts DESC"
        if sort == "HIGHEST_RATED":
            order_by = "rating DESC, created_at_ts DESC"
        elif sort == "LOWEST_RATED":
            order_by = "rating ASC, created_at_ts DESC"

        where_sql = " AND ".join(clauses)
        offset = (max(1, page) - 1) * max(1, page_size)
        async with self.engine_manager.session_factory() as session:
            total = int(
                (await session.execute(text(f"SELECT COUNT(*) FROM reviews WHERE {where_sql}"), params)).scalar_one()
            )
            params["lim"] = int(page_size)
            params["off"] = int(offset)
            rows = (
                await session.execute(
                    text(
                        f"SELECT {self._REVIEW_SELECT_COLS} FROM reviews "
                        f"WHERE {where_sql} ORDER BY {order_by} LIMIT :lim OFFSET :off"
                    ),
                    params,
                )
            ).all()
        return [self._row_to_record(r) for r in rows], total

    async def list_all_reviews_for_summary(
        self,
        restaurant_id: Optional[str] = None,
        restaurant_branch_id: Optional[str] = None,
        menu_item_id: Optional[str] = None,
        include_demo: bool = False,
        verified_only: bool = False,
        end_ts: Optional[float] = None,
    ) -> list[StoredReviewRecord]:
        clauses: list[str] = []
        params: dict[str, Any] = {}
        if restaurant_id is not None:
            clauses.append("restaurant_id = :rid")
            params["rid"] = restaurant_id
        if restaurant_branch_id is not None:
            clauses.append("restaurant_branch_id = :rbid")
            params["rbid"] = restaurant_branch_id
        if not include_demo:
            clauses.append("is_demo = 0")
        if verified_only:
            clauses.append("verified_order = 1")
        if menu_item_id is not None:
            clauses.append("menu_item_id = :mid")
            params["mid"] = menu_item_id
        if end_ts is not None:
            clauses.append("created_at_ts <= :end_ts")
            params["end_ts"] = float(end_ts)
        where_sql = f"WHERE {' AND '.join(clauses)} " if clauses else ""
        async with self.engine_manager.session_factory() as session:
            rows = (
                await session.execute(
                    text(
                        f"SELECT {self._REVIEW_SELECT_COLS} FROM reviews "
                        f"{where_sql}ORDER BY created_at_ts DESC"
                    ),
                    params,
                )
            ).all()
        return [self._row_to_record(r) for r in rows]

    async def purge_demo_reviews(self) -> int:
        async with self.engine_manager.session_factory() as session:
            res = await session.execute(text("DELETE FROM reviews WHERE is_demo = 1"))
            await session.commit()
            return int(res.rowcount or 0)

    async def clear_all(self) -> None:
        async with self.engine_manager.session_factory() as session:
            await session.execute(text("DELETE FROM reviews"))
            await session.execute(text("DELETE FROM order_telemetry"))
            await session.commit()

    async def record_order_telemetry(self, telemetry: OrderTelemetryRecord) -> None:
        async with self.engine_manager.session_factory() as session:
            await session.execute(
                text(
                    """
                    INSERT INTO order_telemetry (
                        order_id, restaurant_id, restaurant_name, food_item,
                        estimated_kpt_mins, actual_kpt_mins, kitchen_delay_mins,
                        estimated_delivery_mins, actual_delivery_mins,
                        freshness_violated, pooling_delay_mins, was_pooled,
                        scheduled_on_time, sim_hour_ist, completed_at
                    ) VALUES (
                        :order_id, :restaurant_id, :restaurant_name, :food_item,
                        :estimated_kpt_mins, :actual_kpt_mins, :kitchen_delay_mins,
                        :estimated_delivery_mins, :actual_delivery_mins,
                        :freshness_violated, :pooling_delay_mins, :was_pooled,
                        :scheduled_on_time, :sim_hour_ist, :completed_at
                    )
                    ON CONFLICT (order_id) DO UPDATE SET
                        actual_kpt_mins = EXCLUDED.actual_kpt_mins,
                        actual_delivery_mins = EXCLUDED.actual_delivery_mins,
                        freshness_violated = EXCLUDED.freshness_violated
                    """
                ),
                {
                    "order_id": telemetry.order_id,
                    "restaurant_id": telemetry.restaurant_id,
                    "restaurant_name": telemetry.restaurant_name,
                    "food_item": telemetry.food_item,
                    "estimated_kpt_mins": telemetry.estimated_kpt_mins,
                    "actual_kpt_mins": telemetry.actual_kpt_mins,
                    "kitchen_delay_mins": telemetry.kitchen_delay_mins,
                    "estimated_delivery_mins": telemetry.estimated_delivery_mins,
                    "actual_delivery_mins": telemetry.actual_delivery_mins,
                    "freshness_violated": 1 if telemetry.freshness_violated else 0,
                    "pooling_delay_mins": telemetry.pooling_delay_mins,
                    "was_pooled": 1 if telemetry.was_pooled else 0,
                    "scheduled_on_time": (
                        None if telemetry.scheduled_on_time is None else (1 if telemetry.scheduled_on_time else 0)
                    ),
                    "sim_hour_ist": telemetry.sim_hour_ist,
                    "completed_at": telemetry.completed_at,
                },
            )
            await session.commit()

    async def get_operational_metrics(self, restaurant_id: str) -> dict[str, Any]:
        async with self.engine_manager.session_factory() as session:
            rows = (
                await session.execute(
                    text(
                        """
                        SELECT estimated_kpt_mins, actual_kpt_mins, kitchen_delay_mins,
                               estimated_delivery_mins, actual_delivery_mins,
                               freshness_violated, was_pooled, scheduled_on_time
                        FROM order_telemetry
                        WHERE restaurant_id = :rid
                        """
                    ),
                    {"rid": restaurant_id},
                )
            ).all()
        if not rows:
            return {
                "completed_orders": 0,
                "on_time_rate_percent": None,
                "avg_kpt_mins": None,
                "avg_delivery_mins": None,
                "freshness_violation_rate_percent": None,
            }
        n = len(rows)
        on_time = sum(1 for r in rows if r[4] <= r[3] + 2.0)
        avg_kpt = round(sum(float(r[1]) for r in rows) / n, 1)
        avg_del = round(sum(float(r[4]) for r in rows) / n, 1)
        fv = sum(1 for r in rows if int(r[5]) == 1)
        return {
            "completed_orders": n,
            "on_time_rate_percent": round(100.0 * on_time / n, 1),
            "avg_kpt_mins": avg_kpt,
            "avg_delivery_mins": avg_del,
            "freshness_violation_rate_percent": round(100.0 * fv / n, 1),
        }


class PostgresScheduledOrderRepository:
    """Async PostgreSQL repository matching ScheduledOrderRepository."""

    def __init__(self, engine_manager: PostgresEngineManager) -> None:
        self.engine_manager = engine_manager

    async def initialize(self) -> None:
        await self.engine_manager.verify_connectivity()

    async def close(self) -> None:
        return None

    async def upsert_plan(self, plan: ScheduledOrderPlan, reason: str = "created") -> None:
        serialized = plan.model_dump_json()
        async with self.engine_manager.session_factory() as session:
            await session.execute(
                text(
                    """
                    INSERT INTO scheduled_orders (
                        order_id, restaurant_id, restaurant_name, restaurant_branch_id,
                        food_item, location, created_at, target_time, kot_trigger_time,
                        planned_rider_dispatch_time, predicted_delivery_time, freshness_deadline,
                        kitchen_slot_key, delivery_slot_key, planned_pool_id, assigned_rider_id,
                        kot_fired, schedule_status, revision, payload_json
                    ) VALUES (
                        :order_id, :restaurant_id, :restaurant_name, :restaurant_branch_id,
                        :food_item, :location, :created_at, :target_time, :kot_trigger_time,
                        :planned_rider_dispatch_time, :predicted_delivery_time, :freshness_deadline,
                        :kitchen_slot_key, :delivery_slot_key, :planned_pool_id, :assigned_rider_id,
                        :kot_fired, :schedule_status, :revision, :payload_json
                    )
                    ON CONFLICT (order_id) DO UPDATE SET
                        kot_trigger_time = EXCLUDED.kot_trigger_time,
                        planned_rider_dispatch_time = EXCLUDED.planned_rider_dispatch_time,
                        predicted_delivery_time = EXCLUDED.predicted_delivery_time,
                        kitchen_slot_key = EXCLUDED.kitchen_slot_key,
                        delivery_slot_key = EXCLUDED.delivery_slot_key,
                        planned_pool_id = EXCLUDED.planned_pool_id,
                        assigned_rider_id = EXCLUDED.assigned_rider_id,
                        kot_fired = EXCLUDED.kot_fired,
                        schedule_status = EXCLUDED.schedule_status,
                        revision = EXCLUDED.revision,
                        payload_json = EXCLUDED.payload_json
                    """
                ),
                {
                    "order_id": plan.order_id,
                    "restaurant_id": plan.restaurant_id,
                    "restaurant_name": plan.restaurant_name,
                    "restaurant_branch_id": plan.restaurant_branch_id,
                    "food_item": plan.food_item,
                    "location": plan.location,
                    "created_at": plan.created_at,
                    "target_time": plan.target_time,
                    "kot_trigger_time": plan.kot_trigger_time,
                    "planned_rider_dispatch_time": plan.planned_rider_dispatch_time,
                    "predicted_delivery_time": plan.predicted_delivery_time,
                    "freshness_deadline": plan.freshness_deadline,
                    "kitchen_slot_key": plan.kitchen_slot_key,
                    "delivery_slot_key": plan.delivery_slot_key,
                    "planned_pool_id": plan.planned_pool_id,
                    "assigned_rider_id": plan.assigned_rider_id,
                    "kot_fired": 1 if plan.kot_fired else 0,
                    "schedule_status": plan.schedule_status,
                    "revision": plan.revision,
                    "payload_json": serialized,
                },
            )
            await session.execute(
                text(
                    """
                    INSERT INTO schedule_revisions (
                        order_id, revision, kot_trigger_time, predicted_delivery_time,
                        schedule_status, reason, recorded_at
                    ) VALUES (:order_id, :revision, :ktt, :pdt, :status, :reason, :recorded_at)
                    """
                ),
                {
                    "order_id": plan.order_id,
                    "revision": plan.revision,
                    "ktt": plan.kot_trigger_time,
                    "pdt": plan.predicted_delivery_time,
                    "status": plan.schedule_status,
                    "reason": reason,
                    "recorded_at": plan.created_at,
                },
            )
            await session.commit()

    async def record_kot_fired_once(self, order_id: str, fired_at: str, slot_key: str) -> bool:
        async with self.engine_manager.session_factory() as session:
            try:
                await session.execute(
                    text("INSERT INTO kot_events (order_id, fired_at, slot_key) VALUES (:oid, :fa, :sk)"),
                    {"oid": order_id, "fa": fired_at, "sk": slot_key},
                )
                await session.execute(
                    text(
                        "UPDATE scheduled_orders SET kot_fired = 1, schedule_status = 'KOT_FIRED' WHERE order_id = :oid"
                    ),
                    {"oid": order_id},
                )
                await session.commit()
                return True
            except IntegrityError:
                await session.rollback()
                return False

    async def get_plan(self, order_id: str) -> Optional[ScheduledOrderPlan]:
        async with self.engine_manager.session_factory() as session:
            row = (
                await session.execute(
                    text("SELECT payload_json FROM scheduled_orders WHERE order_id = :oid"),
                    {"oid": order_id},
                )
            ).first()
        return ScheduledOrderPlan.model_validate_json(row[0]) if row else None

    async def list_pending_plans(self) -> list[ScheduledOrderPlan]:
        async with self.engine_manager.session_factory() as session:
            rows = (
                await session.execute(
                    text(
                        """
                        SELECT payload_json FROM scheduled_orders
                        WHERE schedule_status IN ('SCHEDULED_HOLD', 'KOT_FIRED', 'PREPARING', 'IN_TRANSIT', 'RESCHEDULED')
                        ORDER BY kot_trigger_time ASC
                        """
                    )
                )
            ).all()
        return [ScheduledOrderPlan.model_validate_json(r[0]) for r in rows]

    async def get_revisions(self, order_id: str) -> list[dict[str, object]]:
        async with self.engine_manager.session_factory() as session:
            rows = (
                await session.execute(
                    text(
                        """
                        SELECT revision, kot_trigger_time, predicted_delivery_time, schedule_status, reason
                        FROM schedule_revisions
                        WHERE order_id = :oid
                        ORDER BY id ASC
                        """
                    ),
                    {"oid": order_id},
                )
            ).all()
        return [
            {
                "revision": r[0],
                "kot_trigger_time": r[1],
                "predicted_delivery_time": r[2],
                "schedule_status": r[3],
                "reason": r[4],
            }
            for r in rows
        ]

    async def clear_session(self) -> None:
        async with self.engine_manager.session_factory() as session:
            await session.execute(text("DELETE FROM schedule_revisions"))
            await session.execute(text("DELETE FROM kot_events"))
            await session.execute(text("DELETE FROM scheduled_orders"))
            await session.commit()
