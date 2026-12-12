from __future__ import annotations

import asyncio
from datetime import datetime
import hashlib
import json
import math
from pathlib import Path
from typing import Any, Optional

import aiosqlite

from config import IST_TZ
from models.reviews import (
    AspectSentiment,
    OrderTelemetryRecord,
    ReviewSourceType,
    StoredReviewRecord,
)


class DuplicateOrderReviewError(Exception):
    """Raised when attempting to submit a second verified review for the same order_id."""


class DuplicateExternalReviewError(Exception):
    """Raised when an identical external review from the same source already exists."""


def _parse_iso_ts(raw_iso: str) -> float:
    dt = datetime.fromisoformat(raw_iso)
    if dt.tzinfo is None or dt.utcoffset() is None:
        raise ValueError("Review timestamps must be timezone-aware ISO 8601")
    return dt.timestamp()


def compute_content_hash(
    restaurant_branch_id: str,
    normalized_food_item: str,
    review_text: str,
    source_type: str,
) -> str:
    norm_text = " ".join((review_text or "").strip().lower().split())
    raw = f"{restaurant_branch_id}|{normalized_food_item}|{source_type}|{norm_text}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


class ReviewRepository:
    """
    Asynchronous SQLite persistence layer for ZestFlow reviews and operational telemetry.
    Keeps verified simulation reviews, external public reviews, demonstration fixtures,
    and operational order telemetry cleanly indexed and concurrent-safe.
    """

    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path)
        self._conn: Optional[aiosqlite.Connection] = None
        self._lock = asyncio.Lock()

    async def initialize(self) -> None:
        async with self._lock:
            if self._conn is not None:
                return
            self.db_path.parent.mkdir(parents=True, exist_ok=True)
            self._conn = await aiosqlite.connect(self.db_path, timeout=15.0)
            await self._conn.execute("PRAGMA busy_timeout=5000;")
            await self._conn.execute("PRAGMA journal_mode=WAL;")
            await self._conn.execute("PRAGMA synchronous=NORMAL;")

            await self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS reviews (
                    review_id TEXT PRIMARY KEY,
                    restaurant_id TEXT NOT NULL,
                    restaurant_name TEXT NOT NULL,
                    restaurant_branch_id TEXT NOT NULL,
                    food_item TEXT NOT NULL,
                    normalized_food_item TEXT NOT NULL,
                    order_id TEXT,
                    content_hash TEXT NOT NULL,
                    rating REAL NOT NULL,
                    review_text TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    created_at_ts REAL NOT NULL,
                    retrieved_at TEXT NOT NULL,
                    source_type TEXT NOT NULL,
                    source_url TEXT,
                    verified_order INTEGER NOT NULL,
                    verification_status TEXT NOT NULL,
                    is_demo INTEGER NOT NULL,
                    sentiment_score REAL NOT NULL,
                    aspect_tags_json TEXT NOT NULL
                )
                """
            )
            await self._conn.execute(
                """
                CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_unique_verified_order
                ON reviews(order_id)
                WHERE order_id IS NOT NULL AND source_type = 'VERIFIED_SIM_ORDER'
                """
            )
            await self._conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_reviews_branch_dish_ts
                ON reviews(restaurant_branch_id, normalized_food_item, created_at_ts DESC)
                """
            )
            await self._conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_reviews_branch_demo
                ON reviews(restaurant_branch_id, is_demo, created_at_ts DESC)
                """
            )
            await self._conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_reviews_content_hash
                ON reviews(content_hash, created_at_ts DESC)
                """
            )

            await self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS order_telemetry (
                    order_id TEXT PRIMARY KEY,
                    restaurant_id TEXT NOT NULL,
                    restaurant_name TEXT NOT NULL,
                    food_item TEXT NOT NULL,
                    estimated_kpt_mins REAL NOT NULL,
                    actual_kpt_mins REAL NOT NULL,
                    kitchen_delay_mins REAL NOT NULL,
                    estimated_delivery_mins REAL NOT NULL,
                    actual_delivery_mins REAL NOT NULL,
                    freshness_violated INTEGER NOT NULL,
                    pooling_delay_mins REAL NOT NULL,
                    was_pooled INTEGER NOT NULL,
                    scheduled_on_time INTEGER,
                    sim_hour_ist INTEGER NOT NULL,
                    completed_at TEXT NOT NULL
                )
                """
            )
            await self._conn.execute(
                """
                CREATE INDEX IF NOT EXISTS idx_telemetry_restaurant
                ON order_telemetry(restaurant_id, sim_hour_ist)
                """
            )
            await self._conn.commit()

    async def close(self) -> None:
        async with self._lock:
            if self._conn is not None:
                await self._conn.close()
                self._conn = None

    async def _ensure(self) -> aiosqlite.Connection:
        if self._conn is None:
            await self.initialize()
        assert self._conn is not None
        return self._conn

    @staticmethod
    def _row_to_record(row: tuple[Any, ...]) -> StoredReviewRecord:
        aspects_raw = json.loads(row[19])
        aspects = [AspectSentiment.model_validate(a) for a in aspects_raw]
        return StoredReviewRecord(
            review_id=row[0],
            restaurant_id=row[1],
            restaurant_name=row[2],
            restaurant_branch_id=row[3],
            food_item=row[4],
            normalized_food_item=row[5],
            order_id=row[6],
            rating=float(row[8]),
            review_text=row[9],
            created_at=row[10],
            retrieved_at=row[12],
            source_type=row[13],
            source_url=row[14],
            verified_order=bool(row[15]),
            verification_status=row[16],
            is_demo=bool(row[17]),
            sentiment_score=float(row[18]),
            aspect_tags=aspects,
        )

    async def insert_review(self, record: StoredReviewRecord) -> StoredReviewRecord:
        conn = await self._ensure()
        created_ts = _parse_iso_ts(record.created_at)
        content_hash = compute_content_hash(
            record.restaurant_branch_id,
            record.normalized_food_item,
            record.review_text,
            record.source_type,
        )
        aspects_json = json.dumps([a.model_dump(mode="json") for a in record.aspect_tags])

        async with self._lock:
            if record.source_type == "EXTERNAL_PUBLIC":
                cur = await conn.execute(
                    """
                    SELECT 1 FROM reviews
                    WHERE content_hash = ? AND source_type = 'EXTERNAL_PUBLIC'
                    LIMIT 1
                    """,
                    (content_hash,),
                )
                dup = await cur.fetchone()
                await cur.close()
                if dup is not None:
                    raise DuplicateExternalReviewError(
                        "Duplicate external review detected for this branch and dish"
                    )

            try:
                await conn.execute(
                    """
                    INSERT INTO reviews (
                        review_id, restaurant_id, restaurant_name, restaurant_branch_id,
                        food_item, normalized_food_item, order_id, content_hash,
                        rating, review_text, created_at, created_at_ts, retrieved_at,
                        source_type, source_url, verified_order, verification_status,
                        is_demo, sentiment_score, aspect_tags_json
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        record.review_id,
                        record.restaurant_id,
                        record.restaurant_name,
                        record.restaurant_branch_id,
                        record.food_item,
                        record.normalized_food_item,
                        record.order_id,
                        content_hash,
                        record.rating,
                        record.review_text,
                        record.created_at,
                        created_ts,
                        record.retrieved_at,
                        record.source_type,
                        record.source_url,
                        1 if record.verified_order else 0,
                        record.verification_status,
                        1 if record.is_demo else 0,
                        record.sentiment_score,
                        aspects_json,
                    ),
                )
                await conn.commit()
            except aiosqlite.IntegrityError as exc:
                raise DuplicateOrderReviewError(
                    f"Order {record.order_id} already has a verified review"
                ) from exc

        return record

    async def get_review_by_order_id(self, order_id: str) -> Optional[StoredReviewRecord]:
        conn = await self._ensure()
        async with self._lock:
            cur = await conn.execute(
                """
                SELECT review_id, restaurant_id, restaurant_name, restaurant_branch_id,
                       food_item, normalized_food_item, order_id, content_hash,
                       rating, review_text, created_at, created_at_ts, retrieved_at,
                       source_type, source_url, verified_order, verification_status,
                       is_demo, sentiment_score, aspect_tags_json
                FROM reviews
                WHERE order_id = ? AND source_type = 'VERIFIED_SIM_ORDER'
                LIMIT 1
                """,
                (order_id,),
            )
            row = await cur.fetchone()
            await cur.close()
            return self._row_to_record(row) if row else None

    async def has_duplicate_text(
        self,
        restaurant_branch_id: str,
        normalized_food_item: str,
        review_text: str,
        source_type: ReviewSourceType,
        since_ts: float,
    ) -> bool:
        conn = await self._ensure()
        content_hash = compute_content_hash(
            restaurant_branch_id, normalized_food_item, review_text, source_type
        )
        async with self._lock:
            cur = await conn.execute(
                """
                SELECT 1 FROM reviews
                WHERE content_hash = ? AND created_at_ts >= ?
                LIMIT 1
                """,
                (content_hash, since_ts),
            )
            row = await cur.fetchone()
            await cur.close()
            return row is not None

    async def query_reviews(
        self,
        restaurant_branch_id: str,
        normalized_food_item: Optional[str] = None,
        start_ts: Optional[float] = None,
        end_ts: Optional[float] = None,
        include_demo: bool = False,
        source_types: Optional[list[ReviewSourceType]] = None,
        limit: int = 200,
    ) -> list[StoredReviewRecord]:
        conn = await self._ensure()
        clauses = ["restaurant_branch_id = ?"]
        params: list[Any] = [restaurant_branch_id]

        if normalized_food_item:
            clauses.append("normalized_food_item = ?")
            params.append(normalized_food_item)
        if not include_demo:
            clauses.append("is_demo = 0")
        if start_ts is not None:
            clauses.append("created_at_ts >= ?")
            params.append(start_ts)
        if end_ts is not None:
            clauses.append("created_at_ts <= ?")
            params.append(end_ts)
        if source_types:
            placeholders = ",".join("?" for _ in source_types)
            clauses.append(f"source_type IN ({placeholders})")
            params.extend(source_types)

        where_sql = " AND ".join(clauses)
        params.append(max(1, min(1000, limit)))

        async with self._lock:
            cur = await conn.execute(
                f"""
                SELECT review_id, restaurant_id, restaurant_name, restaurant_branch_id,
                       food_item, normalized_food_item, order_id, content_hash,
                       rating, review_text, created_at, created_at_ts, retrieved_at,
                       source_type, source_url, verified_order, verification_status,
                       is_demo, sentiment_score, aspect_tags_json
                FROM reviews
                WHERE {where_sql}
                ORDER BY created_at_ts DESC
                LIMIT ?
                """,
                params,
            )
            rows = await cur.fetchall()
            await cur.close()
        return [self._row_to_record(r) for r in rows]

    async def purge_demo_reviews(self) -> int:
        conn = await self._ensure()
        async with self._lock:
            cur = await conn.execute("DELETE FROM reviews WHERE is_demo = 1")
            await conn.commit()
            return cur.rowcount

    async def clear_all(self) -> None:
        conn = await self._ensure()
        async with self._lock:
            await conn.execute("DELETE FROM reviews")
            await conn.execute("DELETE FROM order_telemetry")
            await conn.commit()

    async def record_order_telemetry(self, telemetry: OrderTelemetryRecord) -> None:
        conn = await self._ensure()
        async with self._lock:
            await conn.execute(
                """
                INSERT INTO order_telemetry (
                    order_id, restaurant_id, restaurant_name, food_item,
                    estimated_kpt_mins, actual_kpt_mins, kitchen_delay_mins,
                    estimated_delivery_mins, actual_delivery_mins,
                    freshness_violated, pooling_delay_mins, was_pooled,
                    scheduled_on_time, sim_hour_ist, completed_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(order_id) DO UPDATE SET
                    actual_kpt_mins = excluded.actual_kpt_mins,
                    kitchen_delay_mins = excluded.kitchen_delay_mins,
                    actual_delivery_mins = excluded.actual_delivery_mins,
                    freshness_violated = excluded.freshness_violated,
                    pooling_delay_mins = excluded.pooling_delay_mins,
                    scheduled_on_time = excluded.scheduled_on_time,
                    completed_at = excluded.completed_at
                """,
                (
                    telemetry.order_id,
                    telemetry.restaurant_id,
                    telemetry.restaurant_name,
                    telemetry.food_item,
                    telemetry.estimated_kpt_mins,
                    telemetry.actual_kpt_mins,
                    telemetry.kitchen_delay_mins,
                    telemetry.estimated_delivery_mins,
                    telemetry.actual_delivery_mins,
                    1 if telemetry.freshness_violated else 0,
                    telemetry.pooling_delay_mins,
                    1 if telemetry.was_pooled else 0,
                    None if telemetry.scheduled_on_time is None else (1 if telemetry.scheduled_on_time else 0),
                    telemetry.sim_hour_ist,
                    telemetry.completed_at,
                ),
            )
            await conn.commit()

    async def get_operational_metrics(self, restaurant_id: str) -> dict[str, Any]:
        """Return Phase 7-ready operational telemetry metrics (strictly separate from human reviews)."""
        conn = await self._ensure()
        async with self._lock:
            cur = await conn.execute(
                """
                SELECT estimated_kpt_mins, actual_kpt_mins, kitchen_delay_mins,
                       freshness_violated, scheduled_on_time, sim_hour_ist
                FROM order_telemetry
                WHERE restaurant_id = ?
                """,
                (restaurant_id,),
            )
            rows = await cur.fetchall()
            await cur.close()

        total = len(rows)
        if total == 0:
            return {
                "restaurant_id": restaurant_id,
                "completed_orders": 0,
                "avg_actual_kpt_mins": None,
                "kpt_std_dev_mins": None,
                "delay_frequency": 0.0,
                "freshness_violation_rate": 0.0,
                "scheduled_on_time_rate": None,
                "peak_hour_orders": 0,
                "data_source": "SIMULATION_OPERATIONAL_TELEMETRY",
            }

        kpts = [float(r[1]) for r in rows]
        mean_kpt = sum(kpts) / total
        var_kpt = sum((x - mean_kpt) ** 2 for x in kpts) / total
        delays = sum(1 for r in rows if float(r[2]) > 0.0)
        freshness_fails = sum(1 for r in rows if int(r[3]) == 1)
        scheduled = [int(r[4]) for r in rows if r[4] is not None]
        peak_orders = sum(1 for r in rows if int(r[5]) in (12, 13, 14, 19, 20, 21))

        return {
            "restaurant_id": restaurant_id,
            "completed_orders": total,
            "avg_actual_kpt_mins": round(mean_kpt, 2),
            "kpt_std_dev_mins": round(math.sqrt(var_kpt), 2),
            "delay_frequency": round(delays / total, 4),
            "freshness_violation_rate": round(freshness_fails / total, 4),
            "scheduled_on_time_rate": (
                round(sum(scheduled) / len(scheduled), 4) if scheduled else None
            ),
            "peak_hour_orders": peak_orders,
            "data_source": "SIMULATION_OPERATIONAL_TELEMETRY",
        }
