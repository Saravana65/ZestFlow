from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from enum import Enum
from typing import Any, Optional

from core.cost_model import SavingsReport


class PoolStatus(str, Enum):
    FORMING = "FORMING"
    ASSIGNED = "ASSIGNED"
    PICKING_UP = "PICKING_UP"
    IN_TRANSIT = "IN_TRANSIT"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


@dataclass
class PoolRecord:
    pool_id: str
    rider_id: Optional[str]
    order_ids: list[str]
    pickup_locations: list[list[float]]
    delivery_locations: list[list[float]]
    stop_sequence: list[dict[str, Any]]
    estimated_distance_m: float
    estimated_duration_mins: float
    order_etas_mins: dict[str, float]
    freshness_feasible: bool
    created_at: datetime
    status: PoolStatus = PoolStatus.FORMING
    savings_report: Optional[SavingsReport] = None
    executed_algorithm: str = "A_STAR"
    metadata: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return {
            "pool_id": self.pool_id,
            "rider_id": self.rider_id,
            "order_ids": list(self.order_ids),
            "pickup_locations": [list(p) for p in self.pickup_locations],
            "delivery_locations": [list(d) for d in self.delivery_locations],
            "stop_sequence": list(self.stop_sequence),
            "estimated_distance_m": round(self.estimated_distance_m, 2),
            "estimated_duration_mins": round(self.estimated_duration_mins, 2),
            "order_etas_mins": {k: round(v, 2) for k, v in self.order_etas_mins.items()},
            "freshness_feasible": self.freshness_feasible,
            "created_at": self.created_at.isoformat(),
            "status": self.status.value,
            "executed_algorithm": self.executed_algorithm,
            "savings_report": (
                self.savings_report.model_dump() if self.savings_report is not None else None
            ),
        }


class PoolManager:
    """Manages internal multi-order delivery pool lifecycles without breaking public contracts."""

    def __init__(self) -> None:
        self._seq = 100
        self.pools: dict[str, PoolRecord] = {}
        self._order_to_pool: dict[str, str] = {}

    def create_pool(
        self,
        rider_id: Optional[str],
        order_ids: list[str],
        pickup_locations: list[list[float]],
        delivery_locations: list[list[float]],
        stop_sequence: list[dict[str, Any]],
        estimated_distance_m: float,
        estimated_duration_mins: float,
        order_etas_mins: dict[str, float],
        freshness_feasible: bool,
        created_at: datetime,
        status: PoolStatus = PoolStatus.ASSIGNED,
        savings_report: Optional[SavingsReport] = None,
        executed_algorithm: str = "A_STAR",
    ) -> PoolRecord:
        self._seq += 1
        pool_id = f"POOL_{self._seq}"
        record = PoolRecord(
            pool_id=pool_id,
            rider_id=rider_id,
            order_ids=list(order_ids),
            pickup_locations=[list(p) for p in pickup_locations],
            delivery_locations=[list(d) for d in delivery_locations],
            stop_sequence=list(stop_sequence),
            estimated_distance_m=estimated_distance_m,
            estimated_duration_mins=estimated_duration_mins,
            order_etas_mins=dict(order_etas_mins),
            freshness_feasible=freshness_feasible,
            created_at=created_at,
            status=status,
            savings_report=savings_report,
            executed_algorithm=executed_algorithm,
        )
        self.pools[pool_id] = record
        for oid in order_ids:
            self._order_to_pool[oid] = pool_id
        return record

    def update_pool(
        self,
        pool_id: str,
        order_ids: list[str],
        pickup_locations: list[list[float]],
        delivery_locations: list[list[float]],
        stop_sequence: list[dict[str, Any]],
        estimated_distance_m: float,
        estimated_duration_mins: float,
        order_etas_mins: dict[str, float],
        freshness_feasible: bool,
        savings_report: Optional[SavingsReport] = None,
        executed_algorithm: Optional[str] = None,
    ) -> PoolRecord:
        pool = self.pools[pool_id]
        for old_oid in pool.order_ids:
            if self._order_to_pool.get(old_oid) == pool_id:
                self._order_to_pool.pop(old_oid, None)
        pool.order_ids = list(order_ids)
        pool.pickup_locations = [list(p) for p in pickup_locations]
        pool.delivery_locations = [list(d) for d in delivery_locations]
        pool.stop_sequence = list(stop_sequence)
        pool.estimated_distance_m = estimated_distance_m
        pool.estimated_duration_mins = estimated_duration_mins
        pool.order_etas_mins = dict(order_etas_mins)
        pool.freshness_feasible = freshness_feasible
        if savings_report is not None:
            pool.savings_report = savings_report
        if executed_algorithm is not None:
            pool.executed_algorithm = executed_algorithm
        for oid in order_ids:
            self._order_to_pool[oid] = pool_id
        return pool

    def transition_status(self, pool_id: str, new_status: PoolStatus) -> PoolRecord:
        pool = self.pools[pool_id]
        pool.status = new_status
        return pool

    def cancel_pool(self, pool_id: str) -> PoolRecord:
        pool = self.pools[pool_id]
        pool.status = PoolStatus.CANCELLED
        for oid in pool.order_ids:
            if self._order_to_pool.get(oid) == pool_id:
                self._order_to_pool.pop(oid, None)
        return pool

    def get_pool(self, pool_id: str) -> Optional[PoolRecord]:
        return self.pools.get(pool_id)

    def get_pool_for_order(self, order_id: str) -> Optional[PoolRecord]:
        pid = self._order_to_pool.get(order_id)
        return self.pools.get(pid) if pid else None

    def get_pool_for_rider(self, rider_id: str) -> Optional[PoolRecord]:
        for pool in reversed(list(self.pools.values())):
            if pool.rider_id == rider_id and pool.status not in (
                PoolStatus.COMPLETED,
                PoolStatus.CANCELLED,
            ):
                return pool
        return None

    def list_pools(self, active_only: bool = False) -> list[PoolRecord]:
        if not active_only:
            return list(self.pools.values())
        return [
            p
            for p in self.pools.values()
            if p.status not in (PoolStatus.COMPLETED, PoolStatus.CANCELLED)
        ]

    def reset(self) -> None:
        self._seq = 100
        self.pools.clear()
        self._order_to_pool.clear()
