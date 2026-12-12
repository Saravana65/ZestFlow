from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Optional

import aiosqlite

from models.scheduling import ScheduledOrderPlan


class ScheduledOrderRepository:
    """
    Persistent SQLite repository for Timely Ordering plans, reservations,
    KOT events, and schedule revisions.
    Keeps simulation sessions isolated unless SCHEDULE_RESTORE_ON_STARTUP is enabled.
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
                """
            )
            await self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS schedule_revisions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    order_id TEXT NOT NULL,
                    revision INTEGER NOT NULL,
                    kot_trigger_time TEXT NOT NULL,
                    predicted_delivery_time TEXT NOT NULL,
                    schedule_status TEXT NOT NULL,
                    reason TEXT NOT NULL,
                    recorded_at TEXT NOT NULL
                )
                """
            )
            await self._conn.execute(
                """
                CREATE TABLE IF NOT EXISTS kot_events (
                    order_id TEXT PRIMARY KEY,
                    fired_at TEXT NOT NULL,
                    slot_key TEXT NOT NULL
                )
                """
            )
            await self._conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_sched_orders_status ON scheduled_orders(schedule_status, restaurant_id)"
            )
            await self._conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_sched_revisions_order ON schedule_revisions(order_id, revision)"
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

    async def upsert_plan(self, plan: ScheduledOrderPlan, reason: str = "created") -> None:
        conn = await self._ensure()
        serialized = plan.model_dump_json()
        async with self._lock:
            await conn.execute(
                """
                INSERT INTO scheduled_orders (
                    order_id, restaurant_id, restaurant_name, restaurant_branch_id,
                    food_item, location, created_at, target_time, kot_trigger_time,
                    planned_rider_dispatch_time, predicted_delivery_time, freshness_deadline,
                    kitchen_slot_key, delivery_slot_key, planned_pool_id, assigned_rider_id,
                    kot_fired, schedule_status, revision, payload_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(order_id) DO UPDATE SET
                    kot_trigger_time = excluded.kot_trigger_time,
                    planned_rider_dispatch_time = excluded.planned_rider_dispatch_time,
                    predicted_delivery_time = excluded.predicted_delivery_time,
                    kitchen_slot_key = excluded.kitchen_slot_key,
                    delivery_slot_key = excluded.delivery_slot_key,
                    planned_pool_id = excluded.planned_pool_id,
                    assigned_rider_id = excluded.assigned_rider_id,
                    kot_fired = excluded.kot_fired,
                    schedule_status = excluded.schedule_status,
                    revision = excluded.revision,
                    payload_json = excluded.payload_json
                """,
                (
                    plan.order_id,
                    plan.restaurant_id,
                    plan.restaurant_name,
                    plan.restaurant_branch_id,
                    plan.food_item,
                    plan.location,
                    plan.created_at,
                    plan.target_time,
                    plan.kot_trigger_time,
                    plan.planned_rider_dispatch_time,
                    plan.predicted_delivery_time,
                    plan.freshness_deadline,
                    plan.kitchen_slot_key,
                    plan.delivery_slot_key,
                    plan.planned_pool_id,
                    plan.assigned_rider_id,
                    1 if plan.kot_fired else 0,
                    plan.schedule_status,
                    plan.revision,
                    serialized,
                ),
            )
            await conn.execute(
                """
                INSERT INTO schedule_revisions (
                    order_id, revision, kot_trigger_time, predicted_delivery_time,
                    schedule_status, reason, recorded_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    plan.order_id,
                    plan.revision,
                    plan.kot_trigger_time,
                    plan.predicted_delivery_time,
                    plan.schedule_status,
                    reason,
                    plan.created_at,
                ),
            )
            await conn.commit()

    async def record_kot_fired_once(self, order_id: str, fired_at: str, slot_key: str) -> bool:
        """Record KOT firing atomically; returns False if order_id already fired."""
        conn = await self._ensure()
        async with self._lock:
            try:
                await conn.execute(
                    """
                    INSERT INTO kot_events (order_id, fired_at, slot_key)
                    VALUES (?, ?, ?)
                    """,
                    (order_id, fired_at, slot_key),
                )
                await conn.execute(
                    """
                    UPDATE scheduled_orders
                    SET kot_fired = 1, schedule_status = 'KOT_FIRED'
                    WHERE order_id = ?
                    """,
                    (order_id,),
                )
                await conn.commit()
                return True
            except aiosqlite.IntegrityError:
                return False

    async def get_plan(self, order_id: str) -> Optional[ScheduledOrderPlan]:
        conn = await self._ensure()
        async with self._lock:
            cur = await conn.execute(
                "SELECT payload_json FROM scheduled_orders WHERE order_id = ?",
                (order_id,),
            )
            row = await cur.fetchone()
            await cur.close()
        return ScheduledOrderPlan.model_validate_json(row[0]) if row else None

    async def list_pending_plans(self) -> list[ScheduledOrderPlan]:
        conn = await self._ensure()
        async with self._lock:
            cur = await conn.execute(
                """
                SELECT payload_json FROM scheduled_orders
                WHERE schedule_status IN ('SCHEDULED_HOLD', 'KOT_FIRED', 'PREPARING', 'IN_TRANSIT', 'RESCHEDULED')
                ORDER BY kot_trigger_time ASC
                """
            )
            rows = await cur.fetchall()
            await cur.close()
        return [ScheduledOrderPlan.model_validate_json(r[0]) for r in rows]

    async def get_revisions(self, order_id: str) -> list[dict[str, object]]:
        conn = await self._ensure()
        async with self._lock:
            cur = await conn.execute(
                """
                SELECT revision, kot_trigger_time, predicted_delivery_time, schedule_status, reason
                FROM schedule_revisions
                WHERE order_id = ?
                ORDER BY id ASC
                """,
                (order_id,),
            )
            rows = await cur.fetchall()
            await cur.close()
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
        conn = await self._ensure()
        async with self._lock:
            await conn.execute("DELETE FROM scheduled_orders")
            await conn.execute("DELETE FROM schedule_revisions")
            await conn.execute("DELETE FROM kot_events")
            await conn.commit()
