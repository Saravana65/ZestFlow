from __future__ import annotations

from datetime import datetime

from config import IST_TZ
from core.pool_manager import PoolManager, PoolStatus


def test_pool_manager_lifecycle_and_lookups():
    now = datetime(2026, 12, 12, 12, 0, 0, tzinfo=IST_TZ)
    mgr = PoolManager()

    p1 = mgr.create_pool(
        rider_id="R1",
        order_ids=["ORD_101"],
        pickup_locations=[[17.5165, 78.6272]],
        delivery_locations=[[17.5230, 78.6338]],
        stop_sequence=[{"order_id": "ORD_101", "action": "PICKUP"}],
        estimated_distance_m=1200.0,
        estimated_duration_mins=5.0,
        order_etas_mins={"ORD_101": 5.0},
        freshness_feasible=True,
        created_at=now,
        status=PoolStatus.FORMING,
    )
    assert p1.pool_id == "POOL_101"
    assert mgr.get_pool_for_order("ORD_101") is p1
    assert mgr.get_pool_for_rider("R1") is p1

    mgr.update_pool(
        pool_id=p1.pool_id,
        order_ids=["ORD_101", "ORD_102"],
        pickup_locations=[[17.5165, 78.6272], [17.5165, 78.6272]],
        delivery_locations=[[17.5230, 78.6338], [17.5230, 78.6338]],
        stop_sequence=[],
        estimated_distance_m=1200.0,
        estimated_duration_mins=6.0,
        order_etas_mins={"ORD_101": 6.0, "ORD_102": 6.0},
        freshness_feasible=True,
    )
    assert mgr.get_pool_for_order("ORD_102") is p1

    mgr.transition_status(p1.pool_id, PoolStatus.IN_TRANSIT)
    assert len(mgr.list_pools(active_only=True)) == 1

    mgr.transition_status(p1.pool_id, PoolStatus.COMPLETED)
    assert len(mgr.list_pools(active_only=True)) == 0
    assert len(mgr.list_pools(active_only=False)) == 1

    p2 = mgr.create_pool(
        rider_id="R2",
        order_ids=["ORD_103"],
        pickup_locations=[[17.5165, 78.6272]],
        delivery_locations=[[17.5230, 78.6338]],
        stop_sequence=[],
        estimated_distance_m=1000.0,
        estimated_duration_mins=4.0,
        order_etas_mins={"ORD_103": 4.0},
        freshness_feasible=True,
        created_at=now,
    )
    mgr.cancel_pool(p2.pool_id)
    assert p2.status == PoolStatus.CANCELLED
    assert mgr.get_pool_for_order("ORD_103") is None
