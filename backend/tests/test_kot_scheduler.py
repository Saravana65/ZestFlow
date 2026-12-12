from __future__ import annotations

from datetime import datetime, timedelta

from config import IST_TZ
from core.kot_scheduler import KOTScheduler


def test_reverse_kot_calculation_with_prep_approach_overlap_and_single_fire():
    scheduler = KOTScheduler(
        default_buffer_mins=5.0,
        default_handover_mins=1.5,
        reschedule_threshold_mins=2.0,
    )
    target = datetime(2026, 12, 12, 13, 0, tzinfo=IST_TZ)
    # approach=3m <= kpt=10m => overlap model uses max(10,3)=10m instead of 13m
    calc = scheduler.calculate_schedule(
        target_time=target,
        kpt_mins=10.0,
        transit_mins=6.0,
        approach_mins=3.0,
    )
    assert calc.effective_prep_and_approach_mins == 10.0
    # lead = 10 + 6 + 1.5 + 5 = 22.5 mins -> 12:37:30
    assert calc.kot_trigger_time == target - timedelta(minutes=22.5)
    assert calc.planned_rider_dispatch_time == calc.estimated_food_ready_time - timedelta(minutes=3.0)

    scheduler.schedule_order("ORD_101", calc.kot_trigger_time, calc.planned_rider_dispatch_time)
    assert scheduler.pending_count() == 1

    # Small <2m shift ignored by stability threshold
    assert (
        scheduler.should_reschedule(
            "ORD_101",
            calc.kot_trigger_time,
            calc.kot_trigger_time - timedelta(minutes=1.0),
        )
        is False
    )
    assert (
        scheduler.should_reschedule(
            "ORD_101",
            calc.kot_trigger_time,
            calc.kot_trigger_time - timedelta(minutes=3.0),
        )
        is True
    )

    due_1 = scheduler.pop_due_events(calc.kot_trigger_time + timedelta(seconds=1))
    assert any(e.event_type == "KOT_TRIGGER" and e.order_id == "ORD_101" for e in due_1)

    # Repeated ticks / reschedules must NOT fire KOT a second time
    scheduler.schedule_order("ORD_101", calc.kot_trigger_time, calc.planned_rider_dispatch_time)
    due_2 = scheduler.pop_due_events(target)
    assert not any(e.event_type == "KOT_TRIGGER" for e in due_2)
