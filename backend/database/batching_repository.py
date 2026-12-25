"""PostgreSQL transactional persistence for Phase 5 multi-order batches."""
from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from core.batching_vrp import OptimizedBatchRoute


class DuplicateBatchAssignmentError(Exception):
    """Raised when a rider or order already belongs to an active delivery batch."""


class BatchingRepository:
    """Atomic persistence for delivery_batches, delivery_batch_orders, and stops."""

    async def commit_routes(
        self,
        session: AsyncSession,
        routes: list[OptimizedBatchRoute],
        *,
        strategy: str,
        solver_ms: float,
    ) -> list[str]:
        batch_ids: list[str] = []
        try:
            for route in routes:
                bid = route.batch_id or f"batch_{uuid.uuid4().hex[:12]}"
                batch_ids.append(bid)
                await session.execute(
                    text(
                        "INSERT INTO active_rider_locks (rider_id, owner_type, owner_id) "
                        "VALUES (:rid, 'BATCH', :bid)"
                    ),
                    {"rid": route.rider_id, "bid": bid},
                )
                for oid in route.order_ids:
                    await session.execute(
                        text(
                            "INSERT INTO active_order_locks (order_id, owner_type, owner_id) "
                            "VALUES (:oid, 'BATCH', :bid)"
                        ),
                        {"oid": oid, "bid": bid},
                    )
                await session.execute(
                    text(
                        """
                        INSERT INTO delivery_batches (
                            batch_id, strategy, rider_id, route_version, status,
                            order_count, total_distance_meters, total_duration_mins, solver_ms
                        ) VALUES (
                            :bid, :strat, :rid, 1, 'ACTIVE', :oc, :tdm, :tdur, :sms
                        )
                        """
                    ),
                    {
                        "bid": bid,
                        "strat": strategy,
                        "rid": route.rider_id,
                        "oc": len(route.order_ids),
                        "tdm": route.total_distance_meters,
                        "tdur": route.total_duration_mins,
                        "sms": solver_ms,
                    },
                )
                for oid in route.order_ids:
                    await session.execute(
                        text(
                            "INSERT INTO delivery_batch_orders (batch_id, order_id, status) "
                            "VALUES (:bid, :oid, 'ACTIVE')"
                        ),
                        {"bid": bid, "oid": oid},
                    )
                for seq_idx, stop in enumerate(route.stops):
                    await session.execute(
                        text(
                            """
                            INSERT INTO delivery_route_stops (
                                batch_id, stop_sequence, order_id, stop_type, latitude, longitude, arrival_mins
                            ) VALUES (:bid, :seq, :oid, :st, :lat, :lon, :arr)
                            """
                        ),
                        {
                            "bid": bid,
                            "seq": seq_idx,
                            "oid": stop.order_id,
                            "st": stop.stop_type,
                            "lat": stop.lat,
                            "lon": stop.lon,
                            "arr": stop.arrival_mins,
                        },
                    )
            await session.commit()
            return batch_ids
        except IntegrityError as exc:
            await session.rollback()
            raise DuplicateBatchAssignmentError(
                "Concurrent or duplicate active batch assignment rejected"
            ) from exc

    async def release_batch(
        self,
        session: AsyncSession,
        batch_id: str,
        *,
        status: str = "COMPLETED",
    ) -> bool:
        res = await session.execute(
            text(
                "UPDATE delivery_batches SET status = :st WHERE batch_id = :bid AND status = 'ACTIVE' RETURNING rider_id"
            ),
            {"st": status, "bid": batch_id},
        )
        row = res.first()
        if row is None:
            await session.rollback()
            return False
        await session.execute(
            text("UPDATE delivery_batch_orders SET status = :st WHERE batch_id = :bid"),
            {"st": status, "bid": batch_id},
        )
        await session.execute(
            text("DELETE FROM active_rider_locks WHERE rider_id = :rid AND owner_id = :bid"),
            {"rid": row[0], "bid": batch_id},
        )
        await session.execute(
            text("DELETE FROM active_order_locks WHERE owner_id = :bid"),
            {"bid": batch_id},
        )
        await session.commit()
        return True

    async def list_batches(self, session: AsyncSession, limit: int = 20) -> list[dict[str, Any]]:
        rows = (
            await session.execute(
                text(
                    """
                    SELECT batch_id, strategy, rider_id, route_version, status,
                           order_count, total_distance_meters, total_duration_mins, solver_ms, created_at
                    FROM delivery_batches
                    ORDER BY created_at DESC
                    LIMIT :lim
                    """
                ),
                {"lim": int(limit)},
            )
        ).mappings().all()
        return [
            {**dict(r), "created_at": r["created_at"].isoformat() if r["created_at"] else None}
            for r in rows
        ]
