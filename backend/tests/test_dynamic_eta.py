from __future__ import annotations

from datetime import datetime, timedelta

from config import IST_TZ
from core.dynamic_eta import DynamicETAConfig, DynamicETAEngine
from models.responses import OrderState, RiderState


def test_dynamic_eta_across_all_five_states_and_pooled_individual_drops():
    engine = DynamicETAEngine(
        DynamicETAConfig(handover_buffer_mins=1.5, stop_service_mins=1.0, default_approach_mins=1.0)
    )
    now = datetime(2026, 12, 12, 12, 30, tzinfo=IST_TZ)
    route = [[17.5165, 78.6272], [17.5200, 78.6305], [17.5230, 78.6338]]
    seg_durs = [120.0, 180.0]  # 2m + 3m = 5m base transit

    # 1. SCHEDULED_HOLD
    hold = engine.compute_order_eta(
        order_id="ORD_1",
        order_state=OrderState.SCHEDULED_HOLD,
        order_route_coords=route,
        order_seg_durations_s=seg_durs,
        kpt_remaining_mins=10.0,
        kot_trigger_dt=now + timedelta(minutes=20),
        sim_clock=now,
    )
    # 20 + max(10, 1) + 5 + 1.5 = 36.5
    assert hold.live_eta_mins == 36.5

    # 2. KOT_FIRED_PREPARING (approach=4m, kpt=10m -> max=10m + 5m + 1.5m = 16.5m)
    prep = engine.compute_order_eta(
        order_id="ORD_1",
        order_state=OrderState.KOT_FIRED_PREPARING,
        order_route_coords=route,
        order_seg_durations_s=seg_durs,
        kpt_remaining_mins=10.0,
        kot_trigger_dt=now,
        sim_clock=now,
        rider_state=RiderState.EN_ROUTE_TO_PICKUP,
        rider_pickup_approach_mins=4.0,
    )
    assert prep.live_eta_mins == 16.5

    # 3. RIDER_WAITING_AT_RESTAURANT (kpt=6m + 5m + 1.5m = 12.5m; delay increases it!)
    wait1 = engine.compute_order_eta(
        order_id="ORD_1",
        order_state=OrderState.RIDER_WAITING_AT_RESTAURANT,
        order_route_coords=route,
        order_seg_durations_s=seg_durs,
        kpt_remaining_mins=6.0,
        kot_trigger_dt=now,
        sim_clock=now,
        rider_state=RiderState.RIDER_WAITING_AT_RESTAURANT,
    )
    assert wait1.live_eta_mins == 12.5

    wait_delayed = engine.compute_order_eta(
        order_id="ORD_1",
        order_state=OrderState.RIDER_WAITING_AT_RESTAURANT,
        order_route_coords=route,
        order_seg_durations_s=seg_durs,
        kpt_remaining_mins=14.0,
        kot_trigger_dt=now,
        sim_clock=now,
        rider_state=RiderState.RIDER_WAITING_AT_RESTAURANT,
    )
    assert wait_delayed.live_eta_mins > wait1.live_eta_mins

    # 4. OUT_FOR_DELIVERY with pooled stops: Stop 1 vs Stop 2 MUST differ!
    stop_sched = [
        {"order_id": "ORD_1", "action": "DROP", "end_seg_idx": 1, "completed": False},
        {"order_id": "ORD_2", "action": "DROP", "end_seg_idx": 2, "completed": False},
    ]
    ofd_1 = engine.compute_order_eta(
        order_id="ORD_1",
        order_state=OrderState.OUT_FOR_DELIVERY,
        order_route_coords=route,
        order_seg_durations_s=seg_durs,
        kpt_remaining_mins=0.0,
        kot_trigger_dt=now,
        sim_clock=now,
        rider_state=RiderState.OUT_FOR_DELIVERY,
        rider_seg_durations_s=seg_durs,
        rider_seg_multipliers=[1.0, 2.0],
        rider_stop_schedule=stop_sched,
    )
    ofd_2 = engine.compute_order_eta(
        order_id="ORD_2",
        order_state=OrderState.OUT_FOR_DELIVERY,
        order_route_coords=route,
        order_seg_durations_s=seg_durs,
        kpt_remaining_mins=0.0,
        kot_trigger_dt=now,
        sim_clock=now,
        rider_state=RiderState.OUT_FOR_DELIVERY,
        rider_seg_durations_s=seg_durs,
        rider_seg_multipliers=[1.0, 2.0],
        rider_stop_schedule=stop_sched,
    )
    assert ofd_2.live_eta_mins > ofd_1.live_eta_mins

    # 5. DELIVERED
    done = engine.compute_order_eta(
        order_id="ORD_1",
        order_state=OrderState.DELIVERED,
        order_route_coords=route,
        order_seg_durations_s=seg_durs,
        kpt_remaining_mins=0.0,
        kot_trigger_dt=now,
        sim_clock=now,
    )
    assert done.live_eta_mins == 0.0
