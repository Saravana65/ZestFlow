from __future__ import annotations

from datetime import datetime, timedelta

from config import IST_TZ
from core.dispatch_scheduler import RiderDispatchScheduler, RiderDispatchSnapshot


def test_rider_dispatch_timing_matches_food_ready_and_respects_freshness():
    sched = RiderDispatchScheduler(base_approach_speed_kmh=24.0)
    now = datetime(2026, 12, 12, 12, 30, tzinfo=IST_TZ)
    food_ready = now + timedelta(minutes=12)
    freshness_deadline = food_ready + timedelta(minutes=25)

    riders = [
        RiderDispatchSnapshot(
            rider_id="R1",
            lat=17.5165,
            lon=78.6272,
            is_idle=True,
            current_free_time=now,
            active_orders_count=0,
            carrying_capacity=3,
        ),
        RiderDispatchSnapshot(
            rider_id="R2",
            lat=17.5600,
            lon=78.6800,
            is_idle=True,
            current_free_time=now,
            active_orders_count=0,
            carrying_capacity=3,
        ),
    ]
    plan = sched.plan_dispatch(
        riders=riders,
        restaurant_coords=[17.5200, 78.6300],
        food_ready_time=food_ready,
        sim_now=now,
        freshness_deadline=freshness_deadline,
        transit_mins=5.0,
    )
    assert plan.feasible is True
    assert plan.rider_id == "R1"
    # Planned dispatch should NOT depart immediately at 12:30 when food is ready in 12m and approach < 2m
    assert plan.planned_dispatch_time > now
    assert plan.rider_wait_mins <= 1.0
    assert plan.food_wait_mins <= 1.0

    # Impossible short freshness (< transit) rejected cleanly
    impossible = sched.plan_dispatch(
        riders=riders,
        restaurant_coords=[17.5200, 78.6300],
        food_ready_time=food_ready,
        sim_now=now,
        freshness_deadline=food_ready + timedelta(minutes=2.0),
        transit_mins=5.0,
    )
    assert impossible.feasible is False
