from __future__ import annotations

from datetime import datetime, timedelta

import pytest

from config import IST_TZ
from core.dispatch_scheduler import RiderDispatchSnapshot
from core.timely_ordering import (
    ImpossibleScheduleError,
    SchedulingConflictError,
    TimelyOrderingConfig,
    TimelyOrderingEngine,
)
from database.scheduled_order_repository import ScheduledOrderRepository


@pytest.mark.asyncio
async def test_timely_ordering_validation_pooling_reschedule_cancel_and_persistence(tmp_path):
    repo = ScheduledOrderRepository(db_path=tmp_path / "sched.db")
    await repo.initialize()

    engine = TimelyOrderingEngine(config=TimelyOrderingConfig())
    sim_now = datetime(2026, 12, 12, 10, 30, tzinfo=IST_TZ)
    riders = [
        RiderDispatchSnapshot(
            rider_id="R1",
            lat=17.5205,
            lon=78.6312,
            is_idle=True,
            current_free_time=sim_now,
            active_orders_count=0,
            carrying_capacity=3,
        )
    ]

    try:
        # Impossible 2-minute deadline for 15m biryani rejected cleanly with alternatives
        with pytest.raises(ImpossibleScheduleError) as imp_exc:
            await engine.register_order_schedule(
                order_id="ORD_BAD",
                restaurant="Mehfil Biryani",
                restaurant_branch_id="mehfil@keesara",
                food_item="Chicken Dum Biryani",
                location="Hostel Gate 2",
                sim_now=sim_now,
                target_dt=sim_now + timedelta(minutes=2),
                kpt_mins=15.0,
                min_kpt_mins=12.0,
                max_kpt_mins=20.0,
                prep_provenance="RULE_BASED_ESTIMATE",
                transit_mins=5.0,
                freshness_limit_mins=30.0,
                restaurant_coords=[17.5165, 78.6272],
                drop_coords=[17.5230, 78.6338],
                riders=riders,
            )
        assert len(imp_exc.value.alternative_slots) >= 1

        # Advance 1:00 PM lunch orders scheduled at 10:30 AM stay held and pre-pool
        lunch = datetime(2026, 12, 12, 13, 0, tzinfo=IST_TZ)
        p1 = await engine.register_order_schedule(
            order_id="ORD_101",
            restaurant="Mehfil Biryani",
            restaurant_branch_id="mehfil@keesara",
            food_item="Chicken Dum Biryani",
            location="Hostel Gate 2",
            sim_now=sim_now,
            target_dt=lunch,
            kpt_mins=10.0,
            min_kpt_mins=8.0,
            max_kpt_mins=18.0,
            prep_provenance="RULE_BASED_ESTIMATE",
            transit_mins=5.0,
            freshness_limit_mins=30.0,
            restaurant_coords=[17.5165, 78.6272],
            drop_coords=[17.5230, 78.6338],
            riders=riders,
        )
        assert p1.schedule_status == "SCHEDULED_HOLD"
        assert p1.kot_fired is False
        assert p1.campus_break_tag == "LUNCH_BREAK"

        p2 = await engine.register_order_schedule(
            order_id="ORD_102",
            restaurant="Mehfil Biryani",
            restaurant_branch_id="mehfil@keesara",
            food_item="Veg Biryani",
            location="Hostel Gate 2",
            sim_now=sim_now,
            target_dt=lunch + timedelta(minutes=3),
            kpt_mins=10.0,
            min_kpt_mins=8.0,
            max_kpt_mins=18.0,
            prep_provenance="RULE_BASED_ESTIMATE",
            transit_mins=5.0,
            freshness_limit_mins=30.0,
            restaurant_coords=[17.5165, 78.6272],
            drop_coords=[17.5230, 78.6338],
            riders=riders,
        )
        assert p2.planned_pool_id is not None

        await repo.upsert_plan(p1, "created")
        await repo.upsert_plan(p2, "created")

        # Reschedule ORD_101 cleanly while still in SCHEDULED_HOLD
        resched = await engine.reschedule_order("ORD_101", lunch + timedelta(minutes=30), sim_now)
        assert resched.schedule_status == "RESCHEDULED"
        assert resched.revision == 2
        await repo.upsert_plan(resched, "rescheduled")

        # Cancel ORD_102 and verify slot release + persistence
        cancelled = await engine.cancel_order("ORD_102")
        assert cancelled.schedule_status == "CANCELLED"
        assert engine.kitchen_capacity.get_slot_load("Mehfil Biryani", datetime.fromisoformat(p2.kot_trigger_time)) == 0
        await repo.upsert_plan(cancelled, "cancelled")

        assert await repo.record_kot_fired_once("ORD_101", lunch.isoformat(), resched.kitchen_slot_key) is True
        assert await repo.record_kot_fired_once("ORD_101", lunch.isoformat(), resched.kitchen_slot_key) is False
        revs = await repo.get_revisions("ORD_101")
        assert len(revs) == 2
    finally:
        await repo.close()
