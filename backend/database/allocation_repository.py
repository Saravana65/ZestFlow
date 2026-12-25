"""PostgreSQL transactional persistence for Phase 4 rider allocations."""
from __future__ import annotations

import json
import uuid
from typing import Any

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from core.allocation import AllocationBatchResult


class DuplicateActiveAssignmentError(Exception):
    """Raised when a rider or order already holds an active assignment."""


class AllocationRepository:
    """Atomic, concurrency-safe persistence for allocation batches and assignments."""

    async def commit_batch(
        self,
        session: AsyncSession,
        result: AllocationBatchResult,
        *,
        batch_id: str | None = None,
    ) -> str:
        bid = batch_id or f"alloc_{uuid.uuid4().hex[:12]}"
        try:
            await session.execute(
                text(
                    """
                    INSERT INTO allocation_batches (
                        batch_id, strategy, profile, assigned_count, unassigned_count,
                        total_cost, total_pickup_mins, jains_fairness, solver_ms
                    ) VALUES (
                        :bid, :strat, :prof, :ac, :uc, :tc, :tpm, :jf, :sms
                    )
                    """
                ),
                {
                    "bid": bid,
                    "strat": result.strategy,
                    "prof": result.profile,
                    "ac": len(result.assignments),
                    "uc": len(result.unassigned_order_ids),
                    "tc": result.total_cost,
                    "tpm": result.total_pickup_travel_mins,
                    "jf": result.fairness.jains_fairness_index,
                    "sms": result.solver_ms,
                },
            )
            for pair in result.assignments:
                aid = f"asgn_{uuid.uuid4().hex[:12]}"
                await session.execute(
                    text(
                        "INSERT INTO active_rider_locks (rider_id, owner_type, owner_id) "
                        "VALUES (:rid, 'ALLOCATION', :aid)"
                    ),
                    {"rid": pair.rider_id, "aid": aid},
                )
                await session.execute(
                    text(
                        "INSERT INTO active_order_locks (order_id, owner_type, owner_id) "
                        "VALUES (:oid, 'ALLOCATION', :aid)"
                    ),
                    {"oid": pair.order_id, "aid": aid},
                )
                bd_json = json.dumps(
                    {
                        "pickup_travel_mins": pair.breakdown.pickup_travel_mins,
                        "prep_wait_mins": pair.breakdown.prep_wait_mins,
                        "deadline_risk_norm": pair.breakdown.deadline_risk_norm,
                        "workload_norm": pair.breakdown.workload_norm,
                        "reassignment_penalty": pair.breakdown.reassignment_penalty,
                    }
                )
                await session.execute(
                    text(
                        """
                        INSERT INTO rider_assignments (
                            assignment_id, batch_id, rider_id, order_id, status,
                            total_cost, pickup_travel_mins, cost_breakdown_json
                        ) VALUES (
                            :aid, :bid, :rid, :oid, 'ASSIGNED', :tc, :ptm, :bd
                        )
                        """
                    ),
                    {
                        "aid": aid,
                        "bid": bid,
                        "rid": pair.rider_id,
                        "oid": pair.order_id,
                        "tc": pair.total_cost,
                        "ptm": pair.pickup_travel_mins,
                        "bd": bd_json,
                    },
                )
                await session.execute(
                    text(
                        """
                        INSERT INTO assignment_events (assignment_id, event_type, detail)
                        VALUES (:aid, 'ASSIGNED', :detail)
                        """
                    ),
                    {"aid": aid, "detail": f"strategy={result.strategy}"},
                )
            await session.commit()
            return bid
        except IntegrityError as exc:
            await session.rollback()
            raise DuplicateActiveAssignmentError(
                "Concurrent or duplicate active assignment rejected by database constraint"
            ) from exc

    async def cancel_assignment(self, session: AsyncSession, order_id: str, reason: str = "cancelled") -> bool:
        res = await session.execute(
            text(
                """
                UPDATE rider_assignments
                SET status = 'CANCELLED', updated_at = NOW()
                WHERE order_id = :oid AND status = 'ASSIGNED'
                RETURNING assignment_id, rider_id
                """
            ),
            {"oid": order_id},
        )
        row = res.first()
        if row is None:
            await session.rollback()
            return False
        await session.execute(
            text("DELETE FROM active_order_locks WHERE order_id = :oid AND owner_id = :aid"),
            {"oid": order_id, "aid": row[0]},
        )
        await session.execute(
            text("DELETE FROM active_rider_locks WHERE rider_id = :rid AND owner_id = :aid"),
            {"rid": row[1], "aid": row[0]},
        )
        await session.execute(
            text("INSERT INTO assignment_events (assignment_id, event_type, detail) VALUES (:aid, 'CANCELLED', :d)"),
            {"aid": row[0], "d": reason},
        )
        await session.commit()
        return True

    async def list_batches(self, session: AsyncSession, limit: int = 20) -> list[dict[str, Any]]:
        rows = (
            await session.execute(
                text(
                    """
                    SELECT batch_id, strategy, profile, assigned_count, unassigned_count,
                           total_cost, total_pickup_mins, jains_fairness, solver_ms, created_at
                    FROM allocation_batches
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
